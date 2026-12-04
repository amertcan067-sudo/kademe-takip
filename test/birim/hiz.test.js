'use strict';
// Hız değişiklikleri: başlangıç verisi önbelleği, oturum önbelleği, yazma cevabındaki "_degisen".
const test = require('node:test');
const assert = require('node:assert/strict');
const { doluOrtam, kimlik } = require('./hiz-ortam');

function tamam(c) {
  assert.equal(c.ok, true, JSON.stringify(c));
  return c.veri;
}

test('baslangic_onbellekten_tablo_acilmaz', () => {
  const { ctx, ofis } = doluOrtam();
  const ilk = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.ok(ctx.cagri.okuma > 0);
  const ikinci = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.deepEqual(ikinci, ilk);
  assert.deepEqual(ctx.cagri, { ac: 0, okuma: 0, yazma: 0, onbellek: 2, ozellik: 0 });
});

test('baslangic_alanlari_ve_sirasi_degismedi', () => {
  const { ctx, ofis } = doluOrtam();
  const v = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.deepEqual(Object.keys(v), ['kullanici', 'araclar', 'firmalar', 'parcalar', 'acikIsEmriSayisi', 'listeler', 'parametreler']);
  assert.deepEqual(v.kullanici, { kullaniciAdi: 'ofis@x', adSoyad: 'Oya Ofis', rol: 'Ofis' });
  assert.equal(v.araclar.length, 30);
  assert.equal(v.acikIsEmriSayisi, 3);
  assert.deepEqual(v.parcalar[0], { parcaKodu: 'P-0001', parcaAdi: 'Yağ filtresi çeşit 1 (şanzıman – öğütücü)', birim: 'Adet', minStok: 2, stok: 10, ortMaliyet: 400 });
  assert.deepEqual(v.parametreler, { varsayilanKdvOrani: 0.2 });
});

test('baslangic_rol_ayri_onbellek_maliyet_sizmaz', () => {
  const { ctx, ofis, kademe } = doluOrtam();
  tamam(ctx.istek('baslangicVerisi', {}, ofis)); // önce Ofis doldurur
  const k = tamam(ctx.istek('baslangicVerisi', {}, kademe));
  assert.equal(k.kullanici.rol, 'KademeSorumlusu');
  assert.ok(k.parcalar.length > 0);
  assert.ok(k.parcalar.every((p) => !('ortMaliyet' in p)));
  const k2 = tamam(ctx.istek('baslangicVerisi', {}, kademe)); // önbellekten
  assert.equal(ctx.cagri.okuma, 0);
  assert.ok(k2.parcalar.every((p) => !('ortMaliyet' in p)));
  const o = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.equal(o.parcalar[0].ortMaliyet, 400);
});

test('yazma_onbellegi_gecersiz_kilar', () => {
  const { ctx, ofis } = doluOrtam();
  tamam(ctx.istek('baslangicVerisi', {}, ofis));
  tamam(ctx.istek('sayacKaydet', { aracId: 'TM-01', km: 100500 }, ofis, kimlik()));
  const v = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.ok(ctx.cagri.okuma > 0, 'yazmadan sonra sayfadan okunmalı');
  assert.equal(v.araclar.find((a) => a.aracId === 'TM-01').guncelKm, 100500);
  tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.equal(ctx.cagri.okuma, 0, 'sonraki istek yine önbellekten');
});

test('dogrulama_hatasi_onbellegi_silmez', () => {
  const { ctx, ofis } = doluOrtam();
  tamam(ctx.istek('baslangicVerisi', {}, ofis));
  const c = ctx.istek('sayacKaydet', { aracId: 'TM-01', km: 5 }, ofis, kimlik()); // K06: düşük km
  assert.equal(c.ok, false);
  tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.equal(ctx.cagri.okuma, 0);
});

test('hesap_sirasinda_yazma_olursa_eski_veri_onbellekte_kalmaz', () => {
  const { ctx } = doluOrtam();
  const c = ctx.buyukOnbellekAl_('bv_oy');
  ctx.baslangicOnbellekSil_(); // okuma ile kayıt arasında başka bir istek yazdı
  ctx.buyukOnbellekKoy_('bv_oy', { eski: true }, 300, c.surum);
  assert.equal(ctx.buyukOnbellekAl_('bv_oy').deger, null);
});

