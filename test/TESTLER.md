# Aşama 1 Kabul Testleri (Şartname Bölüm 16)

> ⚠️ Testleri **E-Tablonun TEST KOPYASI** ile yapın, gerçek veriyle değil.

## Başlangıç durumu

1. KURULUM.md 1–6. adımlar test kopyası ile yapılmış olmalı (örnek satırların içeriği temizlenmiş).
2. **Kullanicilar** sekmesinde 3 kullanıcı olmalı. Aşağıda **K** kademe sorumlusu, **O** ofis, **Y** yönetici anlamına gelir.
   Örnek: `kademe@ornekfirma.com` / KademeSorumlusu, `ofis@ornekfirma.com` / Ofis, `yonetici@ornekfirma.com` / Yonetici.
3. Parametreler'de `IscilikSaatUcreti = 350`.
4. **O** ile giriş yapın. Ana menü → **Tanımlar → Parça ekle**: Parça adı `Hidrolik pompa conta seti`,
   Birim `Set`, Minimum stok `2` → **P-0001** oluşur.
5. **Tanımlar → Firma ekle**: `Örnek Oto Sanayi`, Tür `Servis/Sanayi` → **F-001** oluşur.

Testler sırayla yapılır. T09–T22 **TM-02** aracı üzerindedir.

