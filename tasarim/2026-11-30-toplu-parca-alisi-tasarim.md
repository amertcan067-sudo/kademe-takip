# Toplu Parça Alışı – bir faturanın bütün kalemlerini tek ekrandan stoğa işleme

Tarih: 30.11.2026 · Durum: **Onaylandı** (proje sahibi, 30.11.2026)

> Not: Bu belge `docs/` altına konmadı, çünkü `docs/` GitHub Pages'te herkese yayınlanıyor.

## 1. Amaç ve neden

Ofis bugün parça alış faturalarını **Parça Alışı** ekranından kalem kalem giriyor
(`docs/js/ekranlar.js` → `parcaAlis`, servis `servis/Islemler.gs` → `parcaAlis`). Örnek fatura
(Atakul Dizel, ATK2026000009615) 6 kalemden oluşuyor. Bunu girmek için 6 kez Parça ekle, 6 kez de
Parça Alışı formu doldurmak gerekiyor; firma ve fatura no her seferinde yeniden seçiliyor.

İstenen: **Toplu Parça Alışı** ekranı. Firma, fatura no ve tarih bir kez girilir, kalemler bir tabloya
liste halinde yazılır. Kartı olmayan parçanın kartı aynı ekrandan açılır. Tek bir **"Stoğa işle"**
ile bütün kalemler `ParcaHareketleri`'ne **ALIS** olarak yazılır. Stok ve ortalama maliyet bugünkü
kurallarla (`stokHesapla_`) kendiliğinden güncellenir.

## 2. Hedefler

- Bir faturanın kalemlerini tek ekranda girmek. Satır ekleme ve silme olacak, satırda parça, miktar,
  birim fiyat (KDV hariç) ve otomatik hesaplanan tutar bulunacak.
- Üst bilgiler bir kez girilir: firma, fatura no (zorunlu), fatura tarihi.
- Satırda **mevcut parçayı aramalı seçmek** ya da **yeni parça adı yazıp kartı oradan açmak**.
  Yeni kart için birim varsayılan Adet olur, kategori isteğe bağlıdır.
- Kaydı **tek işlemde** yapmak: ya bütün satırlar yazılır ya hiçbiri.
- **Aynı firma ve aynı fatura no ile ikinci kez toplu alış yapılmasını engellemek.**
- Bilgisayarda Excel/E-Tablo'dan kopyalanan satırları tabloya yapıştırabilmek
  (sütun sırası: Parça, Miktar, Birim fiyat).

## 3. Hedef olmayanlar

- Fotoğraftan veya PDF'ten okuma (yapay zekâ). Proje sahibi şimdilik istemedi. Tasarım, ileride
  aynı tabloyu dolduran bir okuyucu eklenebilecek şekilde bırakılır, ama o kısım yapılmaz.
- Satış / stoktan düşme, faturadan doğrudan iş emrine çıkış.
- Fatura dosyası yükleme (bu aşamada yok).
- Mevcut tek satırlık Parça Alışı ekranında veya `parcaAlis` işleminde değişiklik.

## 4. Kesinlikle olmaması gerekenler

- Yarım kayıt: bazı satırların yazılıp bazılarının yazılmaması.
- Aynı faturanın iki kez girilip stoğun ikiye katlanması (toplu ekran üzerinden).
- Mevcut ekranların, rotaların veya verilerin bozulması.
- Yeni kart açarken mevcut bir kartla aynı adda ikinci kart oluşması.

## 5. Kısıtlar (mevcut sistemden)

- Ön yüz: saf JS, `docs/` altında, PWA, GitHub Pages. Derleme adımı yok, CDN yok. Mevcut yardımcılar
  kullanılır: `h`, `Form`, `aramaliSecim`, `sayiGirisi`, `metinGirisi`, `secimKutusu`, `baslik`,
  `bildir`, `B.para`, `B.sayi`, `API().cagir`, `APP().verileriYenile`.
