/**
 * Islemler.gs – Şartname Bölüm 6'daki iş işlemleri ve Bölüm 7'deki kurallar (K01–K19).
 * Her işlem (veri, kullanici) alır. Yazma işlemleri Kod.gs'de kilit altında çağrılır.
 */

var KAPALI_DURUMLAR = ['Kapatildi', 'Iptal'];

// Hata mesajlarında kullanılan alan adları.
var ETIKET = {
  aracId: 'Araç kodu', plaka: 'Plaka', tur: 'Tür', sayacTuru: 'Sayaç türü',
  guncelKm: 'Güncel km', guncelSaat: 'Güncel saat', markaModel: 'Marka-model',
  modelYili: 'Model yılı', sasiNo: 'Şasi no', alisTarihi: 'Alış tarihi', alisBedeli: 'Alış bedeli',
  not: 'Not', durum: 'Durum', km: 'Km', saat: 'Saat', litre: 'Litre', tutar: 'Tutar',
  oncelik: 'Öncelik', sikayet: 'Şikâyet', teshis: 'Teşhis', tarih: 'Tarih',
  parcaAdi: 'Parça adı', birim: 'Birim', minStok: 'Minimum stok', kategori: 'Kategori',
  uyumluAracTurleri: 'Uyumlu araç türleri', rafYeri: 'Raf yeri', firmaAdi: 'Firma adı',
  vergiNo: 'Vergi no', telefon: 'Telefon', adres: 'Adres', parcaKodu: 'Parça', miktar: 'Miktar',
  birimFiyat: 'Birim fiyat', firmaId: 'Firma', faturaNo: 'Fatura no', isEmriNo: 'İş emri',
  yapilanIs: 'Yapılan iş', kayitId: 'Kayıt', donusTarihi: 'Dönüş tarihi',
  faturaTarihi: 'Fatura tarihi', kdvHaricTutar: 'KDV hariç tutar', kdvOrani: 'KDV oranı',
  fotograflar: 'Fotoğraf', dosya: 'Dosya', soforAdi: 'Araç şoförü', yapilanIslem: 'Yapılan işlem'
};

/* ================================================================== */
/* Doğrulama yardımcıları                                             */
/* ================================================================== */

function dolu_(veri, alan) {
  var v = veri[alan];
  return !(v === undefined || v === null || (typeof v === 'string' && v.trim() === ''));
}

/** K19: metin alanı; zorunluysa boş olamaz; en çok 500 karakter. */
function metin_(veri, alan, zorunlu) {
  var v = dolu_(veri, alan) ? String(veri[alan]).trim() : '';
  if (zorunlu && !v) throw ktHata_('DOGRULAMA', ETIKET[alan] + ' boş bırakılamaz.', alan);
  if (v.length > 500) throw ktHata_('DOGRULAMA', ETIKET[alan] + ' en çok 500 karakter olabilir.', alan);
  return v;
}

/** K18: sayı alanı. pozitif=true ise > 0 olmalı; değilse ≥ 0. Boşsa null (zorunlu değilse). */
function sayi_(veri, alan, zorunlu, pozitif) {
  if (!dolu_(veri, alan)) {
    if (zorunlu) throw ktHata_('DOGRULAMA', ETIKET[alan] + ' boş bırakılamaz.', alan);
    return null;
  }
  var ham = veri[alan];
  var n = typeof ham === 'number' ? ham : Number(String(ham).trim());
  if (typeof ham === 'boolean' || !isFinite(n) || (pozitif ? !(n > 0) : n < 0)) {
    throw ktHata_('DOGRULAMA', ETIKET[alan] + (pozitif ? ' sıfırdan büyük bir sayı olmalı.' : ' geçersiz.'), alan);
  }
  return n;
}

function tamSayi_(veri, alan, zorunlu) {
  var n = sayi_(veri, alan, zorunlu, true);
  if (n !== null && Math.floor(n) !== n) throw ktHata_('DOGRULAMA', ETIKET[alan] + ' tam sayı olmalı.', alan);
  return n;
}

/** Değer, Listeler sekmesindeki ilgili listede olmalı. */
function listede_(deger, liste, alan) {
  var ok = (liste || []).some(function (x) { return String(x) === String(deger); });
  if (!ok) throw ktHata_('DOGRULAMA', ETIKET[alan] + ' geçersiz.', alan);
}

function kapaliMi_(isEmri) {
  return KAPALI_DURUMLAR.indexOf(String(isEmri.Durum)) >= 0;
}

/** K08 */
function kapaliIsEmriKontrol_(isEmri) {
  if (kapaliMi_(isEmri)) throw ktHata_('KURAL', 'Bu iş emri kapalı. Değişiklik yapılamaz.');
}

function aracBul_(aracId) {
  var a = bul_('Araclar', 'AracID', String(aracId || '').trim().toUpperCase());
  if (!a) throw ktHata_('BULUNAMADI', 'Araç bulunamadı.', 'aracId');
  return a;
}

function isEmriBul_(isEmriNo) {
  var ie = bul_('IsEmirleri', 'IsEmriNo', String(isEmriNo || '').trim().toUpperCase());
  if (!ie) throw ktHata_('BULUNAMADI', 'İş emri bulunamadı.', 'isEmriNo');
  return ie;
}

/** K05 */
function pasifKontrol_(arac) {
  if (String(arac.Durum) === 'Pasif') throw ktHata_('KURAL', 'Bu araç pasif durumda. İşlem yapılamaz.');
}

