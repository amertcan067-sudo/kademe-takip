/**
 * KayitSil.gs – Servis raporundan kayıt silme (proje sahibinin isteğiyle eklendi). Ofis ve Yönetici.
 *
 *  kayitSil  : İş emrine bağlı TEK bir satırı siler: işçilik, parça çıkışı/iadesi veya dış servis kaydı.
 *  isEmriSil : İş emrini ona bağlı bütün işçilik, parça, dış servis ve arıza bildirimi satırlarıyla siler.
 *
 * Satırlar sayfadan KALDIRILMAZ, yalnızca içerikleri temizlenir: R_ rapor sekmeleri satırlara bağlıdır,
 * satır kaldırılırsa #REF! hatası çıkar (KURULUM.md 1. bölüm). Boş satırları uygulama zaten atlar.
 * Silinen her kaydın tam hâli Log sekmesine "EskiDeger" olarak yazılır; gerekirse oradan geri girilebilir.
 * Stok, parça hareketlerinden hesaplandığı için silinen parça çıkışı kendiliğinden stoğa geri döner.
 * Drive'daki fotoğraf ve fatura dosyalarına dokunulmaz.
 */

var SILINEBILIR = {
  iscilik: { sekme: 'Iscilik', sutun: 'KayitID', ad: 'İşçilik kaydı' },
  parca: { sekme: 'ParcaHareketleri', sutun: 'HareketID', ad: 'Parça kaydı' },
  disServis: { sekme: 'DisServis', sutun: 'KayitID', ad: 'Dış servis kaydı' }
};

/** Satırın içeriğini temizler (satır yerinde kalır). */
function satirTemizle_(ad, satirNo) {
  var b = basliklar_(ad);
  b.sh.getRange(satirNo, 1, 1, b.sutunSayisi).clearContent();
  delete _kt.tablo[ad];
  _kt.yazildi = true;
}

/** Silme sonrası: verilen parçaların güncel stoğunu cevaba ekler (uygulama listesini yerelde günceller). */
function stokDegiseniBildir_(kodlar) {
  if (!kodlar.length) return;
  var stok = stokHesapla_(false);
  kodlar.forEach(function (kod) {
    var s = stok[kod] || { stok: 0, ortMaliyet: 0 };
    degisen_('parcalar', 'parcaKodu', { parcaKodu: kod, stok: s.stok, ortMaliyet: round2_(s.ortMaliyet) });
  });
}

/** Kapalı iş emrinde saklanan toplamları güncel kayıtlarla yeniden yazar. */
function kapaliToplamlariYenile_(ie) {
  if (String(ie.Durum) !== 'Kapatildi') return null;
  var m = isEmriToplamlari_(String(ie.IsEmriNo));
  guncelle_('IsEmirleri', ie._satir, {
    ParcaToplam: m.parca, IscilikToplam: m.iscilik, DisServisToplam: m.disServis, GenelToplam: m.toplam
  });
  return m;
}

/**
 * Dış servis kaydı silinince: araç hâlâ dışarıda görünüyorsa iş emri ve araç durumu düzeltilir
 * (disServisDonus ile aynı kural).
 */
function disServisDurumunuDuzelt_(ie, aracId) {
  var isEmriNo = String(ie.IsEmriNo);
  var tum = oku_('DisServis', ['KayitID', 'IsEmriNo', 'AracID', 'DonusTarihi']);
  var ieBekleyen = tum.some(function (r) { return String(r.IsEmriNo).trim() === isEmriNo && bosMu_(r.DonusTarihi); });
  if (!ieBekleyen && String(ie.Durum) === 'DisServiste') guncelle_('IsEmirleri', ie._satir, { Durum: 'Onarimda' });
  var aracDisarida = tum.some(function (r) { return String(r.AracID).trim() === aracId && bosMu_(r.DonusTarihi); });
  if (!aracDisarida) aracDurumunuHesapla_(aracId, '');
}

