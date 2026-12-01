# Kademe Takip – Kurulum Rehberi

Bu rehber teknik bilgi gerektirmez. Adımları sırayla izleyin. Toplam süre yaklaşık 45 dakika.

> ⚠️ **Önce TEST KOPYASI ile çalışın.** Aşağıdaki adımları önce Excel dosyasının bir kopyasıyla yapın,
> kabul testlerini ([test/TESTLER.md](test/TESTLER.md)) bu kopyada deneyin. Her şey doğru çalışınca
> aynı adımları gerçek dosya için tekrarlayın.

Rehberde geçen birkaç terim:

| Terim | Anlamı |
|---|---|
| **Apps Script** | Google E-Tablolar'a bağlı çalışan küçük program. Uygulamanın "sunucusu" budur. |
| **Dağıtım (deploy)** | Apps Script programını internetten erişilebilir hâle getirmek. Bir adres (/exec) verir. |
| **GitHub** | Uygulama dosyalarının ücretsiz olarak barındırıldığı site. |
| **GitHub Pages** | GitHub'ın dosyaları bir web sitesi olarak yayınlama özelliği. |
| **PWA** | Telefonda ana ekrana eklenebilen, uygulama gibi tam ekran açılan web sitesi. |

---

## 1. Excel dosyasını Google E-Tablolar'a taşıma

