/**
 * Veri.gs – Google Sheets okuma/yazma, başlık eşleme, kilit, önbellek,
 * kayıt numarası üretimi, log ve tarih dönüşümleri.
 *
 * Kural: sütunlar her zaman BAŞLIK ADIYLA bulunur; sütun numarası koda yazılmaz.
 */

var SURUM_SERVIS = '1.2.0';
var TZ = 'Europe/Istanbul';

// Bir çalıştırma boyunca geçerli küçük bellek (her istekte sıfırdan başlar).
// tablo: aynı istekte bir sekme bir kez okunur (hız için); o sekmeye yazılınca silinir.
// yazildi: bu istekte bir sayfaya yazıldı mı (başlangıç verisi önbelleği o zaman geçersiz kılınır).
// degisen: yazma işleminin değiştirdiği kayıtlar; cevaba "_degisen" olarak eklenir (bkz. degisen_).
var _kt = { ss: null, basliklar: {}, tablo: {}, yazildi: false, degisen: null };

/* ------------------------------------------------------------------ */
/* Hatalar                                                             */
/* ------------------------------------------------------------------ */

/** Bilinen (kullanıcıya gösterilecek) hata nesnesi. */
function ktHata_(kod, mesaj, alan) {
  return { ktHata: true, kod: kod, mesaj: mesaj, alan: alan || null };
}

/** Beklenmeyen hata: ayrıntı kayda geçer, kullanıcıya SUNUCU olarak döner. */
function sunucuHatasi_(ayrinti) {
  console.error(ayrinti);
  return new Error(ayrinti);
}

/* ------------------------------------------------------------------ */
/* Elektronik tablo ve başlık eşleme                                   */
/* ------------------------------------------------------------------ */

function ss_() {
  if (!_kt.ss) {
    var id = PropertiesService.getScriptProperties().getProperty('SS_ID');
    if (!id) throw sunucuHatasi_('SS_ID tanımlı değil. Önce kurulum fonksiyonunu çalıştırın.');
    _kt.ss = SpreadsheetApp.openById(id);
  }
  return _kt.ss;
}

function sekme_(ad) {
  var sh = ss_().getSheetByName(ad);
  if (!sh) throw sunucuHatasi_('"' + ad + '" sekmesi bulunamadı.');
  return sh;
}

/** Sekmenin 1. satırını okuyup {sütunAdı: indeks(0'dan)} haritası çıkarır (çalıştırma başına bir kez). */
function basliklar_(ad) {
  if (_kt.basliklar[ad]) return _kt.basliklar[ad];
  var sh = sekme_(ad);
  var sonSutun = Math.max(sh.getLastColumn(), 1);
  var satir = sh.getRange(1, 1, 1, sonSutun).getValues()[0];
  var harita = {};
  for (var i = 0; i < satir.length; i++) {
    var b = String(satir[i]).trim();
    if (b && !(b in harita)) harita[b] = i;
  }
  var s = { sh: sh, harita: harita, sutunSayisi: sonSutun };
  _kt.basliklar[ad] = s;
  return s;
}

/**
 * Proje sahibinin isteğiyle sonradan eklenen sütunlar (servis raporu için).
 * Sekmede yoksa başlık satırının SONUNA eklenir; hiçbir şey silinmez veya kaydırılmaz.
 * Yazan işlemler (kilit altında) ve kurulum() çağırır; okuyan işlemler sütun yoksa alanı boş geçer.
 */
var EK_SUTUNLAR = {
  IsEmirleri: ['SoforAdi', 'YapilanIslem'],
  ParcaHareketleri: ['FaturaTarihi'] // toplu parça alışı (proje sahibinin isteği)
};

function ekSutunlariHazirla_(ad) {
  var gerekli = EK_SUTUNLAR[ad];
  if (!gerekli) return [];
  var b = basliklar_(ad);
  var eksik = gerekli.filter(function (s) { return !(s in b.harita); });
  if (!eksik.length) return [];
  var bas = b.sutunSayisi + 1;
  var gereken = bas + eksik.length - 1;
  if (b.sh.getMaxColumns() < gereken) b.sh.insertColumnsAfter(b.sh.getMaxColumns(), gereken - b.sh.getMaxColumns());
  b.sh.getRange(1, bas, 1, eksik.length).setValues([eksik]);
  _kt.yazildi = true;
  delete _kt.basliklar[ad];
  delete _kt.tablo[ad];
  return eksik;
}