- Servis: Google Apps Script (V8). Tek `doPost` var, işlemler `islemTablosu_()` tablosunda. Yazma
  işlemleri kilit altında ve `istekId` ile tekrar önlemeli çalışır (`Kod.gs`).
  Yeni işlem `api.js` → `YAZMA_ISLEMLERI`'ne de eklenir.
- Sütunlar her zaman başlık adıyla bulunur. Yeni sütun gerekirse `EK_SUTUNLAR` yoluyla sona eklenir.
- Yetki Parça Alışı ile aynı: Ofis ve Yönetici (`OY`).
- Telefonda da kullanılabilmeli. Dar ekranda tablo, satır başına kart düzenine döner.

## 6. Değerlendirilen yollar

| Yol | Ne yapar | Artısı / eksisi |
|---|---|---|
| Fotoğraftan okuma + onay ekranı | Yapay zekâ tabloyu doldurur, kullanıcı onaylar | En az yazma. Ücret ya da verinin Google'a gitmesi söz konusu. **Proje sahibi şimdilik istemedi.** |
| **Elle toplu alış ekranı (SEÇİLDİ)** | Kullanıcı tabloyu doldurur, tek kayıt | Ücretsiz, dış servis yok. Bugünkü 12 formu tek ekrana indirir. İleride okuyucu eklenirse aynı ekranı doldurur. |
| Mevcut Parça Alışı ekranını çok satırlı yapmak | Var olan ekranı değiştirir | Tek satırlık hızlı giriş kaybolur, mevcut davranış değişir. Elendi. |

## 7. Tasarım

### 7.1 Yeni servis işlemi: `topluParcaAlis` · roller `OY` · yazma (kilit, `istekId`)

**Girdi:**
```
{ firmaId, faturaNo, faturaTarihi,
  satirlar: [ { parcaKodu } | { yeniParca: { parcaAdi, birim, kategori? } },
              miktar, birimFiyat ] }
```

**Doğrulama** (hepsi yazmadan önce yapılır; ilk hatada hiçbir şey yazılmaz):
- Firma var olmalı (`Firmalar.FirmaID`).
- `faturaNo` zorunlu. `faturaTarihi` geçerli bir tarih olmalı ve bugünden ileri olmamalı.
- En az 1 satır, en fazla 50 satır.
- Her satırda miktar ve birim fiyat sayı ve > 0 olmalı (mevcut `sayi_` kuralları).
- `parcaKodu` verilen satırda parça var ve aktif olmalı (`parcaAlis` ile aynı kural).
- `yeniParca` satırında ad zorunlu, birim `Listeler.Birim` içinde olmalı. Ad (küçük harf, kırpılmış)
  mevcut bir kartla ya da aynı istekteki başka bir yeni parçayla aynıysa hata verilir. Hata mesajı
  satır numarasını ve mevcut kart kodunu söyler.
- **Çift fatura:** `ParcaHareketleri`'nde aynı `FirmaID` ve aynı `faturaNoNormal_(FaturaNo)` ile
  `Tur = ALIS` olan bir satır varsa, `KURAL` hatası döner:
  "Bu firmanın ATK… numaralı faturası daha önce işlenmiş (H-000123…)". Bu kontrol elle tek tek girilmiş
  alışları da kapsar; kısmen elle girilmiş bir faturanın kalan kalemleri tek satırlık Parça Alışı
  ekranından girilir.

**Yazma sırası:**
1. Yeni parça kartları (`parcaEkle` ile aynı alanlar, `MinStok` 0, `Aktif` Evet). Kodlar
   `yeniNo_('Parcalar','P-',4)` ile ardışık verilir. Toplu yazılır.
2. ALIS satırları **tek `setValues` ile toplu** yazılır. Alanlar `parcaAlis` ile aynıdır, `Tarih` = kayıt anı.
   `FaturaTarihi` ek sütuna yazılır (bkz. 7.3).
3. `onbellekSil_(['parcalar'])`, `stokOnbellekSil_()`.
4. Tek bir log kaydı (`topluParcaAlis`), içinde hareket ID'leri ve yeni kart kodları bulunur.

