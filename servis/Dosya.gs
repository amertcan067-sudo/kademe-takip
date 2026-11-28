/**
 * Dosya.gs – Drive'a dosya kaydetme (YYYY/MM alt klasörleri) ve dosyaGetir.
 * Dosyalar paylaşıma AÇILMAZ; uygulama içinde dosyaGetir ile açılır.
 */

var DOSYA_TURLERI = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };
var DOSYA_HATASI = 'Dosya türü veya boyutu uygun değil.';
var EN_BUYUK_DOSYA = 10 * 1024 * 1024;

/** Gelen dosyayı doğrular (K17) ve çözülmüş baytlarını hazırlar. d: {ad, mime, base64} */
function dosyaHazirla_(d, alan) {
  if (!d || typeof d !== 'object' || !DOSYA_TURLERI[d.mime] || typeof d.base64 !== 'string') {
    throw ktHata_('DOGRULAMA', DOSYA_HATASI, alan);
  }
  var bayt;
  try {
    bayt = Utilities.base64Decode(d.base64);
  } catch (e) {
    throw ktHata_('DOGRULAMA', DOSYA_HATASI, alan);
  }
  if (!bayt.length || bayt.length > EN_BUYUK_DOSYA) throw ktHata_('DOGRULAMA', DOSYA_HATASI, alan);
  return { bayt: bayt, mime: d.mime, uzanti: DOSYA_TURLERI[d.mime] };
}

/**
 * Hazırlanmış dosyayı Parametreler'deki klasörün altına YYYY/MM klasörüne kaydeder.
 * Döner: Sheets'e yazılacak bağlantı (https://drive.google.com/file/d/{id}/view)
 */
function dosyaKaydet_(klasorParametresi, ad, hazir) {
  var kokId = String(parametre_(klasorParametresi, '')).trim();
  if (!kokId) throw sunucuHatasi_(klasorParametresi + ' tanımlı değil. Önce kurulum fonksiyonunu çalıştırın.');
  var kok = DriveApp.getFolderById(kokId);
  var simdi = new Date();
  var yil = altKlasor_(kok, Utilities.formatDate(simdi, TZ, 'yyyy'));
  var ay = altKlasor_(yil, Utilities.formatDate(simdi, TZ, 'MM'));
  var blob = Utilities.newBlob(hazir.bayt, hazir.mime, temizDosyaAdi_(ad + '.' + hazir.uzanti));
  var dosya = ay.createFile(blob);
  return 'https://drive.google.com/file/d/' + dosya.getId() + '/view';
}

function altKlasor_(ust, ad) {
  var it = ust.getFoldersByName(ad);
  return it.hasNext() ? it.next() : ust.createFolder(ad);
}

/** Ad içindeki / \ : * ? " < > | karakterleri '-' yapılır. */
function temizDosyaAdi_(ad) {
  return String(ad).replace(/[\/\\:*?"<>|]/g, '-');
}

/**
 * dosyaGetir: Drive bağlantısından dosya kimliğini çıkarır, dosyanın Faturalar/Fotograflar
 * klasörü altında olduğunu doğrular, {mime, base64, ad} döner. Fatura dosyaları K rolüne verilmez.
 */
function dosyaGetir(veri, kullanici) {
  var baglanti = String(veri.baglanti || '');
  var m = /\/d\/([A-Za-z0-9_-]{10,})/.exec(baglanti) || /[?&]id=([A-Za-z0-9_-]{10,})/.exec(baglanti);
  if (!m) throw ktHata_('BULUNAMADI', 'Dosya bulunamadı.');

  var dosya;
  try {
    dosya = DriveApp.getFileById(m[1]);
    if (dosya.isTrashed()) dosya = null;
  } catch (e) {
    dosya = null;
  }
  if (!dosya) throw ktHata_('BULUNAMADI', 'Dosya bulunamadı.');

  var faturaKok = String(parametre_('FaturaKlasorID', '')).trim();
  var fotoKok = String(parametre_('FotografKlasorID', '')).trim();
  var kok = kokKlasoruBul_(dosya, [faturaKok, fotoKok].filter(function (x) { return x; }));
  if (!kok) throw ktHata_('YETKI_YOK', 'Bu işlem için yetkiniz yok.');
  if (kok === faturaKok && !ofisMi_(kullanici)) throw ktHata_('YETKI_YOK', 'Bu işlem için yetkiniz yok.');

  var blob = dosya.getBlob();
  return { mime: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()), ad: dosya.getName() };
}

/** Dosyanın üst klasörlerinde (en çok 4 kat) verilen kök klasörlerden biri var mı? Varsa kimliğini döner. */
function kokKlasoruBul_(dosya, kokler) {
  var siradakiler = [dosya];
  for (var kat = 0; kat < 4 && siradakiler.length; kat++) {
    var yeni = [];
    for (var i = 0; i < siradakiler.length; i++) {
      var it = siradakiler[i].getParents();
      while (it.hasNext()) {
        var p = it.next();
        var id = p.getId();
        if (kokler.indexOf(id) >= 0) return id;
        yeni.push(p);
      }
    }
    siradakiler = yeni;
  }
  return null;
}
