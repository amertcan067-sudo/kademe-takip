'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { duz } = require('./gas-sahte');

function yukle() {
  const ctx = vm.createContext({});
  ['bicim.js', 'toplu.js'].forEach((f) => {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'js', f), 'utf8'), ctx, { filename: f });
  });
  return ctx.KT_TOPLU;
}

test('sayi_oku_birimli', () => {
  const T = yukle();
  assert.equal(T.sayiOku('28 Adet'), 28);
  assert.equal(T.sayiOku('10 Ad.'), 10);
  assert.equal(T.sayiOku('525,0000 TL'), 525);
  assert.equal(T.sayiOku(''), null);
  assert.ok(Number.isNaN(T.sayiOku('abc')));
});

test('yapistir_birimli_ve_tr_sayi', () => {
  const T = yukle();
  const r = duz(T.yapistirAyristir('YAKIT FİLTRESİ MOTOR ÜSTÜ\t28 Adet\t525,0000 TL\nKURUTUCU FİLTRE E.M.\t13\t1.234,50\n\n'));
  assert.deepEqual(r, [
    { parca: 'YAKIT FİLTRESİ MOTOR ÜSTÜ', miktar: 28, birimFiyat: 525 },
    { parca: 'KURUTUCU FİLTRE E.M.', miktar: 13, birimFiyat: 1234.5 }
  ]);
});

test('yapistir_windows_satir_sonu_ve_eksik_sutun', () => {
  const T = yukle();
  const r = duz(T.yapistirAyristir('Conta\t2\r\nBalata\r\n'));
  assert.deepEqual(r, [
    { parca: 'Conta', miktar: 2, birimFiyat: null },
    { parca: 'Balata', miktar: null, birimFiyat: null }
  ]);
});

test('satir_durumu', () => {
  const T = yukle();
  assert.equal(T.satirDurumu({ parca: '', miktar: null, birimFiyat: null }), 'bos');
  assert.equal(T.satirDurumu({ parca: 'X', miktar: null, birimFiyat: 5 }), 'eksik');
  assert.equal(T.satirDurumu({ parca: '', miktar: 2, birimFiyat: 5 }), 'eksik');
  assert.equal(T.satirDurumu({ parca: 'X', miktar: 0, birimFiyat: 5 }), 'gecersiz');
  assert.equal(T.satirDurumu({ parca: 'X', miktar: NaN, birimFiyat: 5 }), 'gecersiz');
  assert.equal(T.satirDurumu({ parca: 'X', miktar: 2, birimFiyat: 5 }), 'tamam');
});

test('istek_hazirla_bos_satirlari_atar', () => {
  const T = yukle();
  const v = duz(T.istekHazirla({ firmaId: 'F-001', faturaNo: 'ATK1', faturaTarihi: '2026-11-28' }, [
    { parcaKodu: 'P-0001', miktar: 2, birimFiyat: 10 },
    { miktar: null, birimFiyat: null },
    { yeniParca: { parcaAdi: 'Conta', birim: 'Adet', kategori: '' }, miktar: 1, birimFiyat: 5 }
  ]));
  assert.deepEqual(v, {
    firmaId: 'F-001', faturaNo: 'ATK1', faturaTarihi: '2026-11-28',
    satirlar: [
      { parcaKodu: 'P-0001', miktar: 2, birimFiyat: 10 },
      { yeniParca: { parcaAdi: 'Conta', birim: 'Adet', kategori: '' }, miktar: 1, birimFiyat: 5 }
    ]
  });
});

test('toplam_atakul', () => {
  const T = yukle();
  const s = [[28, 525], [20, 750], [13, 700], [28, 825], [10, 200], [10, 225]]
    .map(([m, f]) => ({ parca: 'x', miktar: m, birimFiyat: f }));
  s.push({ parca: 'yarım', miktar: null, birimFiyat: 5 });
  assert.equal(T.toplam(s), 66150);
});

test('sayi_metni_hassasiyeti_korur', () => {
  const T = yukle();
  assert.equal(T.sayiMetni(12.3456), '12,3456');
  assert.equal(T.sayiMetni(1234.5), '1.234,5');
  assert.equal(T.sayiMetni(28), '28');
  assert.equal(T.sayiMetni(null), '');
  assert.equal(T.sayiMetni(NaN), '');
  [2.125, 12.3456, 1234.5, 1000000.25].forEach((n) => assert.equal(T.sayiOku(T.sayiMetni(n)), n));
});

test('kimlik_sec_degisen_istekte_yeni_kimlik', () => {
  const T = yukle();
  let n = 0;
  const yeniId = () => 'id-' + (++n);
  const g1 = { faturaNo: 'A', satirlar: [{ parcaKodu: 'P-0001', miktar: 1, birimFiyat: 2 }] };
  const d0 = { id: 'id-0', govde: null };
  const d1 = T.kimlikSec(d0, g1, yeniId);
  assert.equal(d1.id, 'id-1'); // ilk gönderim: önceki gövde yok → yeni kimlik
  const d2 = T.kimlikSec(d1, JSON.parse(JSON.stringify(g1)), yeniId);
  assert.equal(d2.id, 'id-1'); // aynı gövde (zaman aşımı sonrası tekrar) → aynı kimlik
  const g2 = { faturaNo: 'A', satirlar: [{ parcaKodu: 'P-0001', miktar: 3, birimFiyat: 2 }] };
  const d3 = T.kimlikSec(d2, g2, yeniId);
  assert.equal(d3.id, 'id-2'); // değişen gövde → yeni kimlik
});
