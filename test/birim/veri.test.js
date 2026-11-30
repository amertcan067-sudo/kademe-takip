'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ortamKur } = require('./gas-sahte');

const PARCA_BASLIK = ['ParcaKodu', 'ParcaAdi', 'Kategori', 'Birim', 'UyumluAracTurleri', 'RafYeri', 'MinStok', 'Aktif'];
const HAREKET_BASLIK = ['HareketID', 'Tarih', 'Tur', 'ParcaKodu', 'Miktar', 'BirimMaliyet', 'Tutar', 'IsEmriNo', 'FirmaID', 'FaturaNo', 'Kullanici'];

test('topluEkle_tek_yazma', () => {
  const ctx = ortamKur({ Parcalar: [PARCA_BASLIK] });
  ctx.topluEkle_('Parcalar', [
    { ParcaKodu: 'P-0001', ParcaAdi: 'A' },
    { ParcaKodu: 'P-0002', ParcaAdi: 'B' },
    { ParcaKodu: 'P-0003', ParcaAdi: 'C' }
  ]);
  assert.equal(ctx.oku_('Parcalar', ['ParcaKodu']).length, 3);
  assert.equal(ctx.sayfa('Parcalar').sayac.setValues, 1);
  assert.equal(ctx.sayfa('Parcalar').sayac.appendRow, 0);
});

test('topluEkle_bos_dizi_yazmaz', () => {
  const ctx = ortamKur({ Parcalar: [PARCA_BASLIK] });
  ctx.topluEkle_('Parcalar', []);
  assert.equal(ctx.sayfa('Parcalar').sayac.setValues, 0);
});

test('topluEkle_formul_korumasi', () => {
  const ctx = ortamKur({ Parcalar: [PARCA_BASLIK] });
  ctx.topluEkle_('Parcalar', [{ ParcaKodu: 'P-0001', ParcaAdi: '=1+1' }]);
  assert.equal(ctx.sayfa('Parcalar').hucre(2, 2), "'=1+1");
});

test('yeniNolar_devam_eder', () => {
  const ctx = ortamKur({ Parcalar: [PARCA_BASLIK, ['P-0002', 'x'], ['P-0009', 'y']] });
  assert.deepEqual([...ctx.yeniNolar_('Parcalar', 'P-', 4, 3)], ['P-0010', 'P-0011', 'P-0012']);
});

test('ek_sutun_faturatarihi', () => {
  const ctx = ortamKur({ ParcaHareketleri: [HAREKET_BASLIK] });
  assert.deepEqual([...ctx.ekSutunlariHazirla_('ParcaHareketleri')], ['FaturaTarihi']);
  const baslik = ctx.sekme('ParcaHareketleri')[0];
  assert.equal(baslik[baslik.length - 1], 'FaturaTarihi');
  assert.equal(baslik.length, HAREKET_BASLIK.length + 1);
});

test('topluEkle_dolu_sayfada_satir_acar', () => {
  const ctx = ortamKur({ Parcalar: [PARCA_BASLIK] });
  const s = ctx.sayfa('Parcalar');
  s.maxSatir = 1; // yalnızca başlık satırı var, boş satır yok (appendRow ile dolmuş sayfa gibi)
  ctx.topluEkle_('Parcalar', [{ ParcaKodu: 'P-0001' }, { ParcaKodu: 'P-0002' }]);
  assert.equal(ctx.oku_('Parcalar', ['ParcaKodu']).length, 2);
  assert.ok(s.getMaxRows() >= 3);
});
