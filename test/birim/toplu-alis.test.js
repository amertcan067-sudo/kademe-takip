'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ortamKur, duz } = require('./gas-sahte');

const PARCA_BASLIK = ['ParcaKodu', 'ParcaAdi', 'Kategori', 'Birim', 'UyumluAracTurleri', 'RafYeri', 'MinStok', 'Aktif'];
const HAREKET_BASLIK = ['HareketID', 'Tarih', 'Tur', 'ParcaKodu', 'Miktar', 'BirimMaliyet', 'Tutar', 'IsEmriNo', 'FirmaID', 'FaturaNo', 'Kullanici'];
const FIRMA_BASLIK = ['FirmaID', 'FirmaAdi', 'Tur', 'VergiNo', 'Telefon', 'Adres'];
const LOG_BASLIK = ['Zaman', 'Kullanici', 'Islem', 'Tablo', 'KayitID', 'EskiDeger', 'YeniDeger'];
const KULLANICI = { kullaniciAdi: 'ofis@x' };

function ortam(ekHareketler) {
  return ortamKur({
    Parcalar: [PARCA_BASLIK,
      ['P-0001', 'Yağ filtresi Ford Cargo (GC466744AD)', 'Filtre', 'Adet', '', '', 0, 'Evet'],
      ['P-0002', 'Eski parça', '', 'Adet', '', '', 0, 'Hayir']],
    ParcaHareketleri: [HAREKET_BASLIK].concat(ekHareketler || []),
    Firmalar: [FIRMA_BASLIK,
      ['F-001', 'ATAKUL DİZEL', 'Parcaci', '0950308265', '', ''],
      ['F-002', 'Başka Firma', 'Parcaci', '', '', '']],
    Listeler: [['Birim'], ['Adet'], ['Set'], ['Litre']],
    Log: [LOG_BASLIK]
  });
}

function hata(fn) {
  try { fn(); } catch (e) { return e; }
  assert.fail('hata bekleniyordu');
}

function yeni(ad, miktar, fiyat) {
  return { yeniParca: { parcaAdi: ad, birim: 'Adet', kategori: 'Filtre' }, miktar, birimFiyat: fiyat };
}

function atakul(faturaNo) {
  return {
    firmaId: 'F-001', faturaNo: faturaNo || 'ATK2026000009615', faturaTarihi: '2026-11-28',
    satirlar: [
      yeni('Yakıt filtresi motor üstü (GC469176AB)', 28, 525),
      yeni('Yakıt filtresi Ford F-Max / Cargo (GC469176BA)', 20, 750),
      yeni('Kurutucu filtre E.M. (A0004293795)', 13, 700),
      { parcaKodu: 'P-0001', miktar: 28, birimFiyat: 825 },
      yeni('Yağ filtresi Axor 906 (A0001801709)', 10, 200),
      yeni('Mazot filtresi 906 / 904 (1457431707)', 10, 225)
    ]
  };
}

function yarin(ctx) {
  return ctx.Utilities.formatDate(new Date(Date.now() + 86400000), 'Europe/Istanbul', 'yyyy-MM-dd');
}

test('atakul_faturasi', () => {
  const ctx = ortam();
  const s = duz(ctx.topluParcaAlis(atakul(), KULLANICI));
  assert.equal(s.toplam, 66150);
  assert.deepEqual(s.yeniParcalar.map((p) => p.parcaKodu), ['P-0003', 'P-0004', 'P-0005', 'P-0006', 'P-0007']);
  assert.equal(s.hareketler.length, 6);
  const p1 = s.hareketler.find((h) => h.parcaKodu === 'P-0001');
  assert.equal(p1.yeniStok, 28);

  const har = ctx.oku_('ParcaHareketleri', ['HareketID', 'Tur', 'ParcaKodu', 'Miktar', 'BirimMaliyet', 'Tutar', 'FirmaID', 'FaturaNo', 'FaturaTarihi', 'Kullanici']);
  assert.equal(har.length, 6);
  har.forEach((h) => {
    assert.equal(h.Tur, 'ALIS');
    assert.equal(h.FaturaNo, 'ATK2026000009615');
    assert.equal(h.FirmaID, 'F-001');
    assert.ok(h.FaturaTarihi instanceof Date);
    assert.equal(h.Kullanici, 'ofis@x');
  });
  assert.equal(har[0].HareketID, 'H-000001');
  assert.equal(har[0].Tutar, 14700);
  assert.equal(ctx.veriSatirSayisi('Parcalar'), 7);
  assert.equal(ctx.veriSatirSayisi('Log'), 1);
  // 1 = FaturaTarihi başlığının eklenmesi, 1 = altı hareket satırının TEK yazması
  assert.equal(ctx.sayfa('ParcaHareketleri').sayac.setValues, 2);
  assert.equal(ctx.sayfa('ParcaHareketleri').sayac.appendRow, 0);
  assert.equal(ctx.sayfa('Parcalar').sayac.setValues, 1);
});

