'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ortamKur } = require('./gas-sahte');

const PARCA_BASLIK = ['ParcaKodu', 'ParcaAdi', 'Kategori', 'Birim', 'UyumluAracTurleri', 'RafYeri', 'MinStok', 'Aktif'];

test('oku_ekle_gidis_donus', () => {
  const ctx = ortamKur({ Parcalar: [PARCA_BASLIK] });
  ctx.ekle_('Parcalar', { ParcaKodu: 'P-0001', ParcaAdi: 'Yağ filtresi', Birim: 'Adet', MinStok: 0, Aktif: 'Evet' });
  const r = ctx.oku_('Parcalar', ['ParcaKodu', 'ParcaAdi']);
  assert.equal(r.length, 1);
  assert.equal(r[0]._satir, 2);
  assert.equal(r[0].ParcaKodu, 'P-0001');
  assert.equal(r[0].ParcaAdi, 'Yağ filtresi');
});

test('yeniNo_bos_sekmede', () => {
  const ctx = ortamKur({ Parcalar: [PARCA_BASLIK] });
  assert.equal(ctx.yeniNo_('Parcalar', 'P-', 4), 'P-0001');
});

test('stok_hesabi', () => {
  const ctx = ortamKur({});
  const d = ctx.stokDurumuHesapla_([
    { Tur: 'ALIS', ParcaKodu: 'P-0001', Miktar: 10, BirimMaliyet: 400 },
    { Tur: 'ALIS', ParcaKodu: 'P-0001', Miktar: 10, BirimMaliyet: 550 }
  ]);
  assert.equal(d['P-0001'].ort, 475);
});
