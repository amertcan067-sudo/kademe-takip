'use strict';
/**
 * gas-sahte.js – servis/*.gs dosyalarını Node'da, bellekte çalışan sahte bir Google ortamında yükler.
 * Yalnızca .gs kodunun gerçekten çağırdığı servisler taklit edilir.
 *
 * Kullanım: const ctx = ortamKur({ Parcalar: [[başlıklar], [satır], ...] });
 *           ctx.ekle_(...), ctx.oku_(...), ctx.sekme('Parcalar'), ctx.sayfa('Parcalar').sayac
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SERVIS = path.join(__dirname, '..', '..', 'servis');
const IST_FARK_MS = 3 * 60 * 60 * 1000; // İstanbul = UTC+3 (yaz saati yok)

/** Sheets, başında ' olan metni ' olmadan saklar; sahte de öyle okur. */
function okunan(v) {
  return typeof v === 'string' && v.charAt(0) === "'" ? v.slice(1) : v;
}

class SahteSayfa {
  constructor(ad, satirlar) {
    this.ad = ad;
    this.v = (satirlar || []).map((r) => r.slice());
    this.maxSutun = 26;
    // Google Sheets gibi: yeni sekme 1000 satır; getRange bunun dışına çıkarsa hata; appendRow büyütür.
    this.maxSatir = Math.max(1000, this.v.length);
    this.sayac = { setValues: 0, setValue: 0, appendRow: 0 };
    this.cagri = null; // ortamKur bağlar: Google'a giden çağrı sayaçları (hız testleri)
  }
  say(ad) { if (this.cagri) this.cagri[ad]++; }
  getMaxRows() { return this.maxSatir; }
  insertRowsAfter(sonra, adet) { this.maxSatir += adet; }
  getName() { return this.ad; }
  getLastRow() {
    for (let r = this.v.length - 1; r >= 0; r--) {
      if (this.v[r].some((x) => x !== '' && x !== null && x !== undefined)) return r + 1;
    }
    return 0;
  }
  getLastColumn() {
    let son = 0;
    this.v.forEach((r) => r.forEach((x, i) => { if (x !== '' && x !== null && x !== undefined) son = Math.max(son, i + 1); }));
    return son;
  }
  getMaxColumns() { return Math.max(this.maxSutun, this.getLastColumn()); }
  insertColumnsAfter(sonra, adet) { this.maxSutun = Math.max(this.maxSutun, sonra + adet); }
  hucre(r, c) { // 1 tabanlı, ham (yazıldığı gibi)
    const satir = this.v[r - 1];
    const x = satir ? satir[c - 1] : undefined;
    return x === undefined || x === null ? '' : x;
  }
  yaz(r, c, deger) {
    while (this.v.length < r) this.v.push([]);
    const satir = this.v[r - 1];
    while (satir.length < c) satir.push('');
    satir[c - 1] = deger;
  }
  getRange(r, c, nr, nc) {
    nr = nr || 1;
    nc = nc || 1;
    if (r < 1 || r + nr - 1 > this.maxSatir) {
      throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
    }
    const s = this;
    return {
      getValues() {
        s.say('okuma');
        const out = [];
        for (let i = 0; i < nr; i++) {
          const row = [];
          for (let j = 0; j < nc; j++) row.push(okunan(s.hucre(r + i, c + j)));
          out.push(row);
        }
        return out;
      },
      getValue() { s.say('okuma'); return okunan(s.hucre(r, c)); },
      setValues(dizi) {
        s.sayac.setValues++;
        s.say('yazma');
        if (dizi.length !== nr || dizi.some((x) => x.length !== nc)) throw new Error('setValues boyutu aralıkla uyuşmuyor');
        dizi.forEach((row, i) => row.forEach((x, j) => s.yaz(r + i, c + j, x)));
        return this;
      },
      setValue(x) { s.sayac.setValue++; s.say('yazma'); s.yaz(r, c, x); return this; },
      clearContent() { s.say('yazma'); for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) s.yaz(r + i, c + j, ''); return this; }
    };
  }
  getDataRange() {
    return this.getRange(1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1));
  }
  appendRow(satir) {
    this.sayac.appendRow++;
    this.say('yazma');
    const r = this.getLastRow() + 1;
    if (r > this.maxSatir) this.maxSatir = r;
    satir.forEach((x, j) => this.yaz(r, j + 1, x));
  }
}

function utilities() {
  const iki = (n) => String(n).padStart(2, '0');
  return {
    formatDate(d, tz, desen) {
      const t = new Date(d.getTime() + IST_FARK_MS);
      const p = {
        yyyy: String(t.getUTCFullYear()), MM: iki(t.getUTCMonth() + 1), dd: iki(t.getUTCDate()),
        HH: iki(t.getUTCHours()), mm: iki(t.getUTCMinutes()), ss: iki(t.getUTCSeconds())
      };
      return desen.replace(/'([^']*)'|yyyy|MM|dd|HH|mm|ss/g, (m, sabit) => (sabit !== undefined ? sabit : p[m]));
    },
    parseDate(s, tz, desen) {
      if (desen !== 'yyyy-MM-dd') throw new Error('Sahte parseDate yalnızca yyyy-MM-dd destekler');
      return new Date(s + 'T00:00:00+03:00');
    },
    newBlob(veri) {
      const b = Buffer.from(typeof veri === 'string' ? veri : Buffer.from(veri));
      return { getBytes: () => b };
    },
    base64Decode(s) { return Buffer.from(s, 'base64'); },
    getUuid() { return require('node:crypto').randomUUID(); }
  };
}