test('cift_fatura_normal', () => {
  const ctx = ortam();
  ctx.topluParcaAlis(atakul(), KULLANICI);
  const e = hata(() => ctx.topluParcaAlis(atakul('atk 2026000009615'), KULLANICI));
  assert.equal(e.kod, 'KURAL');
  assert.match(e.mesaj, /daha önce işlenmiş \(H-000001\)/);
  assert.equal(ctx.veriSatirSayisi('ParcaHareketleri'), 6);
});

test('cift_fatura_elle_girilmis', () => {
  const elle = ['H-000001', new Date(), 'ALIS', 'P-0001', 2, 100, 200, '', 'F-001', 'ATK1', 'ofis@x'];
  const ctx = ortam([elle]);
  const e = hata(() => ctx.topluParcaAlis({ firmaId: 'F-001', faturaNo: 'ATK1', faturaTarihi: '2026-11-28', satirlar: [{ parcaKodu: 'P-0001', miktar: 1, birimFiyat: 10 }] }, KULLANICI));
  assert.equal(e.kod, 'KURAL');
  const s = ctx.topluParcaAlis({ firmaId: 'F-002', faturaNo: 'ATK1', faturaTarihi: '2026-11-28', satirlar: [{ parcaKodu: 'P-0001', miktar: 1, birimFiyat: 10 }] }, KULLANICI);
  assert.equal(s.hareketler.length, 1);
});

test('ayni_ad_turkce_harf', () => {
  const ctx = ortam();
  const e = hata(() => ctx.topluParcaAlis({ firmaId: 'F-001', faturaNo: 'X1', faturaTarihi: '2026-11-28', satirlar: [yeni('YAĞ FİLTRESİ FORD CARGO (GC466744AD)', 1, 10)] }, KULLANICI));
  assert.equal(e.alan, 'satir:1');
  assert.equal(e.mesaj, '1. satır: Bu adla kayıtlı bir parça zaten var: P-0001.');
});

test('istek_icinde_ayni_ad', () => {
  const ctx = ortam();
  const e = hata(() => ctx.topluParcaAlis({ firmaId: 'F-001', faturaNo: 'X1', faturaTarihi: '2026-11-28', satirlar: [
    { parcaKodu: 'P-0001', miktar: 1, birimFiyat: 10 }, yeni('Conta', 1, 10), yeni(' conta ', 1, 10)] }, KULLANICI));
  assert.equal(e.alan, 'satir:3');
  assert.equal(e.mesaj, '3. satır: Bu parça adı listede iki kez yazılmış.');
});

test('hata_hicbir_sey_yazmaz', () => {
  const ctx = ortam();
  const e = hata(() => ctx.topluParcaAlis({ firmaId: 'F-001', faturaNo: 'X1', faturaTarihi: '2026-11-28', satirlar: [
    yeni('Yeni A', 1, 10), yeni('Yeni B', 1, 10), { parcaKodu: 'P-0001', miktar: 1, birimFiyat: 10 },
    { parcaKodu: 'P-0002', miktar: 1, birimFiyat: 10 }] }, KULLANICI));
  assert.equal(e.alan, 'satir:4');
  assert.equal(e.mesaj, '4. satır: Bu parça kullanımdan kaldırılmış.');
  assert.equal(ctx.veriSatirSayisi('Parcalar'), 2);
  assert.equal(ctx.veriSatirSayisi('ParcaHareketleri'), 0);
  assert.equal(ctx.veriSatirSayisi('Log'), 0);
});