1. [drive.google.com](https://drive.google.com) adresine firmanın Google hesabıyla girin.
2. **Yeni → Dosya yükleme** ile `Kademe_Takip_Sistemi.xlsx` dosyasını yükleyin.
   *(Test için dosyanın adını önce `Kademe_Takip_TEST.xlsx` yapabilirsiniz.)*
3. Yüklenen dosyaya çift tıklayın. Üstteki **Dosya → Google E-Tablolar olarak kaydet**'i seçin.
   Yeni bir sekmede E-Tablo açılır. **Bundan sonra yalnızca bu E-Tablo ile çalışın** (.xlsx dosyasıyla değil).
4. **Örnek satırları temizleyin.** Gri italik satırlar örnektir (çoğu sekmede 2. satır).
   - Satır numarasına tıklayıp satırı seçin, klavyede **Delete** tuşuna basın (içerik silinir).
   - ❗ **Satırı silmeyin** (sağ tık → "Satırı sil" KULLANMAYIN). R_ ile başlayan rapor sekmeleri
     satırlara tek tek bağlıdır; satır silinirse raporlarda `#REF!` hatası çıkar.
   - Örnek satır bulunan sekmeler: Araclar, SayacOkumalari (2. ve 3. satır), ArizaBildirimleri,
     IsEmirleri, Iscilik, Parcalar, ParcaHareketleri (2. ve 3. satır), ParcaTalepleri, Firmalar (2. ve 3. satır),
     DisServis, AlisFaturalari, Lastikler, Yakit, SabitGiderler, BakimPlanlari, Log.
   - **Listeler** ve **Parametreler** sekmelerindeki satırlar örnek değildir, silmeyin.
5. **Kullanicilar** sekmesine gerçek kullanıcıları yazın:
   - **Eposta:** Kullanıcı adı olarak kullanılır (gerçek e-posta olması gerekmez ama benzersiz olmalı).
   - **AdSoyad**, **Rol** (KademeSorumlusu / Ofis / Yonetici), **Aktif** (Evet / Hayir).
   - **PIN:** 4–6 rakam. Örnek PIN'leri (1111, 2222, 3333) mutlaka değiştirin.
   - ❗ PIN sütununu metin yapın: E sütununun başlığına tıklayın → **Biçim → Sayı → Düz metin**.
     Böylece `0123` gibi sıfırla başlayan PIN'ler bozulmaz.
6. **Parametreler** sekmesinde `IscilikSaatUcreti` (şimdilik 350) değerini ofisin hesapladığı gerçek değerle değiştirin.

## 2. Apps Script kodunu ekleme

1. E-Tablo açıkken üst menüden **Uzantılar → Apps Script**'i seçin. Yeni bir sekmede kod editörü açılır.
2. Sol üstteki "Adsız proje" yazısına tıklayıp adı **Kademe Takip Servis** yapın.
3. Solda **Dosyalar** altında `Kod.gs` dosyası vardır. İçindeki her şeyi silin ve bu depodaki
   `servis/Kod.gs` dosyasının içeriğini yapıştırın.
4. Diğer dosyalar için: **Dosyalar** yanındaki **+** → **Komut dosyası** → adı uzantısız yazın
   (ör. `Veri`; editör `.gs`'yi kendisi ekler) → içeriği yapıştırın. Şu dosyaların hepsini ekleyin:
   `Veri`, `Oturum`, `Islemler`, `Maliyet`, `Dosya`, `Kurulum`, `TopluAlis`.
5. **appsscript.json:** Soldaki dişli simgesi (**Proje Ayarları**) → **"appsscript.json" manifest dosyasını
   düzenleyicide göster** kutusunu işaretleyin. Editöre dönün, `appsscript.json` dosyasını açın, içeriğini
   silip `servis/appsscript.json` içeriğini yapıştırın.
6. Üstteki **disket simgesi** (Projeyi kaydet) ile kaydedin.

## 3. kurulum fonksiyonunu çalıştırma

1. Soldan `Kurulum.gs` dosyasını açın.
2. Üst çubuktaki fonksiyon listesinden **kurulum**'u seçin ve **▶ Çalıştır**'a basın.
3. "Yetkilendirme gerekli" penceresi çıkar: **İzinleri incele** → Google hesabınızı seçin.
4. **"Google bu uygulamayı doğrulamadı"** uyarısı çıkar. Bu **normaldir**: Programı Google'ın mağazasından
   değil, kendiniz eklediniz; Google yalnızca yayınlanmış uygulamaları doğrular.
   **Gelişmiş** → **Kademe Takip Servis (güvenli değil) sayfasına git** → **İzin ver**.
   *(Program yalnızca bu E-Tablo'ya ve Drive'da kendi oluşturduğu klasörlere erişir.)*
5. Alttaki **Yürütme günlüğü**'nde "KURULUM RAPORU" görünür. **"Kurulum tamamlandı."** yazmalı.
   "EKSİKLER" yazıyorsa listedeki sekme/sütun adlarını kontrol edin (adlar Excel'deki gibi olmalı).
6. Kurulum şunları yaptı:
   - Drive'da, E-Tablonun bulunduğu klasörde **Kademe Takip Dosyaları** klasörünü ve altında
     **Faturalar, Fotograflar, Belgeler, Yedekler** klasörlerini oluşturdu.
   - Klasör kimliklerini ve eksik ayarları (OturumGun, SayacUyariKm, SayacUyariSaat) **Parametreler**'e yazdı.
   - Her gece 03:00'te otomatik yedek alacak zamanlayıcıyı kurdu.
   - E-Tablonun saat dilimini Europe/Istanbul yaptı.
7. E-Tabloyu kapatıp açınca üst menüde **Kademe** menüsü görünür (Kurulum, Bağlantı testi,
   Web uygulaması adresini göster). Kurulumu tekrar çalıştırmak güvenlidir; hiçbir şeyi silmez.

## 4. Web uygulaması olarak dağıtma

1. Apps Script editöründe sağ üstte **Dağıt → Yeni dağıtım**.
2. "Tür seçin" yanındaki dişliye basıp **Web uygulaması**'nı seçin.
3. Açıklama: `Kademe Takip`. **Şu kullanıcı olarak yürüt: Ben**. **Erişimi olanlar: Herkes**.
4. **Dağıt**'a basın. Çıkan **Web uygulaması URL**'sini kopyalayın (sonu `/exec` ile biter).
   Bir yere not edin.
5. Deneme: Bu adresi tarayıcıda açın. `{"ok":true,"veri":{"surum":"1.0.0"}}` görmelisiniz.

> "Herkes" erişimi neden güvenli? Adresi bilen biri servise istek gönderebilir ama geçerli
> kullanıcı adı ve PIN olmadan hiçbir veriyi göremez ve yazamaz. 5 yanlış PIN'de 15 dakika kilit vardır.

## 5. GitHub'a yükleme ve yayınlama

1. [github.com](https://github.com) adresinde **Sign up** ile ücretsiz hesap açın (firma e-postasıyla).
2. Sağ üstte **+ → New repository**. Repository name: **kademe-takip**. **Public** seçili kalsın
   (ücretsiz GitHub Pages için gerekli; uygulama dosyalarında gizli bilgi yoktur). **Create repository**.
3. Açılan sayfada **uploading an existing file** bağlantısına tıklayın.
4. Bilgisayardaki `kademe-takip` klasörünü açın. İçindeki **docs**, **servis**, **test** klasörlerini ve
   **README.md**, **KURULUM.md** dosyalarını sürükleyip sayfaya bırakın. Altta **Commit changes**'e basın.
5. Depoda **Settings → Pages**. "Build and deployment" altında **Source: Deploy from a branch**,
   **Branch: main**, klasör: **/docs** seçin → **Save**.
6. 1–2 dakika sonra sayfanın üstünde adres görünür: `https://KULLANICI-ADINIZ.github.io/kademe-takip/`

## 6. Servis adresini uygulamaya yazma

1. GitHub'da depoda **docs → config.js** dosyasını açın, sağ üstteki **kalem** (Edit) simgesine basın.
2. `BURAYA_APPS_SCRIPT_EXEC_ADRESINI_YAPISTIRIN` yazısını silip 4. adımda kopyaladığınız `/exec` adresini
   tırnakların arasına yapıştırın:
   `SERVIS_URL: 'https://script.google.com/macros/s/.../exec',`
3. **Commit changes** → **Commit changes**.
4. 1–2 dakika bekleyip `https://KULLANICI-ADINIZ.github.io/kademe-takip/` adresini açın, giriş ekranı gelmeli.

## 7. Telefona kurulum

**Android (Chrome):**
1. Chrome'da uygulama adresini açın ve giriş yapın.
2. Ana menüde yeşil **Uygulamayı yükle** düğmesine basın → **Yükle**.
   (Düğme görünmüyorsa: Chrome menüsü **⋮ → Uygulamayı yükle** veya **Ana ekrana ekle**.)
3. Ana ekranda **Kademe** simgesi oluşur; adres çubuğu olmadan açılır.

**iPhone (Safari):**
1. Uygulama adresini **Safari** ile açın (Chrome değil).
2. Alttaki **Paylaş** düğmesine (kare ve yukarı ok) dokunun.
3. Aşağı kaydırıp **Ana Ekrana Ekle** → **Ekle**.
4. Ana ekrandaki **Kademe** simgesiyle açın.

**Bilgisayar:** Aynı adresi Chrome veya Edge'de açmanız yeterli. İsterseniz adres çubuğundaki
"yükle" simgesiyle masaüstü uygulaması olarak da kurabilirsiniz.

## 8. Kod değiştiğinde yeniden yayınlama

**Apps Script (servis) değiştiyse:**
1. Değişen `.gs` dosyalarının içeriğini editörde güncelleyip kaydedin.
2. **Dağıt → Dağıtımları yönet** → mevcut dağıtımın yanındaki **kalem (Düzenle)** →
   **Sürüm: Yeni sürüm** → **Dağıt**.
3. ❗ **"Yeni dağıtım" OLUŞTURMAYIN.** Yeni dağıtım yeni bir adres verir; uygulamadaki `SERVIS_URL`
   eski adreste kalır ve uygulama çalışmaz.

**Servis 1.1.0 (Toplu Parça Alışı) için bir kerelik:**
1. Editörde **+ → Komut dosyası** → adı `TopluAlis` → `servis/TopluAlis.gs` içeriğini yapıştırın.
2. `Veri.gs` ve `Kod.gs` içeriğini depodakilerle değiştirin, kaydedin.
3. `Kurulum.gs` → `kurulum` fonksiyonunu bir kez çalıştırın: **ParcaHareketleri** sekmesinin sonuna
   **FaturaTarihi** sütunu eklenir (hiçbir şey silinmez).
4. Yukarıdaki gibi **Dağıtımları yönet → Düzenle → Yeni sürüm → Dağıt**.

**Uygulama (docs/) değiştiyse:**
1. GitHub'da değişen dosyaları güncelleyin (dosyayı açıp kalemle düzenleyin ya da **Add file → Upload files**).
2. Sürüm numarasını **iki yerde** aynı şekilde artırın (ör. `1.0.0` → `1.0.1`):
   - `docs/config.js` içindeki `SURUM`
   - `docs/sw.js` içindeki `const SURUM`
3. Kullanıcılar uygulamayı bir sonraki açışlarında altta **"Yeni sürüm hazır – Yenile"** şeridini görür.

## 9. Sorun giderme

| Durum | Ne yapmalı |
|---|---|
| **"Oturum süresi doldu"** | Normaldir (30 günde bir veya kullanıcı pasifleştirilince). Tekrar giriş yapın. Kullanicilar sekmesinde Aktif=Evet olduğunu kontrol edin. |
| **"Sistem meşgul, tekrar deneyin"** | Aynı anda başka bir kayıt yapılıyordur. Birkaç saniye sonra tekrar **Kaydet**'e basın. (Aynı form tekrar gönderilse de kayıt iki kez yazılmaz.) |
| **"Bağlantı zaman aşımına uğradı" / "Sunucuya ulaşılamadı"** | İnternet bağlantısını kontrol edin, tekrar deneyin. |
| **"Servis adresi ayarlanmamış"** | 6. adım yapılmamış: `docs/config.js` içine `/exec` adresini yazın. |
| **Giriş hiç çalışmıyor / "Beklenmeyen bir hata"** | E-Tabloda **Kademe → Bağlantı testi**'ni çalıştırın. Servis adresini tarayıcıda açıp `{"ok":true...}` gördüğünüzü kontrol edin. Adres `/exec` ile bitmeli (`/dev` değil). Apps Script'te **Yürütmeler** bölümünde hata ayrıntısı görünür. |
| **Uygulama güncellenmiyor** | Uygulamayı tamamen kapatıp yeniden açın; "Yenile" şeridi çıkınca dokunun. `config.js` ve `sw.js`'deki SURUM'un ikisinin de artırıldığını kontrol edin. |
| **"Kademe" menüsü görünmüyor** | E-Tabloyu kapatıp yeniden açın. |
| **PIN doğru ama giriş olmuyor** | PIN sütunu "Düz metin" biçiminde mi (1. adım, madde 5)? 5 yanlış denemeden sonra 15 dakika beklemek gerekir. |
| **Raporlarda #REF! hatası** | Bir satır silinmiş. E-Tablo **Dosya → Sürüm geçmişi**'nden önceki sürüme dönün veya Yedekler klasöründeki kopyayı kullanın. |

**Yedekler:** Her gece Drive'daki **Kademe Takip Dosyaları/Yedekler** klasörüne `Yedek_YYYY-AA-GG`
adıyla kopya alınır; 30 günden eskiler çöp kutusuna taşınır. Ayda bir E-Tabloyu
**Dosya → İndir → Microsoft Excel** ile bilgisayara da indirmeniz önerilir.

## Servis raporundan kayıt silme

Ofis ve Yönetici, **Servis raporu** listesindeki **Sil** düğmesiyle bir iş emrini (bağlı işçilik, parça,
dış servis ve arıza bildirimi kayıtlarıyla) ya da bir raporun altındaki **Kayıt sil** bölümünden tek bir
işçilik / parça / dış servis satırını silebilir. Silinen parça çıkışı stoğa geri döner; kapalı iş emrinin
maliyet toplamları yeniden hesaplanır; dışarıda görünen araç ve iş emri durumu düzeltilir.

- E-Tablo'da satır **kaldırılmaz**, yalnızca içeriği temizlenir (R_ rapor sekmeleri bozulmasın diye).
- Silinen her kaydın tam hâli **Log** sekmesine yazılır (Islem: `kayitSil` / `isEmriSil`, EskiDeger sütunu);
  yanlışlıkla silineni oradan bakarak geri girebilirsiniz.
- Drive'daki fotoğraf ve fatura dosyaları silinmez.
- Google tarafı için `servis/KayitSil.gs` dosyasını **KayitSil** adıyla ekleyin, `Kod.gs`'yi güncelleyin ve
  **Dağıt → Dağıtımları yönet → Yeni sürüm** ile dağıtın.