/**
 * sekmeler: { SekmeAdi: [[başlık...], [satır...], ...] }
 * Döner: .gs global'lerinin bulunduğu vm bağlamı + yardımcılar (sekme, sayfa, flushSayisi).
 */
function ortamKur(sekmeler) {
  const sayfalar = {};
  // Google'a giden çağrılar: her biri gerçekte ağ gidiş-dönüşüdür (hız testleri bunları sayar).
  const cagri = { ac: 0, okuma: 0, yazma: 0, onbellek: 0, ozellik: 0 };
  Object.keys(sekmeler || {}).forEach((ad) => { sayfalar[ad] = new SahteSayfa(ad, sekmeler[ad]); sayfalar[ad].cagri = cagri; });
  const ss = {
    getSheetByName: (ad) => sayfalar[ad] || null,
    getId: () => 'test',
    getName: () => 'Test',
    getSpreadsheetTimeZone: () => 'Europe/Istanbul'
  };
  const onbellek = new Map();
  const ozellikler = new Map([['SS_ID', 'test']]);
  const ctx = {
    console,
    // .gs kodundaki "instanceof Date" denetimleri sahte Utilities'in Date'leriyle tutarlı olsun diye
    Date,
    SpreadsheetApp: {
      openById: () => { cagri.ac++; return ss; },
      getActiveSpreadsheet: () => ss,
      flush: () => { ctx.flushSayisi++; }
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => { cagri.onbellek++; return onbellek.has(k) ? onbellek.get(k) : null; },
        getAll: (ks) => {
          cagri.onbellek++;
          const o = {};
          ks.forEach((k) => { if (onbellek.has(k)) o[k] = onbellek.get(k); });
          return o;
        },
        put: (k, v) => {
          cagri.onbellek++;
          if (Buffer.byteLength(String(v)) > 100000) throw new Error('Argument too large: value');
          onbellek.set(k, String(v));
        },
        putAll: (m) => {
          cagri.onbellek++;
          Object.keys(m).forEach((k) => {
            if (Buffer.byteLength(String(m[k])) > 100000) throw new Error('Argument too large: value');
          });
          Object.keys(m).forEach((k) => onbellek.set(k, String(m[k])));
        },
        remove: (k) => { cagri.onbellek++; onbellek.delete(k); },
        removeAll: (ks) => { cagri.onbellek++; ks.forEach((k) => onbellek.delete(k)); }
      })
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => { cagri.ozellik++; return ozellikler.has(k) ? ozellikler.get(k) : null; },
        setProperty: (k, v) => { cagri.ozellik++; ozellikler.set(k, String(v)); },
        deleteProperty: (k) => { cagri.ozellik++; ozellikler.delete(k); }
      })
    },
    Utilities: utilities(),
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (metin) => ({ metin, setMimeType() { return this; } })
    },
    flushSayisi: 0
  };
  vm.createContext(ctx);
  const kod = fs.readdirSync(SERVIS)
    .filter((f) => f.endsWith('.gs'))
    .sort()
    .map((f) => '// ---- ' + f + '\n' + fs.readFileSync(path.join(SERVIS, f), 'utf8'))
    .join('\n');
  vm.runInContext(kod, ctx, { filename: 'servis.gs' });

  ctx.cagri = cagri;
  ctx.onbellek = onbellek;
  ctx.ozellikler = ozellikler;
  /** Sayaçları sıfırlar ve her çalıştırmada sıfırlanan belleği (_kt) temizler: yeni bir istek gibi. */
  ctx.yeniIstek = () => {
    Object.keys(cagri).forEach((k) => { cagri[k] = 0; });
    vm.runInContext('_kt.ss = null; _kt.basliklar = {}; _kt.tablo = {};', ctx);
  };
  /** doPost üzerinden çağırır (gerçek istek yolu). Döner: {ok, veri | hata} */
  ctx.istek = (islem, veri, token, istekId) => {
    ctx.yeniIstek();
    const c = ctx.doPost({ postData: { contents: JSON.stringify({ islem, veri: veri || {}, token, istekId }) } });
    return JSON.parse(c.metin);
  };
  ctx.sayfa = (ad) => sayfalar[ad];
  ctx.sekme = (ad) => sayfalar[ad].getDataRange().getValues();
  ctx.veriSatirSayisi = (ad) => Math.max(sayfalar[ad].getLastRow() - 1, 0);
  return ctx;
}

/** vm bağlamından gelen nesneleri karşılaştırmak için düz JSON kopyası. */
function duz(x) {
  return JSON.parse(JSON.stringify(x));
}

module.exports = { ortamKur, duz };