test('buyuk_veri_parcalara_bolunur', () => {
  const { ctx, ofis } = doluOrtam(2500);
  const ilk = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.ok(JSON.stringify(ilk).length > 200000, 'deneme verisi 100 KB sınırını aşmalı');
  const parcalar = [...ctx.onbellek.keys()].filter((k) => /^bv_oy_\d+$/.test(k));
  assert.ok(parcalar.length > 1, 'birden çok parça olmalı');
  parcalar.forEach((k) => assert.ok(Buffer.byteLength(ctx.onbellek.get(k)) <= 100000));
  const ikinci = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.equal(ctx.cagri.okuma, 0);
  assert.deepEqual(ikinci, ilk);
});

test('cok_buyuk_veri_onbellege_alinmaz_ama_calisir', () => {
  const { ctx, ofis } = doluOrtam(4000);
  const ilk = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.equal(ilk.parcalar.length, 4000);
  const ikinci = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.deepEqual(ikinci, ilk);
});

test('parca_dusmusse_onbellek_yok_sayilir', () => {
  const { ctx, ofis } = doluOrtam(2500);
  const ilk = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  ctx.onbellek.delete('bv_oy_1');
  const ikinci = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.ok(ctx.cagri.okuma > 0);
  assert.deepEqual(ikinci, ilk);
});

test('oturum_onbellekten_dogrulanir', () => {
  const { ctx, ofis } = doluOrtam();
  tamam(ctx.istek('isEmriListe', {}, ofis));
  assert.equal(ctx.cagri.ozellik, 1, 'yalnızca SS_ID okunur; token için ScriptProperties\'e gidilmez');
});

test('oturum_onbellek_bosalinca_kalici_kayittan_bulunur', () => {
  const { ctx, ofis } = doluOrtam();
  ctx.onbellek.clear();
  tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.ok(ctx.onbellek.has('tok_' + ofis), 'token yeniden önbelleğe alınmalı');
});

test('cikis_tokeni_onbellekten_de_siler', () => {
  const { ctx, ofis } = doluOrtam();
  tamam(ctx.istek('cikis', {}, ofis));
  const c = ctx.istek('baslangicVerisi', {}, ofis);
  assert.equal(c.ok, false);
  assert.equal(c.hata.kod, 'OTURUM_YOK');
});

test('gecersiz_ve_suresi_dolmus_token_reddedilir', () => {
  const { ctx, ofis } = doluOrtam();
  assert.equal(ctx.istek('baslangicVerisi', {}, 'uydurma-token').hata.kod, 'OTURUM_YOK');
  const eski = JSON.stringify({ k: 'ofis@x', s: Date.now() - 1000 });
  ctx.onbellek.set('tok_' + ofis, eski);
  ctx.ozellikler.set('tok_' + ofis, eski);
  assert.equal(ctx.istek('baslangicVerisi', {}, ofis).hata.kod, 'OTURUM_YOK');
  assert.equal(ctx.ozellikler.has('tok_' + ofis), false);
});

test('pasif_yapilan_kullanici_60sn_onbellek_bitince_reddedilir', () => {
  const { ctx, kademe } = doluOrtam();
  tamam(ctx.istek('baslangicVerisi', {}, kademe));
  ctx.sayfa('Kullanicilar').yaz(2, 4, 'Hayir'); // Aktif = Hayir
  ctx.onbellek.delete('kullanicilar');          // 60 sn doldu
  assert.equal(ctx.istek('baslangicVerisi', {}, kademe).hata.kod, 'OTURUM_YOK');
});

test('guncelle_yan_yana_sutunlari_tek_yazar', () => {
  const { ctx } = doluOrtam();
  const s = ctx.sayfa('Araclar');
  const eski = ctx.guncelle_('Araclar', 2, { GuncelKm: 5, GuncelSaat: 7, SayacTarihi: 'x', Plaka: '67 ZZ 1' });
  assert.equal(s.sayac.setValue, 0);
  assert.equal(s.sayac.setValues, 2); // Plaka | GuncelKm+GuncelSaat+SayacTarihi
  assert.equal(eski.GuncelKm, 100001);
  const satir = ctx.sekme('Araclar')[1];
  assert.deepEqual([satir[1], satir[7], satir[8], satir[9], satir[10]], ['67 ZZ 1', 5, 7, 'x', 'Aktif']);
  assert.equal(satir[0], 'TM-01');
});

