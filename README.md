# Kademe Takip

Hazır beton firmasının araç bakım-onarım bölümü (kademe) için araç, km/saat, yakıt, iş emri,
işçilik, yedek parça stoku, dış servis faturası ve maliyet takip uygulaması.

- **Uygulama (docs/):** Telefona ve bilgisayara kurulabilen web uygulaması (PWA). GitHub Pages'te yayınlanır.
- **Servis (servis/):** Google E-Tablolar'a bağlı Google Apps Script. Veriler E-Tablolar'da,
  fatura ve fotoğraflar Google Drive'da tutulur.
- **Giriş:** Kullanıcı adı (e-posta) ve PIN. Roller: KademeSorumlusu, Ofis, Yonetici.

Kurulum için **[KURULUM.md](KURULUM.md)**, kabul testleri için **[test/TESTLER.md](test/TESTLER.md)**.

Belgeler: Teknik Şartname KT-TS-01 v1.0 (Aşama 1).

## Üçüncü taraf kod

Şartnamedeki "dış kütüphane yok" kuralı, animasyonlar için proje sahibinin kararıyla tek bir istisnayla esnetildi:

| Kütüphane | Sürüm | Lisans | Nerede | Ne için |
|---|---|---|---|---|
| [AutoAnimate](https://github.com/formkit/auto-animate) (FormKit) | 0.11.0 | MIT | `docs/vendor/auto-animate.js` | Liste satırı / bildirim ekleme-çıkarma animasyonları |

Dosya npm paketinden indirildi (sha512 doğrulandı), CDN kullanılmaz; uygulamayla birlikte yayınlanır.
Diğer bütün animasyonlar saf CSS'tir (`docs/css/app.css` → "ANİMASYONLAR"). "Hareketi azalt" ayarı açık cihazlarda hareketli animasyonlar kapanır.