function sutunNo_(ad, sutun) {
  var b = basliklar_(ad);
  if (!(sutun in b.harita)) {
    throw sunucuHatasi_('"' + ad + '" sekmesinde "' + sutun + '" sütunu bulunamadı.');
  }
  return b.harita[sutun];
}

function tumSutunlar_(ad) {
  tablo_(ad);
  return Object.keys(_kt.basliklar[ad].harita);
}

/* ------------------------------------------------------------------ */
/* Okuma                                                               */
/* ------------------------------------------------------------------ */

/**
 * Sekmenin tamamını (başlık dahil) TEK okumada alır ve bu istek boyunca saklar.
 * Başlık eşlemesi de buradan çıkarılır; böylece başlık için ayrıca okuma yapılmaz.
 * Döner: veri satırları (başlıksız), sayfadaki sırayla.
 */
function tablo_(ad) {
  if (_kt.tablo[ad]) return _kt.tablo[ad];
  var sh = sekme_(ad);
  var tum = sh.getDataRange().getValues();
  var harita = {};
  var basliklar = tum.length ? tum[0] : [];
  for (var i = 0; i < basliklar.length; i++) {
    var b = String(basliklar[i]).trim();
    if (b && !(b in harita)) harita[b] = i;
  }
  _kt.basliklar[ad] = { sh: sh, harita: harita, sutunSayisi: Math.max(basliklar.length, 1) };
  _kt.tablo[ad] = tum.slice(1);
  return _kt.tablo[ad];
}

/**
 * Sekmeden istenen sütunları döner (sekme bu istekte bir kez okunur).
 * Döner: [{_satir: satırNo, Sutun: deger, ...}] (sayfadaki sırayla; boş satırlar atlanır)
 */
function oku_(ad, sutunlar) {
  var veri = tablo_(ad);
  var idx = sutunlar.map(function (s) { return sutunNo_(ad, s); });
  var sonuc = [];
  for (var r = 0; r < veri.length; r++) {
    var o = { _satir: r + 2 };
    var bos = true;
    for (var j = 0; j < sutunlar.length; j++) {
      var v = veri[r][idx[j]];
      if (v === undefined) v = '';
      o[sutunlar[j]] = v;
      if (v !== '' && v !== null) bos = false;
    }
    if (!bos) sonuc.push(o);
  }
  return sonuc;
}

/** Tek satırın tüm sütunlarını okur. */
function satirOku_(ad, satirNo) {
  var b = basliklar_(ad);
  var degerler = b.sh.getRange(satirNo, 1, 1, b.sutunSayisi).getValues()[0];
  var o = { _satir: satirNo };
  Object.keys(b.harita).forEach(function (k) { o[k] = degerler[b.harita[k]]; });
  return o;
}

/** Bir sütunda tam eşleşen ilk satırı TextFinder ile bulur. Yoksa null. */
function bul_(ad, sutun, deger) {
  deger = String(deger === null || deger === undefined ? '' : deger).trim();
  if (!deger) return null;
  // Sekme bu istekte bir kez okunur ve bellekte aranır. (TextFinder başlık + arama + satır için
  // 3 ayrı Google çağrısı yapıyordu; birkaç bin satırlık sekmelerde tek okuma çok daha hızlı.)
  var t = tablo_(ad);
  var ci = sutunNo_(ad, sutun);
  var h = _kt.basliklar[ad].harita;
  for (var r = 0; r < t.length; r++) {
    if (String(t[r][ci]).trim() === deger) {
      var o = { _satir: r + 2 };
      Object.keys(h).forEach(function (k) { o[k] = t[r][h[k]] === undefined ? '' : t[r][h[k]]; });
      return o;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Yazma                                                               */
/* ------------------------------------------------------------------ */

/**
 * Hücreye yazılacak değeri hazırlar. Rakamla veya =,+,-,@ ile başlayan metinlerin
 * başına ' konur: böylece "0532..." gibi değerler sayıya, "=..." formüle dönüşmez.
 */
function hucreDegeri_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' && /^[=+\-@0-9.,']/.test(v)) return "'" + v;
  return v;
}

