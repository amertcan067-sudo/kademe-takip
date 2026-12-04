'use strict';
/** hiz-ortam.js – hız testleri için dolu bir sahte e-tablo ve giriş yapmış kullanıcı. */
const { ortamKur } = require('./gas-sahte');

const B = {
  Kullanicilar: ['Eposta', 'AdSoyad', 'Rol', 'Aktif', 'PIN'],
  Araclar: ['AracID', 'Plaka', 'Tur', 'MarkaModel', 'ModelYili', 'SasiNo', 'SayacTuru', 'GuncelKm', 'GuncelSaat', 'SayacTarihi', 'Durum', 'AlisTarihi', 'AlisBedeli', 'Not'],
  Firmalar: ['FirmaID', 'FirmaAdi', 'Tur', 'VergiNo', 'Telefon', 'Adres'],
  Parcalar: ['ParcaKodu', 'ParcaAdi', 'Kategori', 'Birim', 'UyumluAracTurleri', 'RafYeri', 'MinStok', 'Aktif'],
  ParcaHareketleri: ['HareketID', 'Tarih', 'Tur', 'ParcaKodu', 'Miktar', 'BirimMaliyet', 'Tutar', 'IsEmriNo', 'FirmaID', 'FaturaNo', 'Kullanici', 'FaturaTarihi'],
  IsEmirleri: ['IsEmriNo', 'AcilisTarihi', 'AracID', 'Tur', 'Oncelik', 'Sikayet', 'Teshis', 'Durum', 'AcanKullanici', 'KapanisTarihi', 'KapanisKm', 'KapanisSaat', 'ParcaToplam', 'IscilikToplam', 'DisServisToplam', 'GenelToplam', 'KapatanKullanici', 'SoforAdi', 'YapilanIslem'],
  Iscilik: ['KayitID', 'Tarih', 'IsEmriNo', 'Calisan', 'Saat', 'SaatUcreti', 'Tutar'],
  DisServis: ['KayitID', 'IsEmriNo', 'AracID', 'FirmaID', 'GonderimTarihi', 'DonusTarihi', 'YapilanIs', 'FaturaNo', 'FaturaTarihi', 'KdvHaricTutar', 'KdvOrani', 'KdvTutari', 'GenelToplam', 'OdemeDurumu', 'FaturaDosyasi', 'Yukleyen', 'YuklemeZamani'],
  ArizaBildirimleri: ['BildirimID', 'Tarih', 'AracID', 'Bildiren', 'Sikayet', 'Aciliyet', 'Fotograflar', 'Durum', 'IsEmriNo'],
  SayacOkumalari: ['Tarih', 'AracID', 'Km', 'Saat', 'Kaynak', 'Kullanici'],
  Yakit: ['Tarih', 'AracID', 'Litre', 'Tutar', 'Km', 'Saat', 'Kaynak'],
  Parametreler: ['Anahtar', 'Deger', 'GecerlilikTarihi'],
  Log: ['Zaman', 'Kullanici', 'Islem', 'Tablo', 'KayitID', 'EskiDeger', 'YeniDeger']
};

/** parcaSayisi: Parcalar sekmesindeki kart sayısı (büyük cevap denemek için artırılır). */
function doluOrtam(parcaSayisi) {
  const n = parcaSayisi || 40;
  const t = new Date('2026-11-01T09:00:00+03:00');
  const araclar = [B.Araclar];
  for (let i = 1; i <= 30; i++) {
    const id = 'TM-' + String(i).padStart(2, '0');
    araclar.push([id, '67 AC ' + (200 + i), 'Transmikser', 'Ford Cargo', 2020, '', 'KM', 100000 + i, '', t, 'Aktif', '', '', '']);
  }
  const parcalar = [B.Parcalar];
  const hareketler = [B.ParcaHareketleri];
  for (let i = 1; i <= n; i++) {
    const kod = 'P-' + String(i).padStart(4, '0');
    parcalar.push([kod, 'Yağ filtresi çeşit ' + i + ' (şanzıman – öğütücü)', 'Filtre', 'Adet', '', '', 2, 'Evet']);
    hareketler.push(['H-' + String(i).padStart(6, '0'), t, 'ALIS', kod, 10, 400, 4000, '', 'F-001', 'FT' + i, 'ofis@x', '']);
  }
  const ieler = [B.IsEmirleri];
  for (let i = 1; i <= 20; i++) {
    const kapali = i > 3;
    ieler.push(['IE-2026-' + String(i).padStart(4, '0'), t, 'TM-' + String(i).padStart(2, '0'), 'Ariza', 'Normal', 'Ses var', '',
      kapali ? 'Kapatildi' : (i === 1 ? 'Tamamlandi' : 'Onarimda'), 'kademe@x', kapali ? t : '', '', '', 0, 0, 0, 0, '', '', i === 1 ? 'Balata değişti' : '']);
  }
  const ctx = ortamKur({
    Kullanicilar: [B.Kullanicilar,
      ['kademe@x', 'Kadir Usta', 'KademeSorumlusu', 'Evet', '1111'],
      ['ofis@x', 'Oya Ofis', 'Ofis', 'Evet', '2222']],
    Araclar: araclar,
    Firmalar: [B.Firmalar, ['F-001', 'Örnek Oto Sanayi', 'Servis/Sanayi', '', '', '']],
    Parcalar: parcalar,
    ParcaHareketleri: hareketler,
    IsEmirleri: ieler,
    Iscilik: [B.Iscilik],
    DisServis: [B.DisServis],
    ArizaBildirimleri: [B.ArizaBildirimleri],
    SayacOkumalari: [B.SayacOkumalari],
    Yakit: [B.Yakit],
    Listeler: [['AracTuru', 'IsEmriTur', 'Birim', 'FirmaTur'], ['Transmikser', 'Ariza', 'Adet', 'Servis/Sanayi'], ['Pompa', 'Bakim', 'Set', 'Parcaci']],
    Parametreler: [B.Parametreler, ['IscilikSaatUcreti', 350, ''], ['VarsayilanKdvOrani', 0.2, ''], ['OturumGun', 30, '']],
    Log: [B.Log]
  });
  const gir = (ad, pin) => {
    const c = ctx.istek('giris', { kullaniciAdi: ad, pin });
    if (!c.ok) throw new Error('giriş olmadı: ' + JSON.stringify(c));
    return c.veri.token;
  };
  return { ctx, ofis: gir('ofis@x', '2222'), kademe: gir('kademe@x', '1111') };
}

let sira = 0;
/** Yazma işlemleri için geçerli, her seferinde farklı istek kimliği. */
function kimlik() { return 'test-istek-' + String(++sira).padStart(6, '0'); }

module.exports = { doluOrtam, kimlik };
