/**
 * Kurulum.gs – kurulum(), gunlukBakim(), onOpen menüsü, bağlantı testi.
 * kurulum() tekrar tekrar çalıştırılabilir; hiçbir şey silmez.
 */

// Aşama 1'in okuyup yazdığı sekmeler ve gerekli sütunlar (Bölüm 4).
var GEREKLI_SEMA = {
  Araclar: ['AracID', 'Plaka', 'Tur', 'MarkaModel', 'ModelYili', 'SasiNo', 'SayacTuru', 'GuncelKm', 'GuncelSaat', 'SayacTarihi', 'Durum', 'AlisTarihi', 'AlisBedeli', 'Not'],
  SayacOkumalari: ['Tarih', 'AracID', 'Km', 'Saat', 'Kaynak', 'Kullanici'],
  ArizaBildirimleri: ['BildirimID', 'Tarih', 'AracID', 'Bildiren', 'Sikayet', 'Aciliyet', 'Fotograflar', 'Durum', 'IsEmriNo'],
  IsEmirleri: ['IsEmriNo', 'AcilisTarihi', 'AracID', 'Tur', 'Oncelik', 'Sikayet', 'Teshis', 'Durum', 'KapanisTarihi', 'KapanisKm', 'KapanisSaat', 'ParcaToplam', 'IscilikToplam', 'DisServisToplam', 'GenelToplam', 'AcanKullanici', 'KapatanKullanici'],
  Iscilik: ['KayitID', 'Tarih', 'IsEmriNo', 'Calisan', 'Saat', 'SaatUcreti', 'Tutar'],
  Parcalar: ['ParcaKodu', 'ParcaAdi', 'Kategori', 'Birim', 'UyumluAracTurleri', 'RafYeri', 'MinStok', 'Aktif'],
  ParcaHareketleri: ['HareketID', 'Tarih', 'Tur', 'ParcaKodu', 'Miktar', 'BirimMaliyet', 'Tutar', 'IsEmriNo', 'FirmaID', 'FaturaNo', 'Kullanici'],
  Firmalar: ['FirmaID', 'FirmaAdi', 'Tur', 'VergiNo', 'Telefon', 'Adres'],
  DisServis: ['KayitID', 'IsEmriNo', 'AracID', 'FirmaID', 'GonderimTarihi', 'DonusTarihi', 'YapilanIs', 'FaturaNo', 'FaturaTarihi', 'KdvHaricTutar', 'KdvOrani', 'KdvTutari', 'GenelToplam', 'OdemeDurumu', 'FaturaDosyasi', 'Yukleyen', 'YuklemeZamani'],
  Yakit: ['Tarih', 'AracID', 'Litre', 'Tutar', 'Km', 'Saat', 'Kaynak'],
  Kullanicilar: ['Eposta', 'AdSoyad', 'Rol', 'Aktif', 'PIN'],
  Parametreler: ['Anahtar', 'Deger', 'GecerlilikTarihi', 'Aciklama'],
  Log: ['Zaman', 'Kullanici', 'Islem', 'Tablo', 'KayitID', 'EskiDeger', 'YeniDeger'],
  Listeler: ['AracTuru', 'SayacTuru', 'IsEmriTur', 'Oncelik', 'Birim', 'FirmaTur', 'KdvOrani']
};

// Yoksa kurulumun eklediği parametreler (Bölüm 4.1).
var VARSAYILAN_PARAMETRELER = [
  ['IscilikSaatUcreti', 350, 'İç işçilik saat ücreti (TL). Ofis gerçek değeri girmeli.'],
  ['VarsayilanKdvOrani', 0.2, 'Fatura formunda ön seçili KDV oranı'],
  ['OturumGun', 30, 'Oturum (giriş) geçerlilik süresi, gün'],
  ['SayacUyariKm', 3000, 'Bu kadar km artışta onay istenir'],
  ['SayacUyariSaat', 200, 'Bu kadar saat artışında onay istenir']
];

var KLASORLER = [
  ['FaturaKlasorID', 'Faturalar'],
  ['FotografKlasorID', 'Fotograflar'],
  ['BelgeKlasorID', 'Belgeler'],
  ['YedekKlasorID', 'Yedekler']
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Kademe')
    .addItem('Kurulum', 'kurulum')
    .addItem('Bağlantı testi', 'baglantiTesti')
    .addItem('Web uygulaması adresini göster', 'webAdresiniGoster')
    .addToUi();
}