/** Yeni kaydı ilk boş satıra ekler (appendRow). kayit: {SutunAdi: deger} */
function ekle_(ad, kayit) {
  var b = basliklar_(ad);
  delete _kt.tablo[ad];
  _kt.yazildi = true;
  var satir = [];
  for (var i = 0; i < b.sutunSayisi; i++) satir.push('');
  Object.keys(kayit).forEach(function (k) {
    satir[sutunNo_(ad, k)] = hucreDegeri_(kayit[k]);
  });
  b.sh.appendRow(satir);
}

/**
 * Birden çok kaydı son dolu satırın altına TEK setValues ile yazar (toplu parça alışı).
 * Tek yazma: yarıda kalma riski en aza iner. kayitlar boşsa hiçbir şey yapmaz.
 */
function topluEkle_(ad, kayitlar) {
  if (!kayitlar || !kayitlar.length) return;
  var b = basliklar_(ad);
  delete _kt.tablo[ad];
  _kt.yazildi = true;
  satirYeriAc_(ad, kayitlar.length);
  var satirlar = kayitlar.map(function (kayit) {
    var satir = [];
    for (var i = 0; i < b.sutunSayisi; i++) satir.push('');
    Object.keys(kayit).forEach(function (k) {
      satir[sutunNo_(ad, k)] = hucreDegeri_(kayit[k]);
    });
    return satir;
  });
  b.sh.getRange(b.sh.getLastRow() + 1, 1, satirlar.length, b.sutunSayisi).setValues(satirlar);
}

/**
 * Son dolu satırın altında 'adet' kadar boş satır yoksa sayfanın sonuna satır ekler.
 * (getRange sayfanın satır sayısını aşamaz; appendRow'un aksine setValues sayfayı büyütmez.)
 */
function satirYeriAc_(ad, adet) {
  var sh = basliklar_(ad).sh;
  var eksik = sh.getLastRow() + adet - sh.getMaxRows();
  if (eksik > 0) sh.insertRowsAfter(sh.getMaxRows(), eksik);
}

/**
 * Bir satırda yalnızca verilen sütunları değiştirir. Döner: değişen alanların eski değerleri.
 * Yan yana duran sütunlar TEK setValues ile yazılır (her hücre için ayrı çağrı yapılmaz);
 * değişmeyen hücrelere (ve varsa formüllere) dokunulmaz.
 */
function guncelle_(ad, satirNo, degisiklik) {
  var b = basliklar_(ad);
  delete _kt.tablo[ad];
  _kt.yazildi = true;
  var mevcut = b.sh.getRange(satirNo, 1, 1, b.sutunSayisi).getValues()[0];
  var eski = {};
  var yeni = [];
  Object.keys(degisiklik).forEach(function (k) {
    var i = sutunNo_(ad, k);
    eski[k] = mevcut[i];
    yeni.push({ i: i, v: hucreDegeri_(degisiklik[k]) });
  });
  yeni.sort(function (x, y) { return x.i - y.i; });
  var bas = 0;
  while (bas < yeni.length) {
    var son = bas;
    while (son + 1 < yeni.length && yeni[son + 1].i === yeni[son].i + 1) son++;
    var degerler = [];
    for (var j = bas; j <= son; j++) degerler.push(yeni[j].v);
    b.sh.getRange(satirNo, yeni[bas].i + 1, 1, degerler.length).setValues([degerler]);
    bas = son + 1;
  }
  return eski;
}

/* ------------------------------------------------------------------ */
/* Kilit                                                               */
/* ------------------------------------------------------------------ */

