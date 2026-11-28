/**
 * Maliyet.gs – Stok ve ağırlıklı ortalama maliyet (Bölüm 10.1), iş emri toplamları (Bölüm 10.3).
 * Aşama 2 için IADE, SAYIM ve FIRE hareketlerini şimdiden destekler.
 */

/**
 * Tüm parçaların stok durumunu ParcaHareketleri'nden TEK GEÇİŞTE hesaplar.
 * Hareketler sayfadaki sırayla (ekleme sırası = zaman sırası) işlenir; hesap tam hassasiyetle yapılır.
 * onbellekKullan: true ise 300 sn önbellek kullanılır (parça çıkışında false verilir).
 * Döner: { ParcaKodu: { stok, ortMaliyet, stokDegeri } }
 */
function stokHesapla_(onbellekKullan) {
  if (onbellekKullan) {
    var c = onbellekAl_('stok');
    if (c) return c;
  }
  var durum = stokDurumuHesapla_(oku_('ParcaHareketleri', ['Tur', 'ParcaKodu', 'Miktar', 'BirimMaliyet']));
  var sonuc = {};
  Object.keys(durum).forEach(function (kod) {
    var s = durum[kod];
    sonuc[kod] = {
      stok: Math.round(s.miktar * 10000) / 10000,
      ortMaliyet: s.ort,
      stokDegeri: round2_(s.miktar * s.ort)
    };
  });
  onbellekKoy_('stok', sonuc, 300);
  return sonuc;
}

/** Saf hesap (test edilebilir): hareket satırları → { kod: {miktar, deger, ort} } */
function stokDurumuHesapla_(hareketler) {
  var d = {};
  hareketler.forEach(function (h) {
    var kod = String(h.ParcaKodu).trim();
    if (!kod) return;
    var tur = String(h.Tur).trim();
    var m = Number(h.Miktar) || 0;
    var bm = Number(h.BirimMaliyet) || 0;
    var s = d[kod] || (d[kod] = { miktar: 0, deger: 0, ort: 0 });
    if (tur === 'ALIS' || tur === 'IADE') {
      s.miktar += m; s.deger += m * bm;
    } else if (tur === 'CIKIS' || tur === 'FIRE') {
      s.miktar -= m; s.deger -= m * s.ort;
    } else if (tur === 'SAYIM') {
      s.miktar += m; s.deger += m * s.ort; // m eksi olabilir
    } else {
      return;
    }
    s.ort = s.miktar > 0 ? s.deger / s.miktar : s.ort; // stok sıfırlanınca son ortalama korunur
    if (s.miktar <= 0) s.deger = 0;
  });
  return d;
}

/** Stok önbelleğini siler (ParcaHareketleri'ne her yazmada). */
function stokOnbellekSil_() {
  onbellekSil_(['stok']);
}

/**
 * İş emri toplamları (Bölüm 10.3). Hepsi round2.
 * ParcaToplam     = Σ Tutar (CIKIS) − Σ Tutar (IADE)
 * IscilikToplam   = Σ Tutar (Iscilik)
 * DisServisToplam = Σ KdvHaricTutar (DisServis)
 */
function isEmriToplamlari_(isEmriNo) {
  var parca = 0;
  oku_('ParcaHareketleri', ['Tur', 'Tutar', 'IsEmriNo']).forEach(function (h) {
    if (String(h.IsEmriNo).trim() !== isEmriNo) return;
    if (h.Tur === 'CIKIS') parca += Number(h.Tutar) || 0;
    else if (h.Tur === 'IADE') parca -= Number(h.Tutar) || 0;
  });
  var iscilik = 0;
  oku_('Iscilik', ['IsEmriNo', 'Tutar']).forEach(function (s) {
    if (String(s.IsEmriNo).trim() === isEmriNo) iscilik += Number(s.Tutar) || 0;
  });
  var disServis = 0;
  oku_('DisServis', ['IsEmriNo', 'KdvHaricTutar']).forEach(function (s) {
    if (String(s.IsEmriNo).trim() === isEmriNo) disServis += Number(s.KdvHaricTutar) || 0;
  });
  parca = round2_(parca);
  iscilik = round2_(iscilik);
  disServis = round2_(disServis);
  return { parca: parca, iscilik: iscilik, disServis: disServis, toplam: round2_(parca + iscilik + disServis) };
}