Sheets'te gerçek işlem (transaction) yok. Yarım kalmayı en aza indirmek için bütün doğrulama önce yapılır
ve her tabloya tek yazma yapılır.

**Dönüş:** `{ hareketler: [{hareketId, parcaKodu, yeniStok}], yeniParcalar: [{parcaKodu, parcaAdi}], toplam }`

### 7.2 Ön yüz: "Toplu Parça Alışı" ekranı

- Rota `#/parca/toplu`, roller Ofis ve Yönetici. Ana menüde Parça Alışı'nın yanına kutucuk:
  "Toplu Parça Alışı – Bir faturanın bütün kalemleri". Yan menüye de bağlantı eklenir.
- **Üst kısım:** Firma (`aramaliSecim`, firma yoksa "Firma ekle" bağlantısı), Fatura no, Fatura tarihi
  (varsayılan bugün).
- **Tablo:** Her satırda şunlar bulunur:
  - **Parça.** Aramalı seçim. Listede olmayan bir metin yazılıp kutudan çıkılırsa satır
    "★ yeni kart" olarak işaretlenir ve altında Birim (varsayılan Adet) ile Kategori alanları açılır.
    Yazılan ad mevcut bir kartla aynıysa o kart seçilir.
  - **Miktar**, **Birim fiyat (KDV hariç)**, **Tutar** (salt okunur, anlık hesaplanır), **✕ satırı sil**.
- Ekran 3 boş satırla açılır, "+ Satır ekle" düğmesi vardır. Son satırda Enter'a basılınca yeni satır
  eklenir.
- **Yapıştırma:** Parça hücresine birden çok satırlık, sekmeyle ayrılmış metin yapıştırılırsa satırlara
  dağıtılır (Parça, Miktar, Birim fiyat). Türkçe sayı biçimi (1.234,56) kabul edilir.
- **Alt kısım:** Kalem sayısı ve KDV hariç genel toplam.
- **"Stoğa işle"** tamamen boş satırları yok sayar. Yarım dolu satır varsa o satır işaretlenir ve
  gönderilmez. Servis hatasında hatanın geldiği satır vurgulanır.
- **Başarıda** sonuç kutusu gösterilir: "6 kalem stoğa işlendi · 2 yeni parça kartı açıldı (P-0007,
  P-0008)". Her kalemin yeni stoğu listelenir. Altında "Yeni fatura gir" ve "Stoğa git" düğmeleri
  bulunur. `APP().verileriYenile()` çağrılır.
- Dar ekranda (telefon) her satır kart düzeninde gösterilir.

### 7.3 Veri değişiklikleri

- `ParcaHareketleri` ek sütunu (`EK_SUTUNLAR`): **`FaturaTarihi`**. Tek satırlık Parça Alışı bu alanı
  boş bırakır. `kurulum()` sütunu ekler. Yazan işlem de, kilit altında, yoksa ekler (mevcut
  `ekSutunlariHazirla_` deseni).
- Yeni sekme veya parametre yok.

## 8. Kararlar

**Proje sahibinin kararları:**
- Fotoğraftan okuma şimdilik yok, toplu parça alışı ekranı yapılacak.
- Parçalar liste halinde eklenecek.

**Tasarımcının kararları (proje sahibi düzeltebilir):**
- Ayrı yeni ekran; mevcut Parça Alışı ekranına dokunulmayacak.
- Yeni parça kartı satırdan açılacak.
- Fatura no zorunlu olacak; aynı firma ve aynı fatura no ile ikinci alış reddedilecek.
- En fazla 50 satır.
- Excel'den yapıştırma desteklenecek.
- Fatura tarihi ayrı sütunda tutulacak.

## 9. Kurucuya bırakılanlar

- Ekranın görsel ayrıntıları (mevcut `app.css` dili ve bileşenleriyle).
- `test/TESTLER.md`'ye kabul testleri, `docs/kilavuz.html`'ye kısa bir bölüm.
- Sürüm numaraları (`SURUM_SERVIS`, ön yüz sürümü, `sw.js` önbellek adı ve dosya listesi).
