/**
 * Kod.gs – Web servisinin giriş noktası (doGet, doPost), işlem yönlendirici,
 * yetki tablosu ve cevap biçimi.
 *
 * İstek:  { islem, token, istekId, veri }
 * Cevap:  { ok: true, veri } | { ok: false, hata: { kod, alan, mesaj } }
 */

/**
 * İşlem tablosu (şartname Bölüm 6).
 * roller: izinli roller (K=KademeSorumlusu, O=Ofis, Y=Yonetici); null → giriş gerekmez.
 * yazma : true ise kilit altında çalışır, istekId zorunludur ve tekrar önlenir.
 */
function islemTablosu_() {
  return {
    giris:             { fn: giris,             roller: null },
    cikis:             { fn: cikis,             roller: 'KOY' },
    baslangicVerisi:   { fn: baslangicVerisi,   roller: 'KOY' },
    aracEkle:          { fn: aracEkle,          roller: 'KOY', yazma: true },
    aracGuncelle:      { fn: aracGuncelle,      roller: 'OY',  yazma: true },
    aracDetay:         { fn: aracDetay,         roller: 'KOY' },
    sayacKaydet:       { fn: sayacKaydet,       roller: 'KOY', yazma: true },
    yakitKaydet:       { fn: yakitKaydet,       roller: 'KOY', yazma: true },
    isEmriAc:          { fn: isEmriAc,          roller: 'KOY', yazma: true },
    isEmriListe:       { fn: isEmriListe,       roller: 'KOY' },
    isEmriDetay:       { fn: isEmriDetay,       roller: 'KOY' },
    isEmriGuncelle:    { fn: isEmriGuncelle,    roller: 'KOY', yazma: true },
    iscilikEkle:       { fn: iscilikEkle,       roller: 'KOY', yazma: true },
    parcaEkle:         { fn: parcaEkle,         roller: 'OY',  yazma: true },
    firmaEkle:         { fn: firmaEkle,         roller: 'OY',  yazma: true },
    parcaAlis:         { fn: parcaAlis,         roller: 'OY',  yazma: true },
    parcaCikis:        { fn: parcaCikis,        roller: 'OY',  yazma: true },
    stokListe:         { fn: stokListe,         roller: 'OY' },
    disServiseGonder:  { fn: disServiseGonder,  roller: 'KOY', yazma: true },
    disServisDonus:    { fn: disServisDonus,    roller: 'KOY', yazma: true },
    faturaGir:         { fn: faturaGir,         roller: 'OY',  yazma: true },
    bekleyenFaturalar: { fn: bekleyenFaturalar, roller: 'OY' },
    faturaDosyasiEkle: { fn: faturaDosyasiEkle, roller: 'OY',  yazma: true }, // proje sahibinin isteğiyle eklendi
    topluParcaAlis:    { fn: topluParcaAlis,    roller: 'OY',  yazma: true }, // proje sahibinin isteğiyle eklendi (toplu parça alışı)
    kayitSil:          { fn: kayitSil,          roller: 'OY',  yazma: true }, // servis raporundan tek kayıt silme (KayitSil.gs)
    isEmriSil:         { fn: isEmriSil,         roller: 'OY',  yazma: true }, // iş emrini bağlı kayıtlarıyla silme
    dosyaGetir:        { fn: dosyaGetir,        roller: 'KOY' }, // fatura dosyaları K'ye verilmez (Dosya.gs)
    arsivVerisi:       { fn: arsivVerisi,       roller: 'OY' }, // proje sahibinin isteğiyle eklendi; yalnızca okur
    aylikMaliyet:      { fn: aylikMaliyet,      roller: 'OY' }, // proje sahibinin isteğiyle eklendi; yalnızca okur
    isEmriKapat:       { fn: isEmriKapat,       roller: 'OY',  yazma: true }
  };
}

/** Bağlantı testi: tarayıcıda /exec adresi açılınca sürümü döner. */
function doGet() {
  return json_({ ok: true, veri: { surum: SURUM_SERVIS } });
}

/** Tek giriş noktası. HTTP durumu her zaman 200; başarıyı "ok" alanı belirler. */
function doPost(e) {
  var cevap;
  try {
    var istek;
    try {
      istek = JSON.parse((e && e.postData && e.postData.contents) || '');
    } catch (x) {
      throw ktHata_('DOGRULAMA', 'Geçersiz istek.');
    }
    cevap = { ok: true, veri: islemYap_(istek || {}) };
  } catch (err) {
    cevap = { ok: false, hata: hataNesnesi_(err) };
  }
  return json_(cevap);
}

function islemYap_(istek) {
  var tablo = islemTablosu_();
  var ad = String(istek.islem || '');
  if (!Object.prototype.hasOwnProperty.call(tablo, ad)) throw ktHata_('DOGRULAMA', 'Geçersiz işlem.');
  var tanim = tablo[ad];
  var veri = (istek.veri && typeof istek.veri === 'object') ? istek.veri : {};

  if (!tanim.roller) return tanim.fn(veri, null, istek);

  var kullanici = oturumKontrol_(istek.token);
  yetkiKontrol_(kullanici, tanim.roller);

  if (!tanim.yazma) return tanim.fn(veri, kullanici, istek);

  var istekId = String(istek.istekId || '');
  if (!/^[A-Za-z0-9-]{8,64}$/.test(istekId)) throw ktHata_('DOGRULAMA', 'İstek kimliği eksik.');

  return kilitle_(function () {
    // Tekrar önleme (Bölüm 5.4): aynı istekId daha önce işlendiyse saklanan cevabı aynen döndür.
    var cache = CacheService.getScriptCache();
    var anahtar = 'ist_' + istekId;
    var onceki = cache.get(anahtar);
    if (onceki) return JSON.parse(onceki);
    _kt.yazildi = false;
    _kt.degisen = null;
    var sonuc;
    try {
      sonuc = tanim.fn(veri, kullanici, istek);
    } finally {
      // Sayfaya yazıldıysa (işlem yarıda hata verse bile) önbellekteki başlangıç verisi artık eskidir.
      if (_kt.yazildi) {
        try { baslangicOnbellekSil_(); } catch (e) { console.error(e); }
      }
    }
    if (sonuc === undefined) sonuc = {};
    // Değişen kayıtlar: uygulama bütün veriyi yeniden indirmeden kendi listesini günceller.
    if (_kt.degisen && sonuc && typeof sonuc === 'object' && !Array.isArray(sonuc)) sonuc._degisen = _kt.degisen;
    try {
      cache.put(anahtar, JSON.stringify(sonuc), 21600);
    } catch (e) {
      console.error('istekId önbelleğe alınamadı: ' + e);
    }
    return sonuc;
  });
}

function hataNesnesi_(err) {
  if (err && err.ktHata) return { kod: err.kod, alan: err.alan || null, mesaj: err.mesaj };
  console.error('SUNUCU: ' + ((err && err.stack) || err));
  return { kod: 'SUNUCU', alan: null, mesaj: 'Beklenmeyen bir hata oluştu' };
}

function json_(nesne) {
  return ContentService.createTextOutput(JSON.stringify(nesne)).setMimeType(ContentService.MimeType.JSON);
}