/** Yazma işlemlerini betik kilidi altında çalıştırır. 20 sn'de kilit alınamazsa MESGUL. */
function kilitle_(fn) {
  var kilit = LockService.getScriptLock();
  if (!kilit.tryLock(20000)) throw ktHata_('MESGUL', 'Sistem meşgul, tekrar deneyin.');
  try {
    return fn();
  } finally {
    try { SpreadsheetApp.flush(); } catch (e) { console.error(e); }
    kilit.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/* Kayıt numarası                                                      */
/* ------------------------------------------------------------------ */

/** A sütunundaki aynı önekli en büyük sayı + 1, sıfırla doldurulmuş. Ör. yeniNo_('Iscilik','I-',6) → I-000001 */
function yeniNo_(ad, onek, hane) {
  // Sekme bu istekte zaten okunmuşsa (çoğu işlemde öyle) yeniden okunmaz; okunmamışsa tek okuma.
  var t = tablo_(ad);
  var enBuyuk = 0;
  for (var i = 0; i < t.length; i++) {
    var s = String(t[i][0]).trim();
    if (s.indexOf(onek) === 0) {
      var kalan = s.substring(onek.length);
      if (/^\d+$/.test(kalan)) {
        var n = parseInt(kalan, 10);
        if (n > enBuyuk) enBuyuk = n;
      }
    }
  }
  return onek + String(enBuyuk + 1).padStart(hane, '0');
}

/** yeniNo_ ile aynı kural; ardışık 'adet' kadar numara. Ör. yeniNolar_('Parcalar','P-',4,2) → ['P-0008','P-0009'] */
function yeniNolar_(ad, onek, hane, adet) {
  var ilk = parseInt(yeniNo_(ad, onek, hane).substring(onek.length), 10);
  var sonuc = [];
  for (var i = 0; i < adet; i++) sonuc.push(onek + String(ilk + i).padStart(hane, '0'));
  return sonuc;
}

/* ------------------------------------------------------------------ */
/* Önbellek (CacheService, 300 sn)                                     */
/* ------------------------------------------------------------------ */

function onbellekAl_(anahtar) {
  var v = CacheService.getScriptCache().get(anahtar);
  return v ? JSON.parse(v) : null;
}

function onbellekKoy_(anahtar, deger, sure) {
  var s = JSON.stringify(deger);
  // CacheService değer sınırı 100 KB: aşarsa önbelleğe alma.
  if (Utilities.newBlob(s).getBytes().length > 100000) return;
  CacheService.getScriptCache().put(anahtar, s, sure);
}

function onbellekSil_(anahtarlar) {
  CacheService.getScriptCache().removeAll(anahtarlar);
}

/* ------------------------------------------------------------------ */
/* Büyük değer önbelleği (parçalı) – başlangıç verisi                  */
/* ------------------------------------------------------------------ */

// CacheService tek değerde en çok 100 KB tutar. Türkçe harfler UTF-8'de 2-3 bayt olduğundan
// parça boyu 30.000 KARAKTER seçildi (en kötü durumda 90 KB). En çok 16 parça (480.000 karakter).
var BV_PARCA_BOYU = 30000;
var BV_EN_COK_PARCA = 16;
// Her yazmada değişen sürüm damgası. Önbellekteki başlangıç verisi, damgası güncel değilse kullanılmaz.
var BV_SURUM_ANAHTARI = 'bv_surum';

function buyukAnahtarlar_(anahtar) {
  var a = [BV_SURUM_ANAHTARI, anahtar];
  for (var i = 0; i < BV_EN_COK_PARCA; i++) a.push(anahtar + '_' + i);
  return a;
}

/**
 * Parçalı değeri TEK çağrıyla (getAll) okur.
 * Döner: { deger: nesne | null, surum: o andaki sürüm damgası } – surum, buyukOnbellekKoy_'a geri verilir.
 */
function buyukOnbellekAl_(anahtar) {
  var m = CacheService.getScriptCache().getAll(buyukAnahtarlar_(anahtar)) || {};
  var surum = m[BV_SURUM_ANAHTARI] || '0';
  var sonuc = { deger: null, surum: surum };
  var ust = m[anahtar];
  if (!ust) return sonuc;
  try {
    var u = JSON.parse(ust); // {s: sürüm, n: parça sayısı, b: toplam karakter}
    if (u.s !== surum) return sonuc; // arada bir yazma oldu: eski veri
    var metin = '';
    for (var i = 0; i < u.n; i++) {
      var p = m[anahtar + '_' + i];
      if (typeof p !== 'string') return sonuc; // parça düşmüş
      metin += p;
    }
    if (metin.length !== u.b) return sonuc;
    sonuc.deger = JSON.parse(metin);
  } catch (e) {
    sonuc.deger = null;
  }
  return sonuc;
}

/**
 * Değeri 30.000 karakterlik parçalara bölüp TEK çağrıyla (putAll) yazar. 16 parçayı aşarsa önbelleğe almaz.
 * surum: okuma anındaki damga. Hesap sırasında başka bir istek yazdıysa damga değişmiştir;
 * bu kayıt okunurken eski sayılır (bayat veri önbellekte kalmaz).
 */
function buyukOnbellekKoy_(anahtar, deger, sure, surum) {
  try {
    var metin = JSON.stringify(deger);
    var n = Math.ceil(metin.length / BV_PARCA_BOYU);
    if (n > BV_EN_COK_PARCA) return false;
    var m = {};
    m[anahtar] = JSON.stringify({ s: surum || '0', n: n, b: metin.length });
    for (var i = 0; i < n; i++) m[anahtar + '_' + i] = metin.substr(i * BV_PARCA_BOYU, BV_PARCA_BOYU);
    CacheService.getScriptCache().putAll(m, sure);
    return true;
  } catch (e) {
    console.error('Başlangıç verisi önbelleğe alınamadı: ' + e);
    return false;
  }
}

/** Başlangıç verisi önbelleğini geçersiz kılar (her yazmadan sonra; Kod.gs çağırır). */
function baslangicOnbellekSil_() {
  var c = CacheService.getScriptCache();
  try {
    c.put(BV_SURUM_ANAHTARI, Utilities.getUuid(), 21600);
  } catch (e) {
    // Damga yazılamadıysa kayıtların kendisini sil
    console.error(e);
    c.removeAll(buyukAnahtarlar_('bv_oy').concat(buyukAnahtarlar_('bv_k')));
  }
}

/* ------------------------------------------------------------------ */
/* Değişen kayıtlar (yazma cevabına eklenir)                           */
/* ------------------------------------------------------------------ */

/**
 * Yazma işlemleri, değiştirdikleri kaydı başlangıç verisindeki biçimiyle buraya bildirir.
 * Kod.gs bunu cevaba "_degisen" olarak ekler; uygulama bütün veriyi yeniden indirmek yerine
 * kendi listesinde yalnızca bu kayıtları günceller.
 *   liste : 'araclar' | 'parcalar' | 'firmalar'      kimlik: 'aracId' | 'parcaKodu' | 'firmaId'
 *   kayit : yeni kayıtta bütün alanlar; güncellemede yalnızca değişen alanlar (+ kimlik)
 */
function degisen_(liste, kimlik, kayit) {
  var d = _kt.degisen || (_kt.degisen = {});
  var l = d[liste] || (d[liste] = []);
  for (var i = 0; i < l.length; i++) {
    if (l[i][kimlik] === kayit[kimlik]) {
      Object.keys(kayit).forEach(function (k) { l[i][k] = kayit[k]; });
      return;
    }
  }
  l.push(kayit);
}

/** Açık iş emri sayısındaki değişim (+1: açıldı, −1: kapandı / iptal / silindi). */
function acikIsEmriFark_(n) {
  var d = _kt.degisen || (_kt.degisen = {});
  d.acikIsEmriFark = (d.acikIsEmriFark || 0) + n;
}

/* ------------------------------------------------------------------ */
/* Log                                                                 */
/* ------------------------------------------------------------------ */

function log_(kullanici, islem, tablo, kayitId, eski, yeni) {
  ekle_('Log', {
    Zaman: new Date(),
    Kullanici: kullanici ? kullanici.kullaniciAdi : '',
    Islem: islem,
    Tablo: tablo,
    KayitID: kayitId,
    EskiDeger: eski ? JSON.stringify(logDegeri_(eski)) : '',
    YeniDeger: yeni ? JSON.stringify(logDegeri_(yeni)) : ''
  });
}

function logDegeri_(o) {
  var c = {};
  Object.keys(o).forEach(function (k) {
    if (k === '_satir') return;
    var v = o[k];
    c[k] = v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm') : v;
  });
  return c;
}

/* ------------------------------------------------------------------ */
/* Tarih ve sayı                                                       */
/* ------------------------------------------------------------------ */

function tarihMetni_(d) {
  return d instanceof Date ? Utilities.formatDate(d, TZ, 'yyyy-MM-dd') : '';
}

function tarihSaatMetni_(d) {
  return d instanceof Date ? Utilities.formatDate(d, TZ, "yyyy-MM-dd'T'HH:mm") : '';
}

/** Bugün 00:00 (İstanbul). */
function bugun_() {
  return Utilities.parseDate(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), TZ, 'yyyy-MM-dd');
}

/** "YYYY-MM-DD" metnini İstanbul saatiyle 00:00 Date nesnesine çevirir. Geçersizse DOGRULAMA. */
function tarihAyristir_(s, alan, etiket) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s === null || s === undefined ? '' : s).trim());
  var d = m ? Utilities.parseDate(m[0], TZ, 'yyyy-MM-dd') : null;
  if (!d || tarihMetni_(d) !== m[0]) throw ktHata_('DOGRULAMA', etiket + ' geçersiz.', alan);
  return d;
}