test('degisen_arac_ve_acik_is_emri', () => {
  const { ctx, ofis } = doluOrtam();
  const a = tamam(ctx.istek('isEmriAc', { aracId: 'TM-25', tur: 'Ariza', oncelik: 'Normal', sikayet: 'Fren' }, ofis, kimlik()));
  assert.equal(a.isEmriNo, 'IE-2026-0021');
  assert.deepEqual(a._degisen, { araclar: [{ aracId: 'TM-25', durum: 'Kademede' }], acikIsEmriFark: 1 });

  const k = tamam(ctx.istek('isEmriKapat', { isEmriNo: 'IE-2026-0001', km: 100600 }, ofis, kimlik()));
  assert.equal(k._degisen.acikIsEmriFark, -1);
  assert.equal(k._degisen.araclar[0].guncelKm, 100600);
  assert.ok(k.maliyet);

  const v = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.equal(v.acikIsEmriSayisi, 3); // 3 + 1 − 1
  assert.equal(v.araclar.find((x) => x.aracId === 'TM-25').durum, 'Kademede');
});

test('degisen_yeni_kayitlar_baslangic_bicimiyle_ayni', () => {
  const { ctx, ofis } = doluOrtam();
  const ar = tamam(ctx.istek('aracEkle', { aracId: 'pm-01', plaka: '67 pm 001', tur: 'Pompa', sayacTuru: 'SAAT', guncelSaat: 12.5 }, ofis, kimlik()));
  const pr = tamam(ctx.istek('parcaEkle', { parcaAdi: 'Hava filtresi', birim: 'Adet', minStok: 3 }, ofis, kimlik()));
  const fr = tamam(ctx.istek('firmaEkle', { firmaAdi: 'Yeni Parçacı', tur: 'Parcaci' }, ofis, kimlik()));
  assert.equal(ar.aracId, 'PM-01');
  const v = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.deepEqual(ar._degisen.araclar[0], v.araclar.find((x) => x.aracId === 'PM-01'));
  assert.deepEqual(pr._degisen.parcalar[0], v.parcalar.find((x) => x.parcaKodu === pr.parcaKodu));
  assert.deepEqual(fr._degisen.firmalar[0], v.firmalar.find((x) => x.firmaId === fr.firmaId));
});

test('degisen_stok_alis_cikis_silme', () => {
  const { ctx, ofis } = doluOrtam();
  const al = tamam(ctx.istek('parcaAlis', { parcaKodu: 'P-0001', miktar: 10, birimFiyat: 550, firmaId: 'F-001' }, ofis, kimlik()));
  assert.deepEqual(al._degisen.parcalar, [{ parcaKodu: 'P-0001', stok: 20, ortMaliyet: 475 }]);
  assert.equal(al.yeniStok, 20);
  const ck = tamam(ctx.istek('parcaCikis', { isEmriNo: 'IE-2026-0002', parcaKodu: 'P-0001', miktar: 5 }, ofis, kimlik()));
  assert.deepEqual(ck._degisen.parcalar, [{ parcaKodu: 'P-0001', stok: 15 }]);
  const sl = tamam(ctx.istek('kayitSil', { tur: 'parca', kayitId: ck.hareketId }, ofis, kimlik()));
  assert.deepEqual(sl._degisen.parcalar, [{ parcaKodu: 'P-0001', stok: 20, ortMaliyet: 475 }]);
  const v = tamam(ctx.istek('baslangicVerisi', {}, ofis));
  assert.equal(v.parcalar[0].stok, 20);
});

test('is_emri_sil_acik_sayisini_ve_stogu_bildirir', () => {
  const { ctx, ofis } = doluOrtam();
  tamam(ctx.istek('parcaCikis', { isEmriNo: 'IE-2026-0002', parcaKodu: 'P-0003', miktar: 4 }, ofis, kimlik()));
  const s = tamam(ctx.istek('isEmriSil', { isEmriNo: 'IE-2026-0002' }, ofis, kimlik()));
  assert.equal(s._degisen.acikIsEmriFark, -1);
  assert.deepEqual(s._degisen.parcalar, [{ parcaKodu: 'P-0003', stok: 10, ortMaliyet: 400 }]);
  const kapali = tamam(ctx.istek('isEmriSil', { isEmriNo: 'IE-2026-0010' }, ofis, kimlik()));
  assert.ok(!kapali._degisen || !kapali._degisen.acikIsEmriFark, 'kapalı iş emri silinince açık sayısı değişmez');
  assert.equal(tamam(ctx.istek('baslangicVerisi', {}, ofis)).acikIsEmriSayisi, 2);
});

test('ayni_istek_kimligi_ayni_cevabi_doner', () => {
  const { ctx, ofis } = doluOrtam();
  const id = kimlik();
  const bir = tamam(ctx.istek('sayacKaydet', { aracId: 'TM-01', km: 100500 }, ofis, id));
  const iki = tamam(ctx.istek('sayacKaydet', { aracId: 'TM-01', km: 100500 }, ofis, id));
  assert.deepEqual(iki, bir);
  assert.equal(ctx.veriSatirSayisi('SayacOkumalari'), 1);
});