function plakaNormal_(p) {
  return String(p || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function plakaKarsilastir_(p) {
  return String(p || '').toUpperCase().replace(/\s+/g, '');
}

/* ================================================================== */
/* Sayaç (km/saat) kuralları – K05, K06, K07, K15                     */
/* ================================================================== */

/**
 * Sayaç değerlerini doğrular, yazmaz.
 * kapanis=true ise K15: SayacTuru KM → km, SAAT → saat, IKISI → ikisi zorunlu.
 * Döner: {km: sayı|null, saat: sayı|null}
 */
function sayacKontrol_(arac, veri, kapanis) {
  var tur = String(arac.SayacTuru);
  var kmIzin = tur === 'KM' || tur === 'IKISI';
  var saatIzin = tur === 'SAAT' || tur === 'IKISI';
  var km = dolu_(veri, 'km') ? tamSayi_(veri, 'km', false) : null;
  var saat = dolu_(veri, 'saat') ? sayi_(veri, 'saat', false, true) : null;

  if (kapanis) {
    if ((kmIzin && km === null) || (saatIzin && saat === null)) {
      throw ktHata_('DOGRULAMA', 'Kapanış için aracın güncel km/saat değerini girin.', kmIzin && km === null ? 'km' : 'saat');
    }
  }
  if (km !== null && !kmIzin) throw ktHata_('DOGRULAMA', 'Bu araçta km sayacı kullanılmıyor.', 'km');
  if (saat !== null && !saatIzin) throw ktHata_('DOGRULAMA', 'Bu araçta saat sayacı kullanılmıyor.', 'saat');
  if (km === null && saat === null) {
    throw ktHata_('DOGRULAMA', kmIzin ? 'Km boş bırakılamaz.' : 'Saat boş bırakılamaz.', kmIzin ? 'km' : 'saat');
  }

  var sonKm = arac.GuncelKm === '' || arac.GuncelKm === null ? null : Number(arac.GuncelKm);
  var sonSaat = arac.GuncelSaat === '' || arac.GuncelSaat === null ? null : Number(arac.GuncelSaat);

  // K06
  if (km !== null && sonKm !== null && km < sonKm) {
    throw ktHata_('KURAL', 'Girilen km (' + trSayi_(km) + ') aracın son km\'sinden (' + trSayi_(sonKm) + ') düşük olamaz.', 'km');
  }
  if (saat !== null && sonSaat !== null && saat < sonSaat) {
    throw ktHata_('KURAL', 'Girilen saat (' + trSayi_(saat) + ') aracın son saatinden (' + trSayi_(sonSaat) + ') düşük olamaz.', 'saat');
  }

  // K07
  if (veri.onay !== true) {
    var uyariKm = Number(parametre_('SayacUyariKm', 3000)) || 3000;
    var uyariSaat = Number(parametre_('SayacUyariSaat', 200)) || 200;
    if (km !== null && sonKm !== null && km - sonKm > uyariKm) {
      throw ktHata_('ONAY_GEREKLI', 'Son kayda göre ' + trSayi_(km - sonKm) + ' km artış var. Değer doğru mu?', 'km');
    }
    if (saat !== null && sonSaat !== null && saat - sonSaat > uyariSaat) {
      throw ktHata_('ONAY_GEREKLI', 'Son kayda göre ' + trSayi_(saat - sonSaat) + ' saat artış var. Değer doğru mu?', 'saat');
    }
  }
  return { km: km, saat: saat };
}

/** SayacOkumalari'na satır ekler ve Araclar.GuncelKm/GuncelSaat/SayacTarihi'ni günceller. */
function sayacYaz_(arac, sayac, kaynak, kullanici) {
  var simdi = new Date();
  ekle_('SayacOkumalari', {
    Tarih: simdi,
    AracID: arac.AracID,
    Km: sayac.km === null ? '' : sayac.km,
    Saat: sayac.saat === null ? '' : sayac.saat,
    Kaynak: kaynak,
    Kullanici: kullanici.kullaniciAdi
  });
  var d = { SayacTarihi: simdi };
  if (sayac.km !== null) d.GuncelKm = sayac.km;
  if (sayac.saat !== null) d.GuncelSaat = sayac.saat;
  guncelle_('Araclar', arac._satir, d);
  onbellekSil_(['araclar']);
  var yama = { aracId: String(arac.AracID).trim(), sayacTarihi: tarihMetni_(simdi) };
  if (sayac.km !== null) yama.guncelKm = sayac.km;
  if (sayac.saat !== null) yama.guncelSaat = sayac.saat;
  degisen_('araclar', 'aracId', yama);
}

/* ================================================================== */
/* Araç durumu (Bölüm 8.2)                                            */
/* ================================================================== */

function aracDurumuYaz_(aracId, yeniDurum) {
  var arac = bul_('Araclar', 'AracID', aracId);
  if (!arac || String(arac.Durum) === 'Pasif' || String(arac.Durum) === yeniDurum) return;
  guncelle_('Araclar', arac._satir, { Durum: yeniDurum });
  onbellekSil_(['araclar']);
  degisen_('araclar', 'aracId', { aracId: String(arac.AracID).trim(), durum: yeniDurum });
}

/** isEmriKapat / iptal sonrası: başka açık iş emri yoksa Aktif, varsa Kademede (biri DisServiste ise DisServiste). */
function aracDurumunuHesapla_(aracId, haricIsEmriNo) {
  var acik = oku_('IsEmirleri', ['IsEmriNo', 'AracID', 'Durum']).filter(function (r) {
    return String(r.AracID).trim() === aracId &&
      String(r.IsEmriNo).trim() !== haricIsEmriNo &&
      KAPALI_DURUMLAR.indexOf(String(r.Durum)) < 0;
  });
  var yeni = 'Aktif';
  if (acik.length) {
    yeni = acik.some(function (r) { return r.Durum === 'DisServiste'; }) ? 'DisServiste' : 'Kademede';
  }
  aracDurumuYaz_(aracId, yeni);
}

/* ================================================================== */
/* Başlangıç verisi                                                   */
/* ================================================================== */

/**
 * Kullanıcıya özel olmayan bölüm (araçlar, firmalar, parçalar…) 300 sn önbellekte tutulur ve her
 * yazma işleminde geçersiz kılınır (Kod.gs → baslangicOnbellekSil_). Ortalama maliyet yalnızca
 * Ofis/Yönetici'ye gittiği için iki ayrı kayıt vardır: bv_oy ve bv_k.
 * Önbellek doluyken e-tablo hiç açılmaz.
 */
function baslangicVerisi(veri, kullanici) {
  var oy = ofisMi_(kullanici);
  var anahtar = oy ? 'bv_oy' : 'bv_k';
  var c = buyukOnbellekAl_(anahtar);
  var o = c.deger;
  if (!o) {
    o = baslangicOrtak_(oy);
    buyukOnbellekKoy_(anahtar, o, 300, c.surum);
  }
  return {
    kullanici: { kullaniciAdi: kullanici.kullaniciAdi, adSoyad: kullanici.adSoyad, rol: kullanici.rol },
    araclar: o.araclar,
    firmalar: o.firmalar,
    parcalar: o.parcalar,
    acikIsEmriSayisi: o.acikIsEmriSayisi,
    listeler: o.listeler,
    parametreler: o.parametreler
  };
}

/** Başlangıç verisinin sayfalardan hesaplanan (kullanıcıdan bağımsız) bölümü. */
function baslangicOrtak_(oy) {
  var stok = stokHesapla_(true);
  var parcalar = parcaListesi_()
    .filter(function (p) { return p.aktif === 'Evet'; })
    .map(function (p) {
      var s = stok[p.parcaKodu] || { stok: 0, ortMaliyet: 0 };
      var o = { parcaKodu: p.parcaKodu, parcaAdi: p.parcaAdi, birim: p.birim, minStok: p.minStok, stok: s.stok };
      if (oy) o.ortMaliyet = round2_(s.ortMaliyet);
      return o;
    });
  var acikSayi = oku_('IsEmirleri', ['IsEmriNo', 'Durum']).filter(function (r) {
    return String(r.IsEmriNo).trim() !== '' && KAPALI_DURUMLAR.indexOf(String(r.Durum)) < 0;
  }).length;
  return {
    araclar: aracListesi_(),
    firmalar: firmaListesi_(),
    parcalar: parcalar,
    acikIsEmriSayisi: acikSayi,
    listeler: listeler_(),
    parametreler: { varsayilanKdvOrani: Number(parametre_('VarsayilanKdvOrani', 0.2)) }
  };
}

/* ================================================================== */
/* Araçlar                                                            */
/* ================================================================== */

function aracEkle(veri, kullanici) {
  var aracId = String(veri.aracId || '').trim().toUpperCase();
  if (!/^[A-Z0-9-]{2,12}$/.test(aracId)) {
    throw ktHata_('DOGRULAMA', 'Araç kodu 2–12 karakter olmalı; yalnızca harf, rakam ve tire içerebilir.', 'aracId'); // K03
  }
  var plaka = plakaNormal_(metin_(veri, 'plaka', true));
  var tur = metin_(veri, 'tur', true);
  var sayacTuru = metin_(veri, 'sayacTuru', true);
  var listeler = listeler_();
  listede_(tur, listeler.AracTuru, 'tur');
  listede_(sayacTuru, ['KM', 'SAAT', 'IKISI'], 'sayacTuru');

  var kmIzin = sayacTuru === 'KM' || sayacTuru === 'IKISI';
  var saatIzin = sayacTuru === 'SAAT' || sayacTuru === 'IKISI';
  var guncelKm = kmIzin && dolu_(veri, 'guncelKm') ? tamSayi_(veri, 'guncelKm', false) : null;
  var guncelSaat = saatIzin && dolu_(veri, 'guncelSaat') ? sayi_(veri, 'guncelSaat', false, true) : null;

  var modelYili = null;
  if (dolu_(veri, 'modelYili')) {
    modelYili = Number(veri.modelYili);
    var buYil = Number(Utilities.formatDate(new Date(), TZ, 'yyyy'));
    if (!isFinite(modelYili) || Math.floor(modelYili) !== modelYili || modelYili < 1950 || modelYili > buYil + 1) {
      throw ktHata_('DOGRULAMA', 'Model yılı 1950 ile ' + (buYil + 1) + ' arasında olmalı.', 'modelYili');
    }
  }
  var alisTarihi = dolu_(veri, 'alisTarihi') ? tarihAyristir_(veri.alisTarihi, 'alisTarihi', 'Alış tarihi') : '';
  var alisBedeli = sayi_(veri, 'alisBedeli', false, true);

  // K04: AracID ve Plaka benzersiz (plakada boşluk ve harf büyüklüğü yok sayılır)
  var mevcut = oku_('Araclar', ['AracID', 'Plaka']);
  mevcut.forEach(function (s) {
    if (String(s.AracID).trim().toUpperCase() === aracId) {
      throw ktHata_('KURAL', 'Bu araç kodu / plaka zaten kayıtlı: ' + aracId + '.', 'aracId');
    }
    if (plakaKarsilastir_(s.Plaka) === plakaKarsilastir_(plaka)) {
      throw ktHata_('KURAL', 'Bu araç kodu / plaka zaten kayıtlı: ' + String(s.Plaka).trim() + '.', 'plaka');
    }
  });

  var simdi = new Date();
  var kayit = {
    AracID: aracId,
    Plaka: plaka,
    Tur: tur,
    MarkaModel: metin_(veri, 'markaModel', false),
    ModelYili: modelYili === null ? '' : modelYili,
    SasiNo: metin_(veri, 'sasiNo', false),
    SayacTuru: sayacTuru,
    GuncelKm: guncelKm === null ? '' : guncelKm,
    GuncelSaat: guncelSaat === null ? '' : guncelSaat,
    SayacTarihi: (guncelKm !== null || guncelSaat !== null) ? simdi : '',
    Durum: 'Aktif',
    AlisTarihi: alisTarihi,
    AlisBedeli: alisBedeli === null ? '' : round2_(alisBedeli),
    Not: metin_(veri, 'not', false)
  };
  ekle_('Araclar', kayit);

  if (guncelKm !== null || guncelSaat !== null) {
    ekle_('SayacOkumalari', {
      Tarih: simdi, AracID: aracId,
      Km: guncelKm === null ? '' : guncelKm,
      Saat: guncelSaat === null ? '' : guncelSaat,
      Kaynak: 'Elle', Kullanici: kullanici.kullaniciAdi
    });
  }
  onbellekSil_(['araclar']);
  degisen_('araclar', 'aracId', {
    aracId: aracId, plaka: plaka, tur: tur, sayacTuru: sayacTuru,
    guncelKm: guncelKm, guncelSaat: guncelSaat,
    sayacTarihi: tarihMetni_(kayit.SayacTarihi), durum: 'Aktif'
  });
  log_(kullanici, 'aracEkle', 'Araclar', aracId, null, kayit);
  return { aracId: aracId };
}

function aracGuncelle(veri, kullanici) {
  var arac = aracBul_(veri.aracId);
  var d = {};
  var has = function (k) { return Object.prototype.hasOwnProperty.call(veri, k); };
  var listeler = listeler_();

  if (has('plaka')) {
    var plaka = plakaNormal_(metin_(veri, 'plaka', true));
    oku_('Araclar', ['AracID', 'Plaka']).forEach(function (s) {
      if (s._satir !== arac._satir && plakaKarsilastir_(s.Plaka) === plakaKarsilastir_(plaka)) {
        throw ktHata_('KURAL', 'Bu araç kodu / plaka zaten kayıtlı: ' + String(s.Plaka).trim() + '.', 'plaka');
      }
    });
    d.Plaka = plaka;
  }
  if (has('tur')) { var tur = metin_(veri, 'tur', true); listede_(tur, listeler.AracTuru, 'tur'); d.Tur = tur; }
  if (has('sayacTuru')) { var st = metin_(veri, 'sayacTuru', true); listede_(st, ['KM', 'SAAT', 'IKISI'], 'sayacTuru'); d.SayacTuru = st; }
  if (has('markaModel')) d.MarkaModel = metin_(veri, 'markaModel', false);
  if (has('modelYili')) {
    if (dolu_(veri, 'modelYili')) {
      var y = Number(veri.modelYili);
      var buYil = Number(Utilities.formatDate(new Date(), TZ, 'yyyy'));
      if (!isFinite(y) || Math.floor(y) !== y || y < 1950 || y > buYil + 1) {
        throw ktHata_('DOGRULAMA', 'Model yılı 1950 ile ' + (buYil + 1) + ' arasında olmalı.', 'modelYili');
      }
      d.ModelYili = y;
    } else {
      d.ModelYili = '';
    }
  }
  if (has('sasiNo')) d.SasiNo = metin_(veri, 'sasiNo', false);
  if (has('alisTarihi')) d.AlisTarihi = dolu_(veri, 'alisTarihi') ? tarihAyristir_(veri.alisTarihi, 'alisTarihi', 'Alış tarihi') : '';
  if (has('alisBedeli')) { var ab = sayi_(veri, 'alisBedeli', false, true); d.AlisBedeli = ab === null ? '' : round2_(ab); }
  if (has('not')) d.Not = metin_(veri, 'not', false);

  if (has('durum') && dolu_(veri, 'durum') && String(veri.durum) !== String(arac.Durum)) {
    var yeni = String(veri.durum);
    var eski = String(arac.Durum);
    var gecerli = (eski === 'Aktif' && yeni === 'Pasif') || (eski === 'Pasif' && yeni === 'Aktif');
    if (!gecerli) throw ktHata_('KURAL', 'Araç durumu yalnızca Aktif ile Pasif arasında değiştirilebilir.', 'durum');
    if (yeni === 'Pasif') {
      var acikVar = oku_('IsEmirleri', ['AracID', 'Durum']).some(function (r) {
        return String(r.AracID).trim() === String(arac.AracID) && KAPALI_DURUMLAR.indexOf(String(r.Durum)) < 0;
      });
      if (acikVar) throw ktHata_('KURAL', 'Açık iş emri olan araç pasif yapılamaz.', 'durum');
    }
    d.Durum = yeni;
  }

  if (!Object.keys(d).length) return { aracId: arac.AracID };
  var eskiDegerler = guncelle_('Araclar', arac._satir, d);
  onbellekSil_(['araclar']);
  var yama = { aracId: String(arac.AracID).trim() };
  if ('Plaka' in d) yama.plaka = d.Plaka;
  if ('Tur' in d) yama.tur = d.Tur;
  if ('SayacTuru' in d) yama.sayacTuru = d.SayacTuru;
  if ('Durum' in d) yama.durum = d.Durum;
  degisen_('araclar', 'aracId', yama);
  log_(kullanici, 'aracGuncelle', 'Araclar', arac.AracID, eskiDegerler, d);
  return { aracId: arac.AracID };
}

function aracDetay(veri, kullanici) {
  var oy = ofisMi_(kullanici);
  var arac = aracBul_(veri.aracId);
  var aracId = String(arac.AracID);
  var maliyetSutunlari = oy ? [] : ['AlisBedeli'];

  var sayaclar = oku_('SayacOkumalari', ['Tarih', 'AracID', 'Km', 'Saat', 'Kaynak', 'Kullanici'])
    .filter(function (s) { return String(s.AracID).trim() === aracId; })
    .reverse().slice(0, 10)
    .map(function (s) { return disari_('SayacOkumalari', s, ['AracID']); });

  var ieSutunlari = ['IsEmriNo', 'AcilisTarihi', 'AracID', 'Tur', 'Oncelik', 'Sikayet', 'Teshis', 'Durum', 'KapanisTarihi', 'GenelToplam'];
  var ieler = oku_('IsEmirleri', ieSutunlari).filter(function (r) { return String(r.AracID).trim() === aracId; }).reverse();
  var ieHaric = oy ? ['AracID'] : ['AracID', 'GenelToplam'];
  var acik = ieler.filter(function (r) { return KAPALI_DURUMLAR.indexOf(String(r.Durum)) < 0; })
    .map(function (r) { return disari_('IsEmirleri', r, ieHaric); });
  var son = ieler.filter(function (r) { return KAPALI_DURUMLAR.indexOf(String(r.Durum)) >= 0; }).slice(0, 10)
    .map(function (r) { return disari_('IsEmirleri', r, ieHaric); });

  return {
    arac: disari_('Araclar', arac, maliyetSutunlari),
    sonSayaclar: sayaclar,
    acikIsEmirleri: acik,
    sonIsEmirleri: son
  };
}

/* ================================================================== */
/* Sayaç ve yakıt                                                     */
/* ================================================================== */

function sayacKaydet(veri, kullanici) {
  var arac = aracBul_(veri.aracId);
  pasifKontrol_(arac);
  var s = sayacKontrol_(arac, veri, false);
  sayacYaz_(arac, s, 'Elle', kullanici);
  log_(kullanici, 'sayacKaydet', 'SayacOkumalari', arac.AracID, { GuncelKm: arac.GuncelKm, GuncelSaat: arac.GuncelSaat }, { Km: s.km, Saat: s.saat });
  return { aracId: String(arac.AracID), km: s.km, saat: s.saat };
}

function yakitKaydet(veri, kullanici) {
  var arac = aracBul_(veri.aracId);
  pasifKontrol_(arac);
  var litre = sayi_(veri, 'litre', true, true);
  var tutar = sayi_(veri, 'tutar', true, true);
  var s = (dolu_(veri, 'km') || dolu_(veri, 'saat')) ? sayacKontrol_(arac, veri, false) : null;

  var kayit = {
    Tarih: new Date(),
    AracID: arac.AracID,
    Litre: litre,
    Tutar: round2_(tutar),
    Km: s && s.km !== null ? s.km : '',
    Saat: s && s.saat !== null ? s.saat : '',
    Kaynak: 'Uygulama'
  };
  ekle_('Yakit', kayit);
  if (s) sayacYaz_(arac, s, 'Yakit', kullanici);
  log_(kullanici, 'yakitKaydet', 'Yakit', arac.AracID, null, kayit);
  return { aracId: String(arac.AracID) };
}

/* ================================================================== */
/* İş emirleri                                                        */
/* ================================================================== */

function isEmriAc(veri, kullanici) {
  var arac = aracBul_(veri.aracId);
  pasifKontrol_(arac);
  var listeler = listeler_();
  var tur = metin_(veri, 'tur', true);
  listede_(tur, listeler.IsEmriTur, 'tur');
  var oncelik = metin_(veri, 'oncelik', true);
  listede_(oncelik, ['Normal', 'Acil'], 'oncelik');
  var sikayet = metin_(veri, 'sikayet', true);
  var soforAdi = metin_(veri, 'soforAdi', false); // servis raporu için (proje sahibinin isteği)

  // K17: en çok 3 fotoğraf; tür ve boyut kontrolü. Önce hepsi doğrulanır, sonra yazılır.
  var fotolar = Array.isArray(veri.fotograflar) ? veri.fotograflar : [];
  if (fotolar.length > 3) throw ktHata_('DOGRULAMA', DOSYA_HATASI, 'fotograflar');
  var hazirlar = fotolar.map(function (f) { return dosyaHazirla_(f, 'fotograflar'); });

  var yil = Utilities.formatDate(new Date(), TZ, 'yyyy');
  var isEmriNo = yeniNo_('IsEmirleri', 'IE-' + yil + '-', 4);
  var aracId = String(arac.AracID);

  var baglantilar = hazirlar.map(function (hz, i) {
    return dosyaKaydet_('FotografKlasorID', isEmriNo + '_' + aracId + '_' + (i + 1), hz);
  });

  var simdi = new Date();
  var kayit = {
    IsEmriNo: isEmriNo,
    AcilisTarihi: simdi,
    AracID: aracId,
    Tur: tur,
    Oncelik: oncelik,
    Sikayet: sikayet,
    Durum: 'Acik',
    AcanKullanici: kullanici.kullaniciAdi
  };
  if (soforAdi) {
    ekSutunlariHazirla_('IsEmirleri');
    kayit.SoforAdi = soforAdi;
  }
  ekle_('IsEmirleri', kayit);

  ekle_('ArizaBildirimleri', {
    BildirimID: yeniNo_('ArizaBildirimleri', 'B-', 6),
    Tarih: simdi,
    AracID: aracId,
    Bildiren: kullanici.adSoyad,
    Sikayet: sikayet,
    Aciliyet: oncelik,
    Fotograflar: baglantilar.join(';'),
    Durum: 'IsEmrineDonustu',
    IsEmriNo: isEmriNo
  });

  // Bölüm 8.2: araç Kademede (araç DisServiste ise değişmez)
  if (String(arac.Durum) !== 'DisServiste') aracDurumuYaz_(aracId, 'Kademede');

  acikIsEmriFark_(1);
  log_(kullanici, 'isEmriAc', 'IsEmirleri', isEmriNo, null, kayit);
  return { isEmriNo: isEmriNo };
}

function isEmriListe(veri, kullanici) {
  var kapsam = veri.kapsam === 'tumu' ? 'tumu' : 'acik';
  var limit = Math.min(Math.max(parseInt(veri.limit, 10) || 50, 1), 500);
  var aracId = dolu_(veri, 'aracId') ? String(veri.aracId).trim().toUpperCase() : '';
  var plakalar = {};
  aracListesi_().forEach(function (a) { plakalar[a.aracId] = a.plaka; });

  var satirlar = oku_('IsEmirleri', ['IsEmriNo', 'AcilisTarihi', 'AracID', 'Tur', 'Oncelik', 'Sikayet', 'Durum'])
    .filter(function (r) {
      if (!String(r.IsEmriNo).trim()) return false;
      if (aracId && String(r.AracID).trim() !== aracId) return false;
      return kapsam === 'tumu' || KAPALI_DURUMLAR.indexOf(String(r.Durum)) < 0;
    })
    .reverse(); // yeniden eskiye

  if (kapsam === 'acik') {
    // Acil olanlar üstte (kendi içinde yeniden eskiye)
    satirlar = satirlar.filter(function (r) { return r.Oncelik === 'Acil'; })
      .concat(satirlar.filter(function (r) { return r.Oncelik !== 'Acil'; }));
  }

  return satirlar.slice(0, limit).map(function (r) {
    return {
      isEmriNo: String(r.IsEmriNo),
      acilisTarihi: tarihSaatMetni_(r.AcilisTarihi),
      aracId: String(r.AracID),
      plaka: plakalar[String(r.AracID).trim()] || '',
      tur: String(r.Tur),
      oncelik: String(r.Oncelik),
      sikayet: String(r.Sikayet),
      durum: String(r.Durum)
    };
  });
}

function isEmriDetay(veri, kullanici) {
  var oy = ofisMi_(kullanici);
  var ie = isEmriBul_(veri.isEmriNo);
  var no = String(ie.IsEmriNo);
  var toplamSutunlari = ['ParcaToplam', 'IscilikToplam', 'DisServisToplam', 'GenelToplam'];

  var isEmri = disari_('IsEmirleri', ie, oy ? [] : toplamSutunlari);
  // Servis raporu alanları her zaman döner (sütun henüz yoksa boş); ekran bundan sunucunun yeni olduğunu anlar.
  if (isEmri.soforAdi === undefined) isEmri.soforAdi = '';
  if (isEmri.yapilanIslem === undefined) isEmri.yapilanIslem = '';
  var arac = bul_('Araclar', 'AracID', String(ie.AracID));
  if (arac) {
    isEmri.plaka = String(arac.Plaka);
    isEmri.aracTur = String(arac.Tur);
    isEmri.sayacTuru = String(arac.SayacTuru);
    isEmri.guncelKm = arac.GuncelKm === '' ? null : Number(arac.GuncelKm);
    isEmri.guncelSaat = arac.GuncelSaat === '' ? null : Number(arac.GuncelSaat);
  }

  var iscilik = oku_('Iscilik', tumSutunlar_('Iscilik'))
    .filter(function (r) { return String(r.IsEmriNo).trim() === no; })
    .map(function (r) { return disari_('Iscilik', r, oy ? ['IsEmriNo'] : ['IsEmriNo', 'SaatUcreti', 'Tutar']); });

  var parcalar = {};
  parcaListesi_().forEach(function (p) { parcalar[p.parcaKodu] = p; });
  var hareketler = oku_('ParcaHareketleri', ['HareketID', 'Tarih', 'Tur', 'ParcaKodu', 'Miktar', 'BirimMaliyet', 'Tutar', 'IsEmriNo'])
    .filter(function (r) { return String(r.IsEmriNo).trim() === no && (r.Tur === 'CIKIS' || r.Tur === 'IADE'); })
    .map(function (r) {
      var o = disari_('ParcaHareketleri', r, oy ? ['IsEmriNo'] : ['IsEmriNo', 'BirimMaliyet', 'Tutar']);
      var p = parcalar[String(r.ParcaKodu).trim()];
      o.parcaAdi = p ? p.parcaAdi : '';
      o.birim = p ? p.birim : '';
      return o;
    });

  var firmalar = {};
  firmaListesi_().forEach(function (f) { firmalar[f.firmaId] = f.firmaAdi; });
  var disHaric = oy ? ['IsEmriNo'] : ['IsEmriNo', 'KdvHaricTutar', 'KdvOrani', 'KdvTutari', 'GenelToplam', 'OdemeDurumu', 'FaturaDosyasi'];
  var disServis = oku_('DisServis', tumSutunlar_('DisServis'))
    .filter(function (r) { return String(r.IsEmriNo).trim() === no; })
    .map(function (r) {
      var o = disari_('DisServis', r, disHaric);
      o.firmaAdi = firmalar[String(r.FirmaID).trim()] || '';
      if (!oy) o.faturaDosyasiVar = String(r.FaturaDosyasi).trim() !== '';
      return o;
    });

  var fotograflar = [];
  oku_('ArizaBildirimleri', ['Fotograflar', 'IsEmriNo']).forEach(function (r) {
    if (String(r.IsEmriNo).trim() !== no) return;
    String(r.Fotograflar).split(';').forEach(function (b) { b = b.trim(); if (b) fotograflar.push(b); });
  });

  var sonuc = { isEmri: isEmri, iscilik: iscilik, parcaHareketleri: hareketler, disServis: disServis, fotograflar: fotograflar };
  if (oy) {
    sonuc.maliyet = String(ie.Durum) === 'Kapatildi'
      ? { parca: Number(ie.ParcaToplam) || 0, iscilik: Number(ie.IscilikToplam) || 0,
          disServis: Number(ie.DisServisToplam) || 0, toplam: Number(ie.GenelToplam) || 0 }
      : isEmriToplamlari_(no);
  }
  return sonuc;
}

// Bölüm 8.1: isEmriGuncelle ile gidilebilecek durumlar
var IS_EMRI_GECISLERI = {
  Acik: ['Teshiste', 'ParcaBekliyor', 'Onarimda', 'Iptal'],
  Teshiste: ['ParcaBekliyor', 'Onarimda'],
  ParcaBekliyor: ['Onarimda'],
  Onarimda: ['ParcaBekliyor', 'Tamamlandi'],
  DisServiste: [],
  Tamamlandi: ['Onarimda']
};

function isEmriGuncelle(veri, kullanici) {
  var ie = isEmriBul_(veri.isEmriNo);
  kapaliIsEmriKontrol_(ie); // K08
  var mevcut = String(ie.Durum);
  var d = {};

  if (Object.prototype.hasOwnProperty.call(veri, 'teshis')) {
    d.Teshis = metin_(veri, 'teshis', false);
  }
  // Servis raporu alanları (proje sahibinin isteği)
  var yeniAlan = false;
  if (Object.prototype.hasOwnProperty.call(veri, 'soforAdi')) { d.SoforAdi = metin_(veri, 'soforAdi', false); yeniAlan = true; }
  if (Object.prototype.hasOwnProperty.call(veri, 'yapilanIslem')) { d.YapilanIslem = metin_(veri, 'yapilanIslem', false); yeniAlan = true; }
  if (yeniAlan) ekSutunlariHazirla_('IsEmirleri');

  var hedef = dolu_(veri, 'durum') ? String(veri.durum).trim() : '';
  if (!hedef && d.Teshis && mevcut === 'Acik') hedef = 'Teshiste'; // teşhis yazılınca Acik → Teshiste

  if (hedef && hedef !== mevcut) {
    if (hedef === 'Iptal' && kullanici.rolKisa !== 'Y') throw ktHata_('YETKI_YOK', 'Bu işlem için yetkiniz yok.');
    var izinli = IS_EMRI_GECISLERI[mevcut] || [];
    if (izinli.indexOf(hedef) < 0) {
      throw ktHata_('KURAL', 'İş emri bu durumdan istenen duruma geçirilemez.', 'durum');
    }
    // Servis raporu: "Tamamlandı" için ne yapıldığı yazılmış olmalı
    if (hedef === 'Tamamlandi') {
      var yapilan = d.YapilanIslem !== undefined ? d.YapilanIslem : String(ie.YapilanIslem === undefined ? '' : ie.YapilanIslem).trim();
      if (!yapilan) throw ktHata_('KURAL', 'Tamamlandı demeden önce "Yapılan işlem" alanını doldurun.', 'yapilanIslem');
    }
    d.Durum = hedef;
  }

  if (!Object.keys(d).length) return { isEmriNo: String(ie.IsEmriNo), durum: mevcut };
  var eski = guncelle_('IsEmirleri', ie._satir, d);
  if (d.Durum === 'Iptal') {
    aracDurumunuHesapla_(String(ie.AracID).trim(), String(ie.IsEmriNo));
    acikIsEmriFark_(-1);
  }
  log_(kullanici, 'isEmriGuncelle', 'IsEmirleri', String(ie.IsEmriNo), eski, d);
  return { isEmriNo: String(ie.IsEmriNo), durum: d.Durum || mevcut };
}

/* ================================================================== */
/* İşçilik                                                            */
/* ================================================================== */

function iscilikEkle(veri, kullanici) {
  var ie = isEmriBul_(veri.isEmriNo);
  kapaliIsEmriKontrol_(ie); // K08
  var saat = dolu_(veri, 'saat') ? Number(veri.saat) : NaN;
  if (!isFinite(saat) || saat < 0.25 || saat > 24 || Math.abs(saat * 4 - Math.round(saat * 4)) > 1e-9) {
    throw ktHata_('DOGRULAMA', 'Saat 0,25 ile 24 arasında olmalı (çeyrek saat adımlarla).', 'saat'); // K09
  }
  var tarih = dolu_(veri, 'tarih') ? tarihAyristir_(veri.tarih, 'tarih', 'Tarih') : bugun_();
  if (tarih.getTime() > bugun_().getTime()) throw ktHata_('DOGRULAMA', 'Tarih ileri bir tarih olamaz.', 'tarih');

  var ucret = Number(parametre_('IscilikSaatUcreti', 0));
  if (!isFinite(ucret) || ucret < 0) throw sunucuHatasi_('IscilikSaatUcreti parametresi geçersiz.');
  var kayitId = yeniNo_('Iscilik', 'I-', 6);
  var kayit = {
    KayitID: kayitId,
    Tarih: tarih,
    IsEmriNo: String(ie.IsEmriNo),
    Calisan: kullanici.adSoyad,
    Saat: saat,
    SaatUcreti: ucret,
    Tutar: round2_(saat * ucret)
  };
  ekle_('Iscilik', kayit);
  log_(kullanici, 'iscilikEkle', 'Iscilik', kayitId, null, kayit);
  return { kayitId: kayitId };
}

/* ================================================================== */
/* Parça ve firma kartları                                            */
/* ================================================================== */

function parcaEkle(veri, kullanici) {
  var parcaAdi = metin_(veri, 'parcaAdi', true);
  var birim = metin_(veri, 'birim', true);
  listede_(birim, listeler_().Birim, 'birim');
  var minStok = sayi_(veri, 'minStok', false, false);
  var anahtar = kucukHarf_(parcaAdi);
  oku_('Parcalar', ['ParcaKodu', 'ParcaAdi']).forEach(function (p) {
    if (kucukHarf_(String(p.ParcaAdi).trim()) === anahtar) {
      throw ktHata_('KURAL', 'Bu adla kayıtlı bir parça zaten var: ' + p.ParcaKodu + '.', 'parcaAdi');
    }
  });
  var parcaKodu = yeniNo_('Parcalar', 'P-', 4);
  var kayit = {
    ParcaKodu: parcaKodu,
    ParcaAdi: parcaAdi,
    Kategori: metin_(veri, 'kategori', false),
    Birim: birim,
    UyumluAracTurleri: metin_(veri, 'uyumluAracTurleri', false),
    RafYeri: metin_(veri, 'rafYeri', false),
    MinStok: minStok === null ? 0 : minStok,
    Aktif: 'Evet'
  };
  ekle_('Parcalar', kayit);
  onbellekSil_(['parcalar']);
  degisen_('parcalar', 'parcaKodu', {
    parcaKodu: parcaKodu, parcaAdi: parcaAdi, birim: birim, minStok: Number(kayit.MinStok) || 0, stok: 0, ortMaliyet: 0
  });
  log_(kullanici, 'parcaEkle', 'Parcalar', parcaKodu, null, kayit);
  return { parcaKodu: parcaKodu };
}

function firmaEkle(veri, kullanici) {
  var firmaAdi = metin_(veri, 'firmaAdi', true);
  var tur = metin_(veri, 'tur', true);
  listede_(tur, listeler_().FirmaTur, 'tur');
  var vergiNo = metin_(veri, 'vergiNo', false).replace(/\s+/g, '');
  if (vergiNo && !/^\d{10,11}$/.test(vergiNo)) {
    throw ktHata_('DOGRULAMA', 'Vergi no 10 veya 11 haneli olmalı.', 'vergiNo');
  }
  if (vergiNo) {
    oku_('Firmalar', ['FirmaID', 'VergiNo']).forEach(function (f) {
      if (String(f.VergiNo).replace(/\s+/g, '') === vergiNo) {
        throw ktHata_('KURAL', 'Bu vergi numarasıyla kayıtlı bir firma zaten var: ' + f.FirmaID + '.', 'vergiNo');
      }
    });
  }
  var firmaId = yeniNo_('Firmalar', 'F-', 3);
  var kayit = {
    FirmaID: firmaId,
    FirmaAdi: firmaAdi,
    Tur: tur,
    VergiNo: vergiNo,
    Telefon: metin_(veri, 'telefon', false),
    Adres: metin_(veri, 'adres', false)
  };
  ekle_('Firmalar', kayit);
  onbellekSil_(['firmalar']);
  degisen_('firmalar', 'firmaId', { firmaId: firmaId, firmaAdi: firmaAdi, tur: tur });
  log_(kullanici, 'firmaEkle', 'Firmalar', firmaId, null, kayit);
  return { firmaId: firmaId };
}

/* ================================================================== */
/* Stok hareketleri                                                   */
/* ================================================================== */

function parcaBul_(parcaKodu) {
  var p = bul_('Parcalar', 'ParcaKodu', String(parcaKodu || '').trim().toUpperCase());
  if (!p) throw ktHata_('BULUNAMADI', 'Parça bulunamadı.', 'parcaKodu');
  return p;
}

function parcaAlis(veri, kullanici) {
  var parca = parcaBul_(veri.parcaKodu);
  if (String(parca.Aktif).trim() === 'Hayir') throw ktHata_('KURAL', 'Bu parça kullanımdan kaldırılmış.', 'parcaKodu');
  var miktar = sayi_(veri, 'miktar', true, true);
  var birimFiyat = sayi_(veri, 'birimFiyat', true, true);
  var firma = bul_('Firmalar', 'FirmaID', String(veri.firmaId || '').trim().toUpperCase());
  if (!firma) throw ktHata_('BULUNAMADI', 'Firma bulunamadı.', 'firmaId');
  var kod = String(parca.ParcaKodu);

  var hareketId = yeniNo_('ParcaHareketleri', 'H-', 6);
  var kayit = {
    HareketID: hareketId,
    Tarih: new Date(),
    Tur: 'ALIS',
    ParcaKodu: kod,
    Miktar: miktar,
    BirimMaliyet: round2_(birimFiyat),
    Tutar: round2_(miktar * birimFiyat),
    FirmaID: String(firma.FirmaID),
    FaturaNo: metin_(veri, 'faturaNo', false),
    Kullanici: kullanici.kullaniciAdi
  };
  ekle_('ParcaHareketleri', kayit);
  stokOnbellekSil_();
  log_(kullanici, 'parcaAlis', 'ParcaHareketleri', hareketId, null, kayit);

  var s = stokHesapla_(false)[kod] || { stok: 0, ortMaliyet: 0 };
  degisen_('parcalar', 'parcaKodu', { parcaKodu: kod.trim(), stok: s.stok, ortMaliyet: round2_(s.ortMaliyet) });
  return { hareketId: hareketId, yeniStok: s.stok, yeniOrtMaliyet: round2_(s.ortMaliyet) };
}

function parcaCikis(veri, kullanici) {
  // K01: iş emri yoksa veya Kapatildi/Iptal ise parça çıkışı yapılamaz
  var ie = bul_('IsEmirleri', 'IsEmriNo', String(veri.isEmriNo || '').trim().toUpperCase());
  if (!ie || kapaliMi_(ie)) throw ktHata_('KURAL', 'Kapalı veya iptal edilmiş iş emrine parça çıkışı yapılamaz.', 'isEmriNo');
  var parca = parcaBul_(veri.parcaKodu);
  var miktar = sayi_(veri, 'miktar', true, true);
  var kod = String(parca.ParcaKodu);

  // Kilit altında güncel ortalama (önbelleksiz) – Bölüm 10.2
  var s = stokHesapla_(false)[kod] || { stok: 0, ortMaliyet: 0 };
  if (miktar > s.stok + 1e-9) {
    throw ktHata_('KURAL', 'Stok yetersiz. Mevcut stok: ' + trSayi_(s.stok) + ' ' + String(parca.Birim) + '.', 'miktar'); // K02
  }

  var hareketId = yeniNo_('ParcaHareketleri', 'H-', 6);
  var birimMaliyet = round2_(s.ortMaliyet);
  var tutar = round2_(miktar * s.ortMaliyet);
  var kayit = {
    HareketID: hareketId,
    Tarih: new Date(),
    Tur: 'CIKIS',
    ParcaKodu: kod,
    Miktar: miktar,
    BirimMaliyet: birimMaliyet,
    Tutar: tutar,
    IsEmriNo: String(ie.IsEmriNo),
    Kullanici: kullanici.kullaniciAdi
  };
  ekle_('ParcaHareketleri', kayit);
  stokOnbellekSil_();
  log_(kullanici, 'parcaCikis', 'ParcaHareketleri', hareketId, null, kayit);
  var kalanStok = Math.round((s.stok - miktar) * 10000) / 10000;
  degisen_('parcalar', 'parcaKodu', { parcaKodu: kod.trim(), stok: kalanStok });
  return { hareketId: hareketId, birimMaliyet: birimMaliyet, tutar: tutar, kalanStok: kalanStok };
}

function stokListe(veri, kullanici) {
  var arama = dolu_(veri, 'arama') ? kucukHarf_(String(veri.arama).trim()) : '';
  var stok = stokHesapla_(true);
  return parcaListesi_()
    .filter(function (p) {
      return !arama || kucukHarf_(p.parcaKodu).indexOf(arama) >= 0 || kucukHarf_(p.parcaAdi).indexOf(arama) >= 0;
    })
    .map(function (p) {
      var s = stok[p.parcaKodu] || { stok: 0, ortMaliyet: 0, stokDegeri: 0 };
      return {
        parcaKodu: p.parcaKodu,
        parcaAdi: p.parcaAdi,
        birim: p.birim,
        stok: s.stok,
        ortMaliyet: round2_(s.ortMaliyet),
        stokDegeri: s.stokDegeri,
        minStok: p.minStok,
        kritik: s.stok <= p.minStok // R_StokDurumu ile aynı kural
      };
    });
}

/* ================================================================== */
/* Dış servis ve faturalar                                            */
/* ================================================================== */

var DIS_SERVISE_GONDERILEBILIR = ['Acik', 'Teshiste', 'ParcaBekliyor', 'Onarimda'];

function disServiseGonder(veri, kullanici) {
  var ie = isEmriBul_(veri.isEmriNo);
  kapaliIsEmriKontrol_(ie); // K08
  if (DIS_SERVISE_GONDERILEBILIR.indexOf(String(ie.Durum)) < 0) {
    throw ktHata_('KURAL', 'İş emri bu durumdayken dış servise gönderilemez.');
  }
  var firma = bul_('Firmalar', 'FirmaID', String(veri.firmaId || '').trim().toUpperCase());
  if (!firma) throw ktHata_('BULUNAMADI', 'Firma bulunamadı.', 'firmaId');
  var yapilanIs = metin_(veri, 'yapilanIs', true);

  var kayitId = yeniNo_('DisServis', 'D-', 4);
  var aracId = String(ie.AracID).trim();
  var kayit = {
    KayitID: kayitId,
    IsEmriNo: String(ie.IsEmriNo),
    AracID: aracId,
    FirmaID: String(firma.FirmaID),
    GonderimTarihi: bugun_(),
    YapilanIs: yapilanIs
  };
  ekle_('DisServis', kayit);
  guncelle_('IsEmirleri', ie._satir, { Durum: 'DisServiste' });
  aracDurumuYaz_(aracId, 'DisServiste');
  log_(kullanici, 'disServiseGonder', 'DisServis', kayitId, null, kayit);
  return { kayitId: kayitId };
}

function disServisBul_(kayitId) {
  var d = bul_('DisServis', 'KayitID', String(kayitId || '').trim().toUpperCase());
  if (!d) throw ktHata_('BULUNAMADI', 'Dış servis kaydı bulunamadı.', 'kayitId');
  return d;
}

function bosMu_(v) {
  return v === '' || v === null || v === undefined || String(v).trim() === '';
}

function disServisDonus(veri, kullanici) {
  var ds = disServisBul_(veri.kayitId);
  var ie = isEmriBul_(ds.IsEmriNo);
  kapaliIsEmriKontrol_(ie); // K08
  if (!bosMu_(ds.DonusTarihi)) throw ktHata_('KURAL', 'Bu dış servis kaydının dönüşü zaten girilmiş.');

  var donus = dolu_(veri, 'donusTarihi') ? tarihAyristir_(veri.donusTarihi, 'donusTarihi', 'Dönüş tarihi') : bugun_();
  if (donus.getTime() > bugun_().getTime()) throw ktHata_('DOGRULAMA', 'Dönüş tarihi ileri bir tarih olamaz.', 'donusTarihi');
  if (ds.GonderimTarihi instanceof Date && donus.getTime() < ds.GonderimTarihi.getTime()) {
    throw ktHata_('DOGRULAMA', 'Dönüş tarihi gönderim tarihinden önce olamaz.', 'donusTarihi');
  }
  var hazir = veri.dosya ? dosyaHazirla_(veri.dosya, 'dosya') : null;

  var kayitId = String(ds.KayitID);
  var d = { DonusTarihi: donus };
  if (hazir) {
    var ad = [ds.IsEmriNo, ds.AracID, ds.FirmaID, bosMu_(ds.FaturaNo) ? kayitId : ds.FaturaNo].join('_');
    d.FaturaDosyasi = dosyaKaydet_('FaturaKlasorID', ad, hazir);
    d.Yukleyen = kullanici.kullaniciAdi;
    d.YuklemeZamani = new Date();
  }
  var eski = guncelle_('DisServis', ds._satir, d);

  var tum = oku_('DisServis', ['KayitID', 'IsEmriNo', 'AracID', 'DonusTarihi']);
  var isEmriNo = String(ie.IsEmriNo);
  var aracId = String(ds.AracID).trim();
  // İş emri → Onarimda (o iş emrinde dönüşü bekleyen başka kayıt yoksa)
  var ieBekleyen = tum.some(function (r) {
    return String(r.KayitID) !== kayitId && String(r.IsEmriNo).trim() === isEmriNo && bosMu_(r.DonusTarihi);
  });
  if (!ieBekleyen && String(ie.Durum) === 'DisServiste') guncelle_('IsEmirleri', ie._satir, { Durum: 'Onarimda' });
  // Araç → Kademede (aracın dışarıda başka kaydı yoksa)
  var aracDisarida = tum.some(function (r) {
    return String(r.KayitID) !== kayitId && String(r.AracID).trim() === aracId && bosMu_(r.DonusTarihi);
  });
  if (!aracDisarida) aracDurumuYaz_(aracId, 'Kademede');

  log_(kullanici, 'disServisDonus', 'DisServis', kayitId, eski, d);
  return { kayitId: kayitId };
}

function faturaNoNormal_(s) {
  return String(s || '').replace(/\s+/g, '').toUpperCase();
}

function faturaGir(veri, kullanici) {
  var ds = disServisBul_(veri.kayitId);
  var ie = isEmriBul_(ds.IsEmriNo);
  kapaliIsEmriKontrol_(ie); // K08

  var faturaNo = metin_(veri, 'faturaNo', true);
  var faturaTarihi = dolu_(veri, 'faturaTarihi')
    ? tarihAyristir_(veri.faturaTarihi, 'faturaTarihi', 'Fatura tarihi')
    : (function () { throw ktHata_('DOGRULAMA', 'Fatura tarihi boş bırakılamaz.', 'faturaTarihi'); })();

  // K11
  var haric = dolu_(veri, 'kdvHaricTutar') ? Number(veri.kdvHaricTutar) : NaN;
  var oran = dolu_(veri, 'kdvOrani') ? Number(veri.kdvOrani) : NaN;
  if (!isFinite(haric) || !(haric > 0)) throw ktHata_('DOGRULAMA', 'Geçerli bir KDV oranı ve tutar girin.', 'kdvHaricTutar');
  if ([0, 0.01, 0.1, 0.2].indexOf(oran) < 0) throw ktHata_('DOGRULAMA', 'Geçerli bir KDV oranı ve tutar girin.', 'kdvOrani');

  // K12: bugünden ileri ve gönderim tarihinden 30 günden eski olamaz
  var gonderim = ds.GonderimTarihi instanceof Date ? ds.GonderimTarihi.getTime() : null;
  if (faturaTarihi.getTime() > bugun_().getTime() ||
      (gonderim !== null && faturaTarihi.getTime() < gonderim - 30 * 24 * 60 * 60 * 1000)) {
    throw ktHata_('DOGRULAMA', 'Fatura tarihi geçersiz.', 'faturaTarihi');
  }

  // K10: aynı FirmaID + FaturaNo (boşluksuz, büyük harf) ikinci kez olamaz
  var kayitId = String(ds.KayitID);
  var firmaId = String(ds.FirmaID).trim();
  var normal = faturaNoNormal_(faturaNo);
  oku_('DisServis', ['KayitID', 'FirmaID', 'FaturaNo']).forEach(function (r) {
    if (String(r.KayitID) !== kayitId && String(r.FirmaID).trim() === firmaId && faturaNoNormal_(r.FaturaNo) === normal) {
      throw ktHata_('KURAL', 'Bu firmaya ait ' + faturaNo + ' numaralı fatura zaten kayıtlı (' + r.KayitID + ').', 'faturaNo');
    }
  });

  var hazir = veri.dosya ? dosyaHazirla_(veri.dosya, 'dosya') : null;
  var kdv = round2_(haric * oran);
  var d = {
    FaturaNo: faturaNo,
    FaturaTarihi: faturaTarihi,
    KdvHaricTutar: round2_(haric),
    KdvOrani: oran,
    KdvTutari: kdv,
    GenelToplam: round2_(haric + kdv),
    Yukleyen: kullanici.kullaniciAdi,
    YuklemeZamani: new Date()
  };
  if (bosMu_(ds.OdemeDurumu)) d.OdemeDurumu = 'Odenmedi';
  if (hazir) {
    d.FaturaDosyasi = dosyaKaydet_('FaturaKlasorID', [ds.IsEmriNo, ds.AracID, ds.FirmaID, faturaNo].join('_'), hazir);
  }
  var eski = guncelle_('DisServis', ds._satir, d);
  log_(kullanici, 'faturaGir', 'DisServis', kayitId, eski, d);
  return { kayitId: kayitId, kdvTutari: d.KdvTutari, genelToplam: d.GenelToplam };
}

function bekleyenFaturalar(veri, kullanici) {
  var plakalar = {};
  aracListesi_().forEach(function (a) { plakalar[a.aracId] = a.plaka; });
  var firmalar = {};
  firmaListesi_().forEach(function (f) { firmalar[f.firmaId] = f.firmaAdi; });
  var ieDurum = {};
  oku_('IsEmirleri', ['IsEmriNo', 'Durum']).forEach(function (r) { ieDurum[String(r.IsEmriNo).trim()] = String(r.Durum); });
  var bugun = bugun_().getTime();

  var faturaBekleyen = [];
  var disarida = [];
  oku_('DisServis', ['KayitID', 'IsEmriNo', 'AracID', 'FirmaID', 'GonderimTarihi', 'DonusTarihi', 'YapilanIs', 'FaturaNo', 'FaturaTarihi', 'KdvHaricTutar', 'KdvOrani', 'FaturaDosyasi'])
    .forEach(function (r) {
      if (!String(r.KayitID).trim()) return;
      if (ieDurum[String(r.IsEmriNo).trim()] === 'Iptal') return;
      var o = {
        kayitId: String(r.KayitID),
        isEmriNo: String(r.IsEmriNo),
        aracId: String(r.AracID),
        plaka: plakalar[String(r.AracID).trim()] || '',
        firmaId: String(r.FirmaID),
        firmaAdi: firmalar[String(r.FirmaID).trim()] || '',
        gonderimTarihi: tarihMetni_(r.GonderimTarihi),
        donusTarihi: tarihMetni_(r.DonusTarihi),
        yapilanIs: String(r.YapilanIs),
        faturaNo: String(r.FaturaNo),
        faturaTarihi: tarihMetni_(r.FaturaTarihi),
        kdvHaricTutar: r.KdvHaricTutar,
        kdvOrani: r.KdvOrani,
        faturaDosyasi: String(r.FaturaDosyasi).trim()
      };
      if (bosMu_(r.DonusTarihi)) {
        o.gun = r.GonderimTarihi instanceof Date ? Math.round((bugun - r.GonderimTarihi.getTime()) / 86400000) : null;
        disarida.push(o);
      } else if (bosMu_(r.FaturaNo) || bosMu_(r.KdvHaricTutar)) {
        faturaBekleyen.push(o);
      }
    });
  return { faturaBekleyen: faturaBekleyen, disarida: disarida };
}

/**
 * Bir dış servis kaydına yalnızca fatura dosyasını (PDF veya fotoğraf) ekler; fatura bilgisi sonra girilebilir.
 * Dosya Drive'da Faturalar/YYYY/MM altına kaydedilir, bağlantısı DisServis.FaturaDosyasi sütununa yazılır.
 */
function faturaDosyasiEkle(veri, kullanici) {
  var ds = disServisBul_(veri.kayitId);
  var ie = isEmriBul_(ds.IsEmriNo);
  kapaliIsEmriKontrol_(ie); // K08
  if (!veri.dosya) throw ktHata_('DOGRULAMA', 'Dosya seçin.', 'dosya');
  var hazir = dosyaHazirla_(veri.dosya, 'dosya'); // K17
  var kayitId = String(ds.KayitID);
  var ad = [ds.IsEmriNo, ds.AracID, ds.FirmaID, bosMu_(ds.FaturaNo) ? kayitId : ds.FaturaNo].join('_');
  var d = {
    FaturaDosyasi: dosyaKaydet_('FaturaKlasorID', ad, hazir),
    Yukleyen: kullanici.kullaniciAdi,
    YuklemeZamani: new Date()
  };
  var eski = guncelle_('DisServis', ds._satir, d);
  log_(kullanici, 'faturaDosyasiEkle', 'DisServis', kayitId, eski, d);
  return { kayitId: kayitId, faturaDosyasi: d.FaturaDosyasi };
}

/* ================================================================== */
/* İş emri kapatma                                                    */
/* ================================================================== */

function isEmriKapat(veri, kullanici) {
  var ie = isEmriBul_(veri.isEmriNo);
  kapaliIsEmriKontrol_(ie); // K08
  if (String(ie.Durum) !== 'Tamamlandi') {
    throw ktHata_('KURAL', 'İş emri kapatılmadan önce \'Tamamlandı\' olarak işaretlenmeli.'); // K13
  }
  var no = String(ie.IsEmriNo);

  // K14
  oku_('DisServis', ['KayitID', 'IsEmriNo', 'DonusTarihi', 'FaturaNo', 'KdvHaricTutar']).forEach(function (r) {
    if (String(r.IsEmriNo).trim() !== no) return;
    if (bosMu_(r.DonusTarihi) || bosMu_(r.FaturaNo) || bosMu_(r.KdvHaricTutar)) {
      throw ktHata_('KURAL', 'Faturası girilmemiş dış servis kaydı var: ' + r.KayitID + '.');
    }
  });

  var arac = aracBul_(ie.AracID);
  var s = sayacKontrol_(arac, veri, true); // K15, K06, K07

  sayacYaz_(arac, s, 'IsEmriKapanis', kullanici);
  var m = isEmriToplamlari_(no);
  var d = {
    Durum: 'Kapatildi',
    KapanisTarihi: new Date(),
    KapanisKm: s.km === null ? '' : s.km,
    KapanisSaat: s.saat === null ? '' : s.saat,
    ParcaToplam: m.parca,
    IscilikToplam: m.iscilik,
    DisServisToplam: m.disServis,
    GenelToplam: m.toplam,
    KapatanKullanici: kullanici.kullaniciAdi
  };
  var eski = guncelle_('IsEmirleri', ie._satir, d);
  aracDurumunuHesapla_(String(arac.AracID), no);
  acikIsEmriFark_(-1);
  log_(kullanici, 'isEmriKapat', 'IsEmirleri', no, eski, d);
  return { maliyet: m };
}

/* ------------------------------------------------------------------ */
/* Arşiv (proje sahibinin isteğiyle eklendi)                           */
/* ------------------------------------------------------------------ */

// Tarihe göre süzülen sekmeler ve tarih sütunları. Diğer sekmeler (tanımlar) her zaman tam iner.
var ARSIV_TARIH_SUTUNU = {
  SayacOkumalari: 'Tarih', ArizaBildirimleri: 'Tarih', IsEmirleri: 'AcilisTarihi', Iscilik: 'Tarih',
  ParcaHareketleri: 'Tarih', DisServis: 'GonderimTarihi', Yakit: 'Tarih', Log: 'Zaman'
};
// Arşive asla yazılmayan sütunlar.
var ARSIV_GIZLI_SUTUN = { Kullanicilar: ['PIN'] };

/**
 * arsivVerisi: seçilen tarih aralığının kayıtlarını ve Drive dosyalarının listesini döner. YALNIZCA OKUR.
 * veri: { baslangic: 'YYYY-MM-DD', bitis: 'YYYY-MM-DD' } (iki gün de dahil). Rol: Ofis / Yönetici.
 * Dönemde açılan iş emirlerinin işçilik, parça, dış servis ve arıza kayıtları, tarihleri dönem dışında
 * olsa bile dahil edilir (iş emri eksiksiz insin diye). Dosyaların kendisi dosyaGetir ile tek tek alınır.
 */
function arsivVerisi(veri, kullanici) {
  var bas = tarihAyristir_(veri.baslangic, 'baslangic', 'Başlangıç tarihi');
  var bit = tarihAyristir_(veri.bitis, 'bitis', 'Bitiş tarihi');
  if (bit.getTime() < bas.getTime()) throw ktHata_('DOGRULAMA', 'Bitiş tarihi başlangıçtan önce olamaz.', 'bitis');
  var t0 = bas.getTime();
  var t1 = bit.getTime() + 86400000; // bitiş günü dahil
  var aralikta = function (d) {
    if (!(d instanceof Date)) return false;
    var t = d.getTime();
    return t >= t0 && t < t1;
  };

  var ieler = {};
  oku_('IsEmirleri', ['IsEmriNo', 'AcilisTarihi']).forEach(function (r) {
    if (aralikta(r.AcilisTarihi)) ieler[String(r.IsEmriNo).trim()] = true;
  });
  var dahilMi = function (ad, r) {
    var ts = ARSIV_TARIH_SUTUNU[ad];
    if (!ts) return true;
    if (aralikta(r[ts])) return true;
    return ad !== 'IsEmirleri' && r.IsEmriNo !== undefined && !!ieler[String(r.IsEmriNo).trim()];
  };

  var tablolar = [];
  Object.keys(GEREKLI_SEMA).forEach(function (ad) {
    if (!ss_().getSheetByName(ad)) return;
    var gizli = ARSIV_GIZLI_SUTUN[ad] || [];
    var sutunlar = tumSutunlar_(ad).filter(function (s) { return gizli.indexOf(s) < 0; });
    var satirlar = [];
    oku_(ad, sutunlar).forEach(function (r) {
      if (dahilMi(ad, r)) satirlar.push(sutunlar.map(function (s) { return arsivHucre_(r[s]); }));
    });
    tablolar.push({ ad: ad, sutunlar: sutunlar, satirlar: satirlar });
  });

  var plakalar = {};
  aracListesi_().forEach(function (a) { plakalar[a.aracId] = a.plaka; });
  var dosyalar = [];
  oku_('ArizaBildirimleri', ['BildirimID', 'Tarih', 'AracID', 'Fotograflar', 'IsEmriNo']).forEach(function (r) {
    if (!dahilMi('ArizaBildirimleri', r)) return;
    String(r.Fotograflar).split(';').forEach(function (b) {
      b = b.trim();
      if (!b) return;
      dosyalar.push({
        tur: 'foto', baglanti: b, kayitId: String(r.BildirimID), isEmriNo: String(r.IsEmriNo).trim(),
        aracId: String(r.AracID).trim(), plaka: plakalar[String(r.AracID).trim()] || '', tarih: tarihMetni_(r.Tarih)
      });
    });
  });
  oku_('DisServis', ['KayitID', 'IsEmriNo', 'AracID', 'GonderimTarihi', 'FaturaNo', 'FaturaDosyasi']).forEach(function (r) {
    var b = String(r.FaturaDosyasi).trim();
    if (!b || !dahilMi('DisServis', r)) return;
    dosyalar.push({
      tur: 'fatura', baglanti: b, kayitId: String(r.KayitID), isEmriNo: String(r.IsEmriNo).trim(),
      aracId: String(r.AracID).trim(), plaka: plakalar[String(r.AracID).trim()] || '',
      tarih: tarihMetni_(r.GonderimTarihi), faturaNo: String(r.FaturaNo)
    });
  });

  return {
    baslangic: tarihMetni_(bas), bitis: tarihMetni_(bit),
    hazirlanma: tarihSaatMetni_(new Date()), hazirlayan: kullanici.adSoyad,
    tablolar: tablolar, dosyalar: dosyalar
  };
}

/** Arşiv hücresi: tarih → "YYYY-MM-DD" (saat varsa "YYYY-MM-DD SS:DD"); sayı olduğu gibi; diğerleri metin. */
function arsivHucre_(v) {
  if (v instanceof Date) {
    var saat = Utilities.formatDate(v, TZ, 'HH:mm');
    return Utilities.formatDate(v, TZ, 'yyyy-MM-dd') + (saat !== '00:00' ? ' ' + saat : '');
  }
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  return v === null || v === undefined ? '' : String(v);
}

/* ------------------------------------------------------------------ */
/* Aylık araç maliyet raporu (proje sahibinin isteğiyle eklendi)       */
/* ------------------------------------------------------------------ */

/**
 * aylikMaliyet: seçilen ayda her araca yapılan harcamaları tek tabloda döner. YALNIZCA OKUR. Rol: Ofis / Yönetici.
 * veri: { ay: 'YYYY-MM' }
 * Harcama, yapıldığı günün ayına yazılır:
 *   Parça      = Σ CIKIS − Σ IADE (ParcaHareketleri.Tarih), iş emrinin aracına
 *   İşçilik    = Σ Iscilik.Tutar (Iscilik.Tarih), iş emrinin aracına
 *   Dış servis = Σ DisServis.KdvHaricTutar (DisServis.FaturaTarihi); faturası olmayanlar ayrıca sayılır
 *   Yakıt      = Σ Yakit.Tutar ve Litre (Yakit.Tarih)
 *   Km / saat  = ay içindeki en yüksek okuma − aydan önceki son okuma (yoksa ay içindeki ilk okuma)
 * İptal edilmiş iş emirlerinin parça, işçilik ve dış servisi sayılmaz.
 */
function aylikMaliyet(veri, kullanici) {
  var m = /^(\d{4})-(\d{2})$/.exec(String(veri.ay || '').trim());
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw ktHata_('DOGRULAMA', 'Ay geçersiz.', 'ay');
  var bas = Utilities.parseDate(m[1] + '-' + m[2] + '-01', TZ, 'yyyy-MM-dd');
  var sonrakiY = Number(m[2]) === 12 ? Number(m[1]) + 1 : Number(m[1]);
  var sonrakiA = Number(m[2]) === 12 ? 1 : Number(m[2]) + 1;
  var bit = Utilities.parseDate(sonrakiY + '-' + (sonrakiA < 10 ? '0' : '') + sonrakiA + '-01', TZ, 'yyyy-MM-dd');
  var t0 = bas.getTime();
  var t1 = bit.getTime();
  var ayda = function (d) { return d instanceof Date && d.getTime() >= t0 && d.getTime() < t1; };
  var sayiMi = function (v) { return v !== '' && v !== null && v !== undefined && isFinite(Number(v)); };

  var araclar = {};
  var sira = [];
  oku_('Araclar', ['AracID', 'Plaka', 'Tur', 'Durum']).forEach(function (a) {
    var id = String(a.AracID).trim();
    if (!id) return;
    araclar[id] = {
      aracId: id, plaka: String(a.Plaka), tur: String(a.Tur), durum: String(a.Durum),
      isEmri: 0, parca: 0, iscilik: 0, disServis: 0, faturaBekleyen: 0, yakitLitre: 0, yakitTutar: 0,
      kmArtis: null, saatArtis: null
    };
    sira.push(id);
  });
  var arac = function (id) { return araclar[String(id || '').trim()] || null; };

  // İş emri → araç; iptal edilenler maliyete girmez
  var ieArac = {};
  var ieler = {}; // ayda harcaması olan veya ayda açılan iş emirleri (araç başına sayılır)
  oku_('IsEmirleri', ['IsEmriNo', 'AracID', 'Durum', 'AcilisTarihi']).forEach(function (r) {
    var no = String(r.IsEmriNo).trim();
    if (!no || String(r.Durum) === 'Iptal') return;
    ieArac[no] = String(r.AracID).trim();
    if (ayda(r.AcilisTarihi)) ieler[no] = true;
  });

  oku_('ParcaHareketleri', ['Tarih', 'Tur', 'Tutar', 'IsEmriNo']).forEach(function (r) {
    if (!ayda(r.Tarih) || (r.Tur !== 'CIKIS' && r.Tur !== 'IADE')) return;
    var no = String(r.IsEmriNo).trim();
    var a = arac(ieArac[no]);
    if (!a) return;
    a.parca += (r.Tur === 'CIKIS' ? 1 : -1) * (Number(r.Tutar) || 0);
    ieler[no] = true;
  });
  oku_('Iscilik', ['Tarih', 'IsEmriNo', 'Tutar']).forEach(function (r) {
    if (!ayda(r.Tarih)) return;
    var no = String(r.IsEmriNo).trim();
    var a = arac(ieArac[no]);
    if (!a) return;
    a.iscilik += Number(r.Tutar) || 0;
    ieler[no] = true;
  });
  oku_('DisServis', ['IsEmriNo', 'AracID', 'GonderimTarihi', 'FaturaTarihi', 'KdvHaricTutar']).forEach(function (r) {
    var no = String(r.IsEmriNo).trim();
    if (!ieArac[no]) return; // iptal edilmiş iş emri
    var a = arac(r.AracID) || arac(ieArac[no]);
    if (!a) return;
    if (ayda(r.FaturaTarihi) && sayiMi(r.KdvHaricTutar)) {
      a.disServis += Number(r.KdvHaricTutar);
      ieler[no] = true;
    } else if (!sayiMi(r.KdvHaricTutar) && r.GonderimTarihi instanceof Date && r.GonderimTarihi.getTime() < t1) {
      a.faturaBekleyen += 1; // ay sonuna kadar gönderilmiş, faturası henüz girilmemiş
    }
  });
  oku_('Yakit', ['Tarih', 'AracID', 'Litre', 'Tutar']).forEach(function (r) {
    if (!ayda(r.Tarih)) return;
    var a = arac(r.AracID);
    if (!a) return;
    a.yakitLitre += Number(r.Litre) || 0;
    a.yakitTutar += Number(r.Tutar) || 0;
  });

  // Km / saat artışı
  var okumalar = {};
  oku_('SayacOkumalari', ['Tarih', 'AracID', 'Km', 'Saat']).forEach(function (r) {
    if (!(r.Tarih instanceof Date) || r.Tarih.getTime() >= t1) return;
    var id = String(r.AracID).trim();
    (okumalar[id] = okumalar[id] || []).push(r);
  });
  Object.keys(okumalar).forEach(function (id) {
    var a = arac(id);
    if (!a) return;
    ['Km', 'Saat'].forEach(function (s) {
      var once = null;
      var ilk = null;
      var enCok = null;
      okumalar[id].forEach(function (r) {
        if (!sayiMi(r[s])) return;
        var v = Number(r[s]);
        if (r.Tarih.getTime() < t0) { if (once === null || v > once) once = v; return; }
        if (ilk === null || v < ilk) ilk = v;
        if (enCok === null || v > enCok) enCok = v;
      });
      if (enCok === null) return;
      var taban = once !== null ? once : ilk;
      var artis = Math.max(0, enCok - taban);
      if (s === 'Km') a.kmArtis = artis; else a.saatArtis = artis;
    });
  });

  Object.keys(ieler).forEach(function (no) { var a = arac(ieArac[no]); if (a) a.isEmri += 1; });

  var satirlar = sira.map(function (id) {
    var a = araclar[id];
    a.parca = round2_(a.parca);
    a.iscilik = round2_(a.iscilik);
    a.disServis = round2_(a.disServis);
    a.yakitTutar = round2_(a.yakitTutar);
    a.yakitLitre = round2_(a.yakitLitre);
    a.bakim = round2_(a.parca + a.iscilik + a.disServis);
    a.toplam = round2_(a.bakim + a.yakitTutar);
    return a;
  });
  var toplam = { isEmri: 0, parca: 0, iscilik: 0, disServis: 0, faturaBekleyen: 0, yakitLitre: 0, yakitTutar: 0, bakim: 0, toplam: 0 };
  satirlar.forEach(function (a) { Object.keys(toplam).forEach(function (k) { toplam[k] += a[k]; }); });
  Object.keys(toplam).forEach(function (k) { toplam[k] = round2_(toplam[k]); });

  return {
    ay: m[1] + '-' + m[2], hazirlanma: tarihSaatMetni_(new Date()), hazirlayan: kullanici.adSoyad,
    araclar: satirlar, toplam: toplam
  };
}