function kurulum() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('kurulum, E-Tablo içindeki Uzantılar → Apps Script editöründen çalıştırılmalı.');
  PropertiesService.getScriptProperties().setProperty('SS_ID', ss.getId());
  _kt.ss = ss;
  _kt.basliklar = {};
  _kt.tablo = {};
  var rapor = ['KURULUM RAPORU', ''];

  // 1) Saat dilimi
  if (ss.getSpreadsheetTimeZone() !== TZ) {
    rapor.push('• E-Tablo saat dilimi ' + ss.getSpreadsheetTimeZone() + ' idi, ' + TZ + ' yapıldı.');
    ss.setSpreadsheetTimeZone(TZ);
  }

  // 2) Sonradan eklenen sütunlar (servis raporu): yoksa sona eklenir
  Object.keys(EK_SUTUNLAR).forEach(function (sekme) {
    if (!ss.getSheetByName(sekme)) return;
    var eklenen = ekSutunlariHazirla_(sekme);
    if (eklenen.length) rapor.push('• ' + sekme + ' sekmesine sütun eklendi: ' + eklenen.join(', '));
  });

  // 3) Sekme ve sütun kontrolü (hiçbir şey silinmez)
  var eksikler = semaKontrol_(ss);
  if (eksikler.length) {
    rapor.push('• EKSİKLER (düzeltilmeden uygulama çalışmaz):');
    eksikler.forEach(function (e) { rapor.push('   – ' + e); });
  } else {
    rapor.push('• Sekmeler ve sütunlar tamam.');
  }

  var parametreSekmesiVar = !!ss.getSheetByName('Parametreler');
  kilitle_(function () {
    // 4) Drive klasörleri: dosyanın bulunduğu klasörde 'Kademe Takip Dosyaları/...'
    var dosya = DriveApp.getFileById(ss.getId());
    var ustler = dosya.getParents();
    var ust = ustler.hasNext() ? ustler.next() : DriveApp.getRootFolder();
    var ana = altKlasor_(ust, 'Kademe Takip Dosyaları');
    var klasorIdleri = {};
    KLASORLER.forEach(function (k) { klasorIdleri[k[0]] = altKlasor_(ana, k[1]).getId(); });
    rapor.push('• Drive klasörleri hazır: ' + ana.getName() + ' / Faturalar, Fotograflar, Belgeler, Yedekler');

    // 5) Parametreler: klasör kimlikleri ve eksik varsayılanlar
    if (parametreSekmesiVar) {
      var mevcut = {};
      oku_('Parametreler', ['Anahtar', 'Deger']).forEach(function (p) {
        var a = String(p.Anahtar).trim();
        if (a && !mevcut[a]) mevcut[a] = p;
      });
      KLASORLER.forEach(function (k) {
        var anahtar = k[0];
        if (mevcut[anahtar]) {
          if (String(mevcut[anahtar].Deger) !== klasorIdleri[anahtar]) {
            guncelle_('Parametreler', mevcut[anahtar]._satir, { Deger: klasorIdleri[anahtar] });
          }
        } else {
          ekle_('Parametreler', { Anahtar: anahtar, Deger: klasorIdleri[anahtar], GecerlilikTarihi: bugun_(), Aciklama: k[1] + ' klasörünün kimliği (kurulum yazar)' });
        }
      });
      VARSAYILAN_PARAMETRELER.forEach(function (p) {
        if (!mevcut[p[0]]) {
          ekle_('Parametreler', { Anahtar: p[0], Deger: p[1], GecerlilikTarihi: bugun_(), Aciklama: p[2] });
          rapor.push('• Parametre eklendi: ' + p[0] + ' = ' + p[1]);
        }
      });
    }
  });

  // 6) Gece bakımı tetikleyicisi (her gün 03:00; varsa ikinciyi kurmaz)
  var varMi = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'gunlukBakim'; });
  if (!varMi) {
    ScriptApp.newTrigger('gunlukBakim').timeBased().everyDays(1).atHour(3).inTimezone(TZ).create();
    rapor.push('• Gece yedeği tetikleyicisi kuruldu (her gün 03:00).');
  } else {
    rapor.push('• Gece yedeği tetikleyicisi zaten var.');
  }

  onbellekSil_(['parametreler', 'listeler', 'araclar', 'firmalar', 'parcalar', 'stok', 'kullanicilar']);
  baslangicOnbellekSil_();
  rapor.push('', eksikler.length ? 'Kurulum EKSİKLERLE bitti.' : 'Kurulum tamamlandı.');
  mesajGoster_(rapor.join('\n'));
}