/** Para ve hesaplanan değerler için 2 ondalığa yuvarlama. */
function round2_(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/** Hata mesajları için Türkçe sayı biçimi: 245000 → "245.000", 2.5 → "2,5". */
function trSayi_(n) {
  n = Number(n);
  var s = (Math.round(Math.abs(n) * 100) / 100).toFixed(2);
  var p = s.split('.');
  var tam = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  var kes = p[1].replace(/0+$/, '');
  return (n < 0 ? '-' : '') + tam + (kes ? ',' + kes : '');
}

/* ------------------------------------------------------------------ */
/* Dışarı verme: Sheets satırı → JSON nesnesi                          */
/* ------------------------------------------------------------------ */

// Yalnızca tarih (saatsiz) gönderilecek sütunlar; diğer Date değerleri tarih-saat olarak gider.
var TARIH_SUTUNLARI = {
  Araclar: ['SayacTarihi', 'AlisTarihi'],
  Iscilik: ['Tarih'],
  DisServis: ['GonderimTarihi', 'DonusTarihi', 'FaturaTarihi']
};

/** Sütun adını JSON anahtarına çevirir: AracID → aracId, KdvHaricTutar → kdvHaricTutar */
function anahtar_(sutun) {
  var s = sutun.replace(/ID$/, 'Id');
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** Bir satır nesnesini cevap biçimine çevirir (tarihler metin, anahtarlar camelCase). */
function disari_(ad, kayit, haric) {
  var tarihler = TARIH_SUTUNLARI[ad] || [];
  var o = {};
  Object.keys(kayit).forEach(function (k) {
    if (k === '_satir' || (haric && haric.indexOf(k) >= 0)) return;
    var v = kayit[k];
    if (v instanceof Date) v = tarihler.indexOf(k) >= 0 ? tarihMetni_(v) : tarihSaatMetni_(v);
    o[anahtar_(k)] = v;
  });
  return o;
}

/* ------------------------------------------------------------------ */
/* Sık kullanılan listeler (önbellekli)                                */
/* ------------------------------------------------------------------ */

/** Listeler sekmesi: {AracTuru: [...], IsEmriTur: [...], ...} */
function listeler_() {
  var c = onbellekAl_('listeler');
  if (c) return c;
  var sh = sekme_('Listeler');
  var veri = sh.getDataRange().getValues();
  var sonuc = {};
  if (veri.length) {
    for (var j = 0; j < veri[0].length; j++) {
      var baslik = String(veri[0][j]).trim();
      if (!baslik) continue;
      var liste = [];
      for (var i = 1; i < veri.length; i++) {
        var v = veri[i][j];
        if (v !== '' && v !== null) liste.push(v);
      }
      sonuc[baslik] = liste;
    }
  }
  onbellekKoy_('listeler', sonuc, 300);
  return sonuc;
}

/**
 * Parametreler: {Anahtar: Deger}. Aynı anahtar birden çok satırda varsa (ör. saat ücreti değişti),
 * GecerlilikTarihi bugünü geçmeyen en yeni satır kullanılır. Bugün geçerli satır yoksa
 * (tarih ileri yazılmışsa) en eski satır kullanılır; böylece parametre hiçbir zaman "yok" sayılmaz.
 */
function parametreler_() {
  var c = onbellekAl_('parametreler');
  if (c) return c;
  var satirlar = oku_('Parametreler', ['Anahtar', 'Deger', 'GecerlilikTarihi']);
  var bugun = bugun_().getTime();
  var gecerli = {};
  var enEski = {};
  satirlar.forEach(function (s) {
    var k = String(s.Anahtar).trim();
    if (!k) return;
    var t = s.GecerlilikTarihi instanceof Date ? s.GecerlilikTarihi.getTime() : 0;
    if (!enEski[k] || t < enEski[k].t) enEski[k] = { t: t, d: s.Deger };
    if (t <= bugun && (!gecerli[k] || t >= gecerli[k].t)) gecerli[k] = { t: t, d: s.Deger };
  });
  var sonuc = {};
  Object.keys(enEski).forEach(function (k) { sonuc[k] = (gecerli[k] || enEski[k]).d; });
  onbellekKoy_('parametreler', sonuc, 300);
  return sonuc;
}

function parametre_(anahtar, varsayilan) {
  var p = parametreler_();
  return (anahtar in p && p[anahtar] !== '' && p[anahtar] !== null) ? p[anahtar] : varsayilan;
}

/** Kullanıcılar (PIN'siz), önbellek 60 sn: {eposta(küçük harf): {...}} */
function kullanicilar_() {
  var c = onbellekAl_('kullanicilar');
  if (c) return c;
  var sonuc = {};
  oku_('Kullanicilar', ['Eposta', 'AdSoyad', 'Rol', 'Aktif']).forEach(function (s) {
    var e = String(s.Eposta).trim().toLowerCase();
    if (!e) return;
    sonuc[e] = {
      kullaniciAdi: e,
      adSoyad: String(s.AdSoyad).trim(),
      rol: String(s.Rol).trim(),
      aktif: String(s.Aktif).trim()
    };
  });
  onbellekKoy_('kullanicilar', sonuc, 60);
  return sonuc;
}

/** Araç listesi (önbellekli). */
function aracListesi_() {
  var c = onbellekAl_('araclar');
  if (c) return c;
  var sonuc = oku_('Araclar', ['AracID', 'Plaka', 'Tur', 'SayacTuru', 'GuncelKm', 'GuncelSaat', 'SayacTarihi', 'Durum'])
    .filter(function (s) { return String(s.AracID).trim() !== ''; })
    .map(function (s) {
      return {
        aracId: String(s.AracID).trim(),
        plaka: String(s.Plaka),
        tur: String(s.Tur),
        sayacTuru: String(s.SayacTuru),
        guncelKm: s.GuncelKm === '' ? null : Number(s.GuncelKm),
        guncelSaat: s.GuncelSaat === '' ? null : Number(s.GuncelSaat),
        sayacTarihi: tarihMetni_(s.SayacTarihi),
        durum: String(s.Durum)
      };
    });
  onbellekKoy_('araclar', sonuc, 300);
  return sonuc;
}

/** Firma listesi (önbellekli). */
function firmaListesi_() {
  var c = onbellekAl_('firmalar');
  if (c) return c;
  var sonuc = oku_('Firmalar', ['FirmaID', 'FirmaAdi', 'Tur'])
    .filter(function (s) { return String(s.FirmaID).trim() !== ''; })
    .map(function (s) {
      return { firmaId: String(s.FirmaID).trim(), firmaAdi: String(s.FirmaAdi), tur: String(s.Tur) };
    });
  onbellekKoy_('firmalar', sonuc, 300);
  return sonuc;
}

/** Parça listesi (önbellekli). */
function parcaListesi_() {
  var c = onbellekAl_('parcalar');
  if (c) return c;
  var sonuc = oku_('Parcalar', ['ParcaKodu', 'ParcaAdi', 'Kategori', 'Birim', 'MinStok', 'Aktif'])
    .filter(function (s) { return String(s.ParcaKodu).trim() !== ''; })
    .map(function (s) {
      return {
        parcaKodu: String(s.ParcaKodu).trim(),
        parcaAdi: String(s.ParcaAdi),
        kategori: String(s.Kategori),
        birim: String(s.Birim),
        minStok: Number(s.MinStok) || 0,
        aktif: String(s.Aktif).trim() || 'Evet'
      };
    });
  onbellekKoy_('parcalar', sonuc, 300);
  return sonuc;
}

/** Türkçe büyük/küçük harf duyarsız karşılaştırma için. */
function kucukHarf_(s) {
  return String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
}
