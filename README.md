# Kademe Takip

Hazır beton firmasının araç bakım-onarım bölümü (kademe) için araç, km/saat, yakıt, iş emri,
işçilik, yedek parça stoku, dış servis faturası ve maliyet takip uygulaması.

- **Uygulama (docs/):** Telefona ve bilgisayara kurulabilen web uygulaması (PWA). GitHub Pages'te yayınlanır.
- **Servis (servis/):** Google E-Tablolar'a bağlı Google Apps Script. Veriler E-Tablolar'da,
  fatura ve fotoğraflar Google Drive'da tutulur.
- **Giriş:** Kullanıcı adı (e-posta) ve PIN. Roller: KademeSorumlusu, Ofis, Yonetici.

Kurulum için **[KURULUM.md](KURULUM.md)**, kabul testleri için **[test/TESTLER.md](test/TESTLER.md)**.
Kullanıcılar için kullanım kılavuzu: **[docs/kilavuz.html](docs/kilavuz.html)** (uygulamada menü → *Yardım*; ekran görüntüleri `docs/kilavuz/`, örnek verilerle).

Belgeler: Teknik Şartname KT-TS-01 v1.0 (Aşama 1).

## Üçüncü taraf kod

Şartnamedeki "dış kütüphane yok" kuralı, proje sahibinin kararıyla tasarım ve animasyon için esnetildi:

| Kütüphane | Sürüm | Lisans | Nerede | Ne için |
|---|---|---|---|---|
| [AutoAnimate](https://github.com/formkit/auto-animate) (FormKit) | 0.11.0 | MIT | `docs/vendor/auto-animate.js` | Liste satırı / bildirim ekleme-çıkarma animasyonları |
| [Lucide](https://github.com/lucide-icons/lucide) simgeleri | 1.83.0 | ISC | `docs/js/simgeler.js` (yalnızca kullanılan 27 simge) | Menü ve düğme simgeleri |
| [Inter](https://github.com/rsms/inter) (Fontsource @fontsource/inter) | 5.3.0 | OFL-1.1 (`docs/vendor/fonts/LICENSE-inter-OFL.txt`) | `docs/vendor/fonts/` (400/500/600/700, latin + latin-ext) | Yazı tipi |
| [tsParticles confetti](https://github.com/tsparticles/tsparticles) | 4.6.0 | MIT (`docs/vendor/LICENSE-tsparticles.txt`) | `docs/vendor/tsparticles.confetti.bundle.min.js` | İş emri kapanınca kısa konfeti (yalnızca o an yüklenir) |
| [Uiverse.io](https://github.com/uiverse-io/galaxy) öğeleri | — | MIT (`docs/vendor/LICENSE-uiverse.txt`) | `docs/css/app.css` içinde, kaynak yorumuyla | Basınca çöken düğme (KSAplay "proud-bullfrog-29"), kaydediliyor halkası (AqFox "tiny-jellyfish-70"), açılış göstergesi (AqFox "silent-quail-21"); renk ve ölçüler uyarlandı |

Dosyalar npm paketlerinden indirildi (sha512 doğrulandı), CDN kullanılmaz; uygulamayla birlikte yayınlanır. Lisans metinleri `docs/vendor/` içinde.
Diğer bütün animasyonlar saf CSS'tir (`docs/css/app.css` → "ANİMASYONLAR"). "Hareketi azalt" ayarı açık cihazlarda hareketli animasyonlar kapanır.