test('gecersiz_degerler', () => {
  const ctx = ortam();
  const temel = (o) => Object.assign({ firmaId: 'F-001', faturaNo: 'X1', faturaTarihi: '2026-11-28', satirlar: [{ parcaKodu: 'P-0001', miktar: 1, birimFiyat: 10 }] }, o);

  let e = hata(() => ctx.topluParcaAlis(temel({ satirlar: [{ parcaKodu: 'P-0001', miktar: 1, birimFiyat: 10 }, { parcaKodu: 'P-0001', miktar: 0, birimFiyat: 10 }] }), KULLANICI));
  assert.equal(e.alan, 'satir:2');
  assert.match(e.mesaj, /^2\. satır: .*sıfırdan büyük/);

  e = hata(() => ctx.topluParcaAlis(temel({ satirlar: [{ yeniParca: { parcaAdi: 'Koli parça', birim: 'Koli' }, miktar: 1, birimFiyat: 1 }] }), KULLANICI));
  assert.equal(e.alan, 'satir:1');

  const elliBir = [];
  for (let i = 0; i < 51; i++) elliBir.push({ parcaKodu: 'P-0001', miktar: 1, birimFiyat: 1 });
  e = hata(() => ctx.topluParcaAlis(temel({ satirlar: elliBir }), KULLANICI));
  assert.equal(e.kod, 'DOGRULAMA');

  e = hata(() => ctx.topluParcaAlis(temel({ satirlar: [] }), KULLANICI));
  assert.equal(e.kod, 'DOGRULAMA');

  e = hata(() => ctx.topluParcaAlis(temel({ firmaId: 'F-999' }), KULLANICI));
  assert.equal(e.kod, 'BULUNAMADI');

  e = hata(() => ctx.topluParcaAlis(temel({ faturaTarihi: yarin(ctx) }), KULLANICI));
  assert.equal(e.kod, 'DOGRULAMA');
  assert.equal(e.mesaj, 'Fatura tarihi geçersiz.');

  e = hata(() => ctx.topluParcaAlis(temel({ faturaNo: '  ' }), KULLANICI));
  assert.equal(e.kod, 'DOGRULAMA');
  assert.equal(e.alan, 'faturaNo');

  e = hata(() => ctx.topluParcaAlis(temel({ satirlar: [{ parcaKodu: 'P-0404', miktar: 1, birimFiyat: 1 }] }), KULLANICI));
  assert.equal(e.alan, 'satir:1');

  assert.equal(ctx.veriSatirSayisi('ParcaHareketleri'), 0);
});

test('ikisi_birden', () => {
  const ctx = ortam();
  const e = hata(() => ctx.topluParcaAlis({ firmaId: 'F-001', faturaNo: 'X1', faturaTarihi: '2026-11-28', satirlar: [
    { parcaKodu: 'P-0001', yeniParca: { parcaAdi: 'Z', birim: 'Adet' }, miktar: 1, birimFiyat: 1 }] }, KULLANICI));
  assert.equal(e.kod, 'DOGRULAMA');
  assert.equal(e.alan, 'satir:1');
});

test('islem_tablosunda_yazma_olarak_kayitli', () => {
  const ctx = ortam();
  const t = ctx.islemTablosu_().topluParcaAlis;
  assert.equal(t.roller, 'OY');
  assert.equal(t.yazma, true);
});

test('dolu_sayfalarda_kayit_yarim_kalmaz', () => {
  const ctx = ortam();
  ['Parcalar', 'ParcaHareketleri', 'Log'].forEach((ad) => { ctx.sayfa(ad).maxSatir = ctx.sayfa(ad).getLastRow(); });
  const s = ctx.topluParcaAlis(atakul(), KULLANICI);
  assert.equal(s.hareketler.length, 6);
  assert.equal(ctx.veriSatirSayisi('Parcalar'), 7);
  assert.equal(ctx.veriSatirSayisi('ParcaHareketleri'), 6);
});