function kayitSil(veri, kullanici) {
  var tanim = SILINEBILIR[String(veri.tur || '')];
  if (!tanim) throw ktHata_('DOGRULAMA', 'Geçersiz kayıt türü.');
  var kayitId = String(veri.kayitId || '').trim().toUpperCase();
  var kayit = kayitId ? bul_(tanim.sekme, tanim.sutun, kayitId) : null;
  if (!kayit) throw ktHata_('BULUNAMADI', tanim.ad + ' bulunamadı. Sayfayı yenileyin.');
  if (tanim.sekme === 'ParcaHareketleri') {
    var tur = String(kayit.Tur).trim();
    if (tur !== 'CIKIS' && tur !== 'IADE') throw ktHata_('KURAL', 'Yalnızca iş emrine bağlı parça çıkışı ve iadesi buradan silinebilir.');
    if (tur === 'IADE') {
      // İade silinince stok azalır: o kadar stok kalmamışsa silinemez
      var s = stokHesapla_(false)[String(kayit.ParcaKodu).trim()] || { stok: 0 };
      if (s.stok + 1e-9 < Number(kayit.Miktar)) {
        throw ktHata_('KURAL', 'Bu iade silinemez: parça sonradan kullanılmış, stokta yalnızca ' + trSayi_(s.stok) + ' kaldı.');
      }
    }
  }

  var ie = isEmriBul_(kayit.IsEmriNo);

  satirTemizle_(tanim.sekme, kayit._satir);
  if (tanim.sekme === 'ParcaHareketleri') {
    stokOnbellekSil_();
    stokDegiseniBildir_([String(kayit.ParcaKodu).trim()]);
  }
  log_(kullanici, 'kayitSil', tanim.sekme, kayitId, kayit, null);

  ie = isEmriBul_(ie.IsEmriNo); // güncel satır
  if (tanim.sekme === 'DisServis') {
    disServisDurumunuDuzelt_(ie, String(kayit.AracID).trim());
    ie = isEmriBul_(ie.IsEmriNo);
  }
  kapaliToplamlariYenile_(ie);
  return { isEmriNo: String(ie.IsEmriNo), silinen: kayitId };
}

function isEmriSil(veri, kullanici) {
  var ie = isEmriBul_(veri.isEmriNo);
  var no = String(ie.IsEmriNo);
  var aracId = String(ie.AracID).trim();
  var sayilar = { iscilik: 0, parca: 0, disServis: 0, bildirim: 0 };

  // Önce silinecek her şey bulunur (satır numaraları değişmez; içerik temizlendiği için kaymaz)
  var iscilik = oku_('Iscilik', tumSutunlar_('Iscilik')).filter(function (r) { return String(r.IsEmriNo).trim() === no; });
  var parca = oku_('ParcaHareketleri', tumSutunlar_('ParcaHareketleri')).filter(function (r) {
    return String(r.IsEmriNo).trim() === no && (r.Tur === 'CIKIS' || r.Tur === 'IADE');
  });
  var dis = oku_('DisServis', tumSutunlar_('DisServis')).filter(function (r) { return String(r.IsEmriNo).trim() === no; });
  var bildirim = oku_('ArizaBildirimleri', tumSutunlar_('ArizaBildirimleri')).filter(function (r) { return String(r.IsEmriNo).trim() === no; });

  // İade silinince stok azalır: yetmiyorsa hiçbir şey silinmeden durulur
  var iadeler = {};
  parca.forEach(function (r) {
    var k = String(r.ParcaKodu).trim();
    if (r.Tur === 'IADE') iadeler[k] = (iadeler[k] || 0) + Number(r.Miktar);
    else iadeler[k] = (iadeler[k] || 0) - Number(r.Miktar);
  });
  var stok = stokHesapla_(false);
  Object.keys(iadeler).forEach(function (k) {
    var s = (stok[k] || { stok: 0 }).stok;
    if (iadeler[k] > 0 && s + 1e-9 < iadeler[k]) {
      throw ktHata_('KURAL', 'İş emri silinemez: ' + k + ' parçasının iadesi sonradan kullanılmış (stokta ' + trSayi_(s) + ').');
    }
  });

  iscilik.forEach(function (r) { satirTemizle_('Iscilik', r._satir); log_(kullanici, 'isEmriSil', 'Iscilik', String(r.KayitID), r, null); sayilar.iscilik++; });
  parca.forEach(function (r) { satirTemizle_('ParcaHareketleri', r._satir); log_(kullanici, 'isEmriSil', 'ParcaHareketleri', String(r.HareketID), r, null); sayilar.parca++; });
  dis.forEach(function (r) { satirTemizle_('DisServis', r._satir); log_(kullanici, 'isEmriSil', 'DisServis', String(r.KayitID), r, null); sayilar.disServis++; });
  bildirim.forEach(function (r) { satirTemizle_('ArizaBildirimleri', r._satir); log_(kullanici, 'isEmriSil', 'ArizaBildirimleri', String(r.BildirimID), r, null); sayilar.bildirim++; });
  satirTemizle_('IsEmirleri', ie._satir);
  log_(kullanici, 'isEmriSil', 'IsEmirleri', no, ie, null);
  if (parca.length) {
    stokOnbellekSil_();
    stokDegiseniBildir_(Object.keys(iadeler));
  }
  if (!kapaliMi_(ie)) acikIsEmriFark_(-1);

  // Araç: bu iş emri yüzünden "Kademede / Dış serviste" kaldıysa düzelt
  aracDurumunuHesapla_(aracId, no);
  return { isEmriNo: no, silinen: sayilar };
}