function semaKontrol_(ss) {
  var eksikler = [];
  Object.keys(GEREKLI_SEMA).forEach(function (sekmeAdi) {
    var sh = ss.getSheetByName(sekmeAdi);
    if (!sh) { eksikler.push('Sekme yok: ' + sekmeAdi); return; }
    var son = Math.max(sh.getLastColumn(), 1);
    var basliklar = sh.getRange(1, 1, 1, son).getValues()[0].map(function (b) { return String(b).trim(); });
    GEREKLI_SEMA[sekmeAdi].forEach(function (sutun) {
      if (basliklar.indexOf(sutun) < 0) eksikler.push(sekmeAdi + ' sekmesinde sütun yok: ' + sutun);
    });
  });
  return eksikler;
}

/** Her gece: yedek kopya, 30 günden eski yedekleri çöpe taşıma, süresi dolmuş oturumları silme. */
function gunlukBakim() {
  var id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  if (!id) { console.error('gunlukBakim: SS_ID yok, önce kurulum çalıştırılmalı.'); return; }
  var yedekId = String(parametre_('YedekKlasorID', '')).trim();
  if (!yedekId) { console.error('gunlukBakim: YedekKlasorID yok.'); return; }
  var klasor = DriveApp.getFolderById(yedekId);
  var ad = 'Yedek_' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  DriveApp.getFileById(id).makeCopy(ad, klasor);

  var sinir = Date.now() - 30 * 24 * 60 * 60 * 1000;
  var cope = 0;
  var it = klasor.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf('Yedek_') === 0 && f.getDateCreated().getTime() < sinir) {
      f.setTrashed(true);
      cope++;
    }
  }
  var silinen = tokenTemizle_();
  console.log('gunlukBakim: yedek ' + ad + ' alındı; çöpe taşınan eski yedek: ' + cope + '; silinen oturum: ' + silinen);
}

function baglantiTesti() {
  var r = ['BAĞLANTI TESTİ', ''];
  var id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  if (!id) {
    r.push('• SS_ID yok: önce Kademe → Kurulum çalıştırın.');
  } else {
    try {
      _kt.ss = SpreadsheetApp.openById(id);
      r.push('• E-Tablo açılabiliyor: ' + _kt.ss.getName());
      var eksik = semaKontrol_(_kt.ss);
      r.push(eksik.length ? '• Eksikler: ' + eksik.join('; ') : '• Sekmeler ve sütunlar tamam.');
      KLASORLER.forEach(function (k) {
        var kid = String(parametre_(k[0], '')).trim();
        var durum = 'YOK';
        if (kid) { try { DriveApp.getFolderById(kid); durum = 'tamam'; } catch (e) { durum = 'bulunamadı'; } }
        r.push('• ' + k[0] + ': ' + durum);
      });
      var aktif = Object.keys(kullanicilar_()).filter(function (k) { return kullanicilar_()[k].aktif === 'Evet'; }).length;
      r.push('• Aktif kullanıcı sayısı: ' + aktif);
    } catch (e) {
      r.push('• HATA: ' + e);
    }
  }
  var tetik = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'gunlukBakim'; });
  r.push('• Gece yedeği tetikleyicisi: ' + (tetik ? 'var' : 'YOK'));
  r.push('• Servis sürümü: ' + SURUM_SERVIS);
  mesajGoster_(r.join('\n'));
}

function webAdresiniGoster() {
  var url = ScriptApp.getService().getUrl();
  mesajGoster_(url
    ? 'Web uygulaması adresi:\n\n' + url + '\n\nBu adres /exec ile bitmeli. docs/config.js içindeki SERVIS_URL ile aynı olmalı.'
    : 'Web uygulaması henüz dağıtılmamış. KURULUM.md 4. adımı izleyin.');
}

function mesajGoster_(metin) {
  console.log(metin);
  try {
    SpreadsheetApp.getUi().alert(metin);
  } catch (e) {
    // Editörden çalıştırıldığında pencere açılamaz; metin "Yürütme günlüğü"nde görünür.
  }
}
