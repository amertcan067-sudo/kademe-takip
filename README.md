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

Şartnamedeki "dış kütüphane yok" kuralı, proje sahibinin kararıyla tasarım ve animasyon için esnetildi:

| Kütüphane | Sürüm | Lisans | Nerede | Ne için |
|---|---|---|---|---|
| [AutoAnimate](https://github.com/formkit/auto-animate) (FormKit) | 0.11.0 | MIT | `docs/vendor/auto-animate.js` | Liste satırı / bildirim ekleme-çıkarma animasyonları |
| [Lucide](https://github.com/lucide-icons/lucide) simgeleri | 1.83.0 | ISC | `docs/js/simgeler.js` (yalnızca kullanılan 27 simge) | Menü ve düğme simgeleri |
| [Inter](https://github.com/rsms/inter) (Fontsource @fontsource/inter) | 5.3.0 | OFL-1.1 (`docs/vendor/fonts/LICENSE-inter-OFL.txt`) | `docs/vendor/fonts/` (400/500/600/700, latin + latin-ext) | Yazı tipi |

Dosyalar npm paketlerinden indirildi (sha512 doğrulandı), CDN kullanılmaz; uygulamayla birlikte yayınlanır. Lisans metinleri `docs/vendor/` içinde.
Diğer bütün animasyonlar saf CSS'tir (`docs/css/app.css` → "ANİMASYONLAR"). "Hareketi azalt" ayarı açık cihazlarda hareketli animasyonlar kapanır.