| # | Adım | Nasıl yapılır | Beklenen sonuç | ✓ |
|---|---|---|---|---|
| T01 | Android Chrome ve iPhone Safari'de uygulamayı yükle | KURULUM.md 7. adım | Ana ekranda **Kademe** simgesi; adres çubuğu olmadan açılır | ☐ |
| T02 | Yanlış PIN 5 kez | Giriş ekranında K'nin kullanıcı adıyla yanlış PIN'i 5 kez deneyin | İlk 4'te "Kullanıcı adı veya PIN hatalı."; 5.'de "15 dakika sonra tekrar deneyin". 15 dk içinde doğru PIN de reddedilir; 15 dk sonra doğru PIN ile giriş olur | ☐ |
| T03 | K ile giriş | K ile girin | Ana menüde Km/Saat Gir, Yakıt Gir, İş Emri Aç, Açık İşler, Araçlar var; **Parça Alışı, Stok, Bekleyen Faturalar, Tanımlar YOK** | ☐ |
| T04 | K ile telefondan araç ekle | **Araçlar → + Araç ekle**: Araç kodu `TM-02`, Plaka `67 AC 202`, Tür `Transmikser`, Sayaç türü `Km`, Güncel km `100000` → Aracı kaydet | Araclar'a satır; SayacOkumalari'na Kaynak=Elle satırı; GuncelKm=100000 | ☐ |
| T05 | Aynı plakayı `67ac202` yazarak tekrar ekle | Araç kodu `TM-09`, Plaka `67ac202` | "Bu araç kodu / plaka zaten kayıtlı: 67 AC 202." (K04) | ☐ |
| T06 | TM-02 için 99.000 km gir | **Km/Saat Gir** → TM-02 → `99.000` | "Girilen km (99.000) aracın son km'sinden (100.000) düşük olamaz." (K06) | ☐ |
| T07 | TM-02 için 104.500 km gir | Aynı ekranda `104.500` | Onay penceresi: "Son kayda göre 4.500 km artış var. Değer doğru mu?" → **Evet, doğru** → kaydedilir, GuncelKm=104500 | ☐ |
| T08 | Yakıt: TM-02, 180 L, 9.000 TL, 104.800 km | **Yakıt Gir** | Yakit'a satır (Kaynak=Uygulama) + SayacOkumalari'na Kaynak=Yakit satırı | ☐ |
| T09 | K ile TM-02 için fotoğraflı iş emri aç (2 foto) | **İş Emri Aç** → Şikâyet yazın → **Fotoğraf ekle** ile 2 fotoğraf çekin → İş emrini aç | IE-2026-0001; ArizaBildirimleri'ne satır; Drive **Fotograflar/2026/11**'de 2 dosya; araç **Kademede** | ☐ |
| T10 | Teşhis yaz | İş emri detayında Teşhis → **Teşhisi kaydet** | Durum **Teşhiste** | ☐ |
| T11 | İşçilik 4 saat | Detayda İşçilik → Saat `4` → İşçilik ekle | Iscilik: SaatUcreti 350, Tutar 1.400 (K ekranda tutarı görmez; Sheets'te kontrol edin) | ☐ |
| T12 | O ile P-0001 alış: 10×400; sonra 10×550 | O ile **Parça Alışı** iki kez (Firma F-001) | Sonuç kutusu: Yeni stok 20 Set · Yeni ortalama maliyet 475,00 TL | ☐ |
| T13 | O ile IE'ye 5 adet çıkış | IE-2026-0001 detayı → Parça çıkışı → P-0001, `5` | BirimMaliyet 475,00; Tutar 2.375,00; stok 15; **Stok** ekranında stok değeri 7.125,00 TL | ☐ |
| T14 | 25 adet çıkış dene | Aynı formda `25` | "Stok yetersiz. Mevcut stok: 15 Set." (K02) | ☐ |
| T15 | K ile parça çıkışı dene (API'yi doğrudan çağırarak da) | K'nin ekranında parça çıkışı formu yoktur. API denemesi: aşağıdaki **Ek A** | YETKI_YOK – "Bu işlem için yetkiniz yok." | ☐ |
| T16 | Dış servise gönder (F-001), sonra dönüş + fatura fotoğrafı | Detayda **+ Dış servise gönder** → F-001, yapılacak iş → gönder. Sonra kayıtta **Dönüş kaydet** → fatura fotoğrafı seç → Dönüşü kaydet | Araç **Dış serviste** → **Kademede**; iş emri **Onarımda**; dosya Drive **Faturalar/2026/11**'de | ☐ |
| T17 | O ile fatura: ABC123, 12.000 TL, %20 | Kayıtta **Fatura bilgisi gir** | KdvTutari 2.400; GenelToplam 14.400 | ☐ |
| T18 | Aynı firma + `abc 123` ile ikinci fatura | **Ek B**'ye bakın | "Bu firmaya ait abc 123 numaralı fatura zaten kayıtlı (D-0001)." (K10) | ☐ |
| T19 | Durum Onarımda iken kapatmayı dene | O ile IE-2026-0001 → İş emrini kapat (km `105.200`) | "İş emri kapatılmadan önce 'Tamamlandı' olarak işaretlenmeli." (K13) | ☐ |
| T20 | Tamamlandı yap, km girmeden kapat | **→ Tamamlandı**; km boş bırakıp **İş emrini kapat** | "Kapanış için aracın güncel km/saat değerini girin." (K15) | ☐ |
| T21 | km 105.200 ile kapat | Km `105.200` → İş emrini kapat → onay | ParcaToplam 2.375; IscilikToplam 1.400; DisServisToplam 12.000; GenelToplam 15.775; araç **Aktif**; **R_IsEmriMaliyet** sekmesi aynı toplamı gösterir | ☐ |
| T22 | Kapalı iş emrine işçilik ekle | Ekranda form yoktur; Ek A yöntemiyle `iscilikEkle` gönderin | "Bu iş emri kapalı. Değişiklik yapılamaz." (K08) | ☐ |
| T23 | Bağlantı yavaşken Kaydet'e iki kez bas / aynı istekId ile isteği tekrar gönder | Telefonda yavaş bağlantıdayken Kaydet'e art arda basın (düğme "Kaydediliyor…" olur ve kilitlenir). İsteğe bağlı: Ek A ile aynı istekId'yi iki kez gönderin | Tek kayıt oluşur | ☐ |
| T24 | Kullanicilar'da K'yi Aktif=Hayir yap | K'nin oturumu açıkken Sheets'te Aktif=Hayir yazın, 60 sn sonra K ile herhangi bir ekranı yenileyin | En geç 60 sn içinde "Oturum süresi doldu", giriş ekranına döner | ☐ |
| T25 | Aynı akışı bilgisayar tarayıcısında yap | Bilgisayarda Chrome/Edge ile | Aynı sonuçlar; geniş ekranda üstte menü çubuğu, listeler tablo görünümünde | ☐ |
| T26 | gunlukBakim'i elle çalıştır | Apps Script editöründe `Kurulum.gs` → fonksiyon **gunlukBakim** → Çalıştır | Yedekler'de bugünün `Yedek_YYYY-AA-GG` kopyası; süresi dolmuş oturumlar silinmiş | ☐ |
| T27 | Kodu güncelleyip "Yeni sürüm" ile yayınla, SURUM artır | KURULUM.md 8. adım (`config.js` ve `sw.js`'de 1.0.1 → 1.0.2) | Uygulamada "Yeni sürüm hazır – Yenile" şeridi; servis adresi değişmemiş | ☐ |

---

## Ek A – API'yi doğrudan çağırma (T15, T22, T23)

Bilgisayarda Chrome ile uygulamaya **K** ile giriş yapın. **F12 → Console** sekmesine şunu yapıştırıp Enter'a basın:

```js
KT_API.cagir('parcaCikis', { isEmriNo: 'IE-2026-0001', parcaKodu: 'P-0001', miktar: 1 })
  .then(console.log, console.log)
```

Beklenen çıktı: `{kod: 'YETKI_YOK', mesaj: 'Bu işlem için yetkiniz yok.' ...}`

T22 için: `KT_API.cagir('iscilikEkle', { isEmriNo: 'IE-2026-0001', saat: 1 }).then(console.log, console.log)`

T23 için (aynı istekId iki kez; Yakit sekmesinde yalnızca 1 yeni satır oluşmalı):

```js
const id = KT_API.yeniId();
await KT_API.cagir('yakitKaydet', { aracId: 'TM-01', litre: 10, tutar: 500 }, { istekId: id });
await KT_API.cagir('yakitKaydet', { aracId: 'TM-01', litre: 10, tutar: 500 }, { istekId: id });
```

## Ek B – T18 nasıl yapılmalı

K10 kuralı, aynı firmanın aynı fatura numarasının **başka bir** dış servis kaydına girilmesini engeller.
Bu yüzden T18 için ikinci bir dış servis kaydı gerekir. Bu kayıt **TM-02'nin iş emrinde açılmamalı**:
açılırsa T21'de iş emri faturası girilmemiş kayıt yüzünden kapanmaz (K14), toplam da 15.775 olmaz.

1. O ile **Araçlar → + Araç ekle**: `TM-01`, `67 AB 101`, Transmikser, Km, `245350`.
2. TM-01 için yeni bir iş emri açın (herhangi bir şikâyet).
3. Bu iş emrini **F-001**'e dış servise gönderin, **Dönüş kaydet** ile dönüşünü girin.
4. **Fatura bilgisi gir**: Fatura no `abc 123`, KDV hariç tutar `100`, %20 → **K10 mesajı** çıkmalı.
5. Bu ikinci iş emri açık kalabilir; T19–T22'yi etkilemez.

---

## Geliştirici notu (bilgisayarda yapılan doğrulama)

Kod teslim edilmeden önce servis kodu, Google servislerinin bellek içi taklidi üzerinde çalıştırıldı.
Excel dosyasındaki gerçek sekme ve sütun yapısı kullanıldı. T02–T24 ve T26'nın servis tarafı (87 kontrol)
geçti. Uygulama Chrome'da telefon (390 px) ve masaüstü (1280 px) boyutunda uçtan uca denendi.
Denenen akış: giriş, araç, km, yakıt, fotoğraflı iş emri, işçilik, parça alış/çıkış, dış servis, fatura
ve kapatma. JavaScript hatası çıkmadı. T27 (sürüm güncelleme şeridi) de denendi.
**Gerçek Google hesabında yapılacak bu testlerin yerini tutmaz.**

## Ek C – Proje sahibinin sonradan istediği özellik: Bekleyen Faturalar'dan PDF yükleme

| # | Adım | Beklenen sonuç | ✓ |
|---|---|---|---|
| T28 | O ile **Bekleyen Faturalar** → dönmüş bir kayıtta fatura PDF'ini seçip **Faturayı yükle** | "Fatura dosyası yüklendi"; kartta "📄 Fatura yüklendi"; Drive **Faturalar/YYYY/AA**'da PDF; E-Tablo **DisServis.FaturaDosyasi**'nda bağlantı | ☐ |
| T29 | Aynı kartta **Faturayı aç** | PDF yeni sekmede açılır | ☐ |
| T30 | **Fatura bilgisi gir** (no, tarih, tutar, KDV) → kaydet | Kayıt "Fatura bekleyen" listesinden çıkar | ☐ |
| T31 | K ile aynı işlemi API'den dene (`faturaDosyasiEkle`) | YETKI_YOK | ☐ |

## Ek D – Proje sahibinin sonradan istediği özellik: Arşivi bilgisayara indirme

Önce `APPS_SCRIPT_TEK_DOSYA.gs` (sürüm 1.0.3) Apps Script'e yapıştırılıp **Yeni sürüm** olarak dağıtılmış olmalı.

| # | Adım | Beklenen sonuç | ✓ |
|---|---|---|---|
| T32 | O ile giriş → Ana menü → **Arşiv indir** → "Bu yıl" → **Arşivi hazırla ve indir** | İlerleme çubuğu dolar; `Kademe-Takip-Arsiv_….zip` İndirilenler klasörüne iner | ☐ |
| T33 | ZIP'e sağ tık → **Tümünü ayıkla** | `Tablolar (Excel)`, `Araçlar/<araç>/<iş emri>/` klasörleri; Türkçe adlar doğru; CSV'ler Excel'de düzgün sütunlarla açılır | ☐ |
| T34 | Bir iş emri klasöründeki **İş emri özeti.txt** | Bilgiler, işçilik, parçalar, dış servis ve maliyet uygulamadakiyle aynı; fotoğraf ve faturalar alt klasörlerde | ☐ |
| T35 | `Kullanıcılar (PIN hariç).csv` | PIN sütunu yok | ☐ |
| T36 | K ile aynı işlemi API'den dene (`arsivVerisi`) | YETKI_YOK; K'nin menüsünde "Arşiv indir" görünmez | ☐ |
| T37 | Google Drive'a bak | Hiçbir dosya silinmemiş/taşınmamış | ☐ |

## Ek E – Proje sahibinin sonradan istediği özellik: Servis raporu

Önce `APPS_SCRIPT_TEK_DOSYA.gs` (sürüm 1.0.4) Apps Script'e yapıştırılıp **Yeni sürüm** olarak dağıtılmış olmalı.
İlk kayıtta E-Tablo'nun **IsEmirleri** sekmesinin sonuna `SoforAdi` ve `YapilanIslem` sütunları kendiliğinden eklenir.

| # | Adım | Beklenen sonuç | ✓ |
|---|---|---|---|
| T38 | K ile **İş Emri Aç** → "Araç şoförü"ne bir ad yaz → aç | İş emri sayfasındaki bilgi kartında "Şoför" görünür; E-Tablo'da **SoforAdi** dolu | ☐ |
| T39 | "Yapılan işlem" boşken **Tamamlandı** | Alanın altında "Tamamlandı demeden önce yapılan işlemi yazıp Kaydet'e basın"; durum değişmez | ☐ |
| T40 | "Yapılan işlem"i yaz → **Kaydet** → **Tamamlandı** | Durum Tamamlandı olur | ☐ |
| T41 | O ile iş emri → **Servis raporu** | Plaka, araç türü, iş türü, şoför, yapılan işlem, tamiri yapan (işçilik girenler), parçalar, dış servis ve **maliyet** görünür | ☐ |
| T42 | **Yazdır / PDF olarak kaydet** → Hedef: "PDF olarak kaydet" | Tek A4 sayfa; üst menü ve düğmeler çıktıda yok; altta 3 imza alanı | ☐ |
| T43 | K ile aynı servis raporu | Aynı rapor; hiçbir tutar (TL) ve maliyet bölümü yok | ☐ |

## Ek F – Proje sahibinin sonradan istediği özellik: Aylık araç maliyet raporu

Önce `APPS_SCRIPT_TEK_DOSYA.gs` (sürüm 1.0.5) Apps Script'e yapıştırılıp **Yeni sürüm** olarak dağıtılmış olmalı.

| # | Adım | Beklenen sonuç | ✓ |
|---|---|---|---|
| T44 | O ile Ana menü → **Servis raporu** → **Ay sonu: tüm araçlar** | Bu ay; bütün araçlar tek tabloda, en çok harcanan üstte; altta toplam satırı | ☐ |
| T45 | Bir aracın satırındaki parça + işçilik, o ay açılan iş emirlerinin maliyet özetleriyle karşılaştır | Aynı | ☐ |
| T46 | Yakıt sütunu, o ayki yakıt kayıtlarının toplamıyla karşılaştır (E-Tablo **Yakit**) | Aynı (TL ve litre) | ☐ |
| T47 | ‹ ile önceki aya geç | Rapor o ayınkiyle yenilenir; kaydı olmayan ayda tüm araçlar 0 | ☐ |
| T48 | **Yazdır / PDF olarak kaydet** | Yatay A4, tek sayfa | ☐ |
| T49 | K ile aynı işlemi API'den dene (`aylikMaliyet`) | YETKI_YOK; K'nin menüsünde rapor yok | ☐ |
| T51 | K ve O ile Ana menü / üst menü / ☰ → **Servis raporu** → listede bir iş emrine dokun | Servis raporu açılır; arama plakayla süzer; K'de yalnızca iş emirleri listesi var | ☐ |
| T50 | O ile bir iş emri → **Servis raporu** → **Ay sonu: tüm araçlar** sekmesi → yazdır | İş emrinin ayının özeti açılır; yazdırınca yalnızca o (yatay A4); **Bu iş emri** sekmesine dönünce servis raporu yerinde. K'de sekme yok | ☐ |

## Ek G – Proje sahibinin sonradan istediği özellik: Toplu Parça Alışı

Önce `APPS_SCRIPT_TEK_DOSYA.gs` (sürüm 1.1.0) Apps Script'e yapıştırılmış, **kurulum** bir kez çalıştırılmış
(ParcaHareketleri'ne **FaturaTarihi** sütunu eklenir) ve **Yeni sürüm** olarak dağıtılmış olmalı.
Örnek fatura: Atakul Dizel, ATK2026000009615 (6 kalem, KDV hariç 66.150,00 TL).

| # | Adım | Beklenen sonuç | ✓ |
|---|---|---|---|
| TA01 | K ve O/Y ile ana menüye bak | O/Y'de **Toplu Parça Alışı** kutucuğu ve üst menü bağlantısı var; K'de yok, `#/parca/toplu` adresi K'yi ana menüye döndürür | ☐ |
| TA02 | Firma, fatura no, tarih gir; 6 kalemi Excel'den kopyalayıp ilk Parça kutusuna yapıştır | 6 satır dolar; toplam **66.150,00 TL**; kartı olmayan satırlarda "★ Yeni parça kartı açılacak" | ☐ |
| TA03 | Bir satıra mevcut kartın adını farklı büyük/küçük harfle yaz, kutudan çık | Mevcut kart seçilir; "★ yeni kart" çıkmaz | ☐ |
| TA04 | Bir satırın miktarını sil → **Stoğa işle** | O satır kırmızı; "İşaretli satırlarda…" uyarısı; E-Tabloya hiçbir şey yazılmaz | ☐ |
| TA05 | Miktarı geri yaz → **Stoğa işle** | Yeşil kutu: "6 kalem stoğa işlendi · N yeni parça kartı açıldı (P-…)"; **Stok**'ta kalemler; **ParcaHareketleri**'nde 6 ALIS satırı, FaturaNo ve FaturaTarihi dolu; **Log**'da 1 satır | ☐ |
| TA06 | **Yeni fatura gir** → aynı firma, fatura no `atk 2026000009615` ile bir kalem gir → **Stoğa işle** | "Bu firmanın … numaralı faturası daha önce işlenmiş (H-…)."; hiçbir şey yazılmaz | ☐ |
| TA07 | Telefonda (dar ekran) aynı ekranı aç | Her satır bir kart; Parça, Miktar, Birim fiyat, Tutar ve ✕ rahatça kullanılır | ☐ |

Bilgisayarda otomatik testler: `node --test test/birim/` (Apps Script kodu sahte Google ortamında çalışır).
