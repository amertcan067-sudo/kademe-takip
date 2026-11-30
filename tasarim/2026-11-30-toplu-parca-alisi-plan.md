# Toplu Parça Alışı – Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bir faturanın bütün kalemlerini tek ekrandan, tek kayıtla stoğa ALIS olarak işleyen "Toplu Parça Alışı" ekranı ve `topluParcaAlis` servis işlemi.

**Architecture:** Servis tarafında yeni dosya `servis/TopluAlis.gs` vardır. İçindeki `topluParcaAlis` önce bütün doğrulamayı yapar, sonra yeni parça kartlarını ve ALIS satırlarını her sekmeye **tek `setValues`** ile yazar. Ön yüzde saf yardımcılar (yapıştırma ayrıştırma, satır durumu, istek hazırlama) yeni `docs/js/toplu.js` dosyasına konur. Ekranın kendisi mevcut desene uyarak `docs/js/ekranlar.js` içine yazılır. Apps Script kodu, `.gs` dosyalarını sahte bir Google ortamında yükleyen küçük bir Node test düzeneğiyle test edilir.

**Tech Stack:** Google Apps Script (V8), saf JS PWA (derleme yok), Node ≥18 (`node:test`, `node:vm`; npm paketi yok).

**Spec:** `tasarim/2026-11-30-toplu-parca-alisi-tasarim.md`

## Global Constraints

- Mevcut `parcaAlis` işlemi ve Parça Alışı ekranı **değişmez**.
- Dış kütüphane ve CDN yok. Testler yalnızca Node'un yerleşik modülleriyle yazılır.
- Sütunlar başlık adıyla bulunur. Yeni sütun yalnızca `EK_SUTUNLAR` yoluyla sona eklenir.
- Yetki `OY` (Ofis, Yönetici). İşlem yazma işlemidir: kilit altında çalışır, `istekId` ister ve `api.js` → `YAZMA_ISLEMLERI`'ne eklenir.
- En fazla **50** satır. Fatura no zorunludur. Fatura tarihi `YYYY-MM-DD` biçimindedir ve bugünden ileri olamaz.
- Aynı FirmaID ve aynı `faturaNoNormal_(FaturaNo)` ile `Tur=ALIS` hareketi varsa red edilir (KURAL). Mesaj: `Bu firmanın <faturaNo> numaralı faturası daha önce işlenmiş (<HareketID>).`
- Satır hatalarında `alan = 'satir:<N>'` (1'den başlar) ve mesaj `<N>. satır: <asıl mesaj>` olur.
- Sürümler: ön yüz `1.9.0` (`config.js` ve `sw.js` aynı), servis `SURUM_SERVIS = '1.1.0'`.
- `docs/` herkese yayınlanır. Plan ve tasarım belgeleri `tasarim/` altında kalır.
- Çalışma `toplu-parca-alisi` dalında yapılır. Commit atmadan önce proje sahibine sorulur.

## Review Focus

1. **Türkçe büyük/küçük harf farkıyla aynı ad.** Yeni parça adı "YAĞ FİLTRESİ FORD CARGO", mevcut kart "Yağ filtresi Ford Cargo". İkinci kart açılmamalı: servis satır hatası verir ve mevcut kart kodunu söyler, ekran da mevcut kartı kendisi seçer. → Görev 3 testi `ayni_ad_turkce_harf`, Görev 5 elle kontrol.
2. **Farklı yazılmış aynı fatura no.** "ATK 2026000009615" ile "atk2026000009615" aynı faturadır ve ikinci kayıt reddedilmelidir. → Görev 3 testi `cift_fatura_normal`.
3. **Faturadan yapıştırılan biçimler.** "28 Adet", "525,0000", "1.234,50 TL" sırasıyla 28, 525 ve 1234.5 olmalı. → Görev 4 testi `yapistir_birimli_ve_tr_sayi`.
4. **Yarım dolu satır.** Parçası olup miktarı olmayan satır gönderilmez ve işaretlenir. Tamamen boş satırlar sessizce atlanır. → Görev 4 testi `satir_durumu`.
5. **Ortadaki bir satırda hata.** Örneğin 4. satırdaki parça pasif. Hiçbir sekmeye yazılmamalı (stok, kart, log değişmez) ve hata 4. satırı göstermeli. → Görev 3 testi `hata_hicbir_sey_yazmaz`.

---

### Task 1: Node'da sahte Google ortamı (test düzeneği)

**Files:**
- Create: `test/birim/gas-sahte.js`
- Create: `test/birim/altyapi.test.js`

**Interfaces:**
- Produces: `ortamKur(sekmeler) → ctx`. `sekmeler` şu biçimdedir: `{ SekmeAdi: [[başlıklar...], [satır]...] }`. Fonksiyon `servis/*.gs` dosyalarının hepsini (`appsscript.json` hariç) tek bir `vm` bağlamına alfabetik sırayla yükler ve bağlamı döner. Bağlamdaki bütün global `.gs` fonksiyonlarına `ctx.<ad>` ile erişilir. `ctx.sekme(ad) → satır dizisi` (başlık dahil, yazmalar sonrası güncel) döner, `ctx.flushSayisi` de bulunur.
- Sahte servisler. Bunlar yalnızca `.gs` kodunun gerçekten çağırdıklarıdır:
  - `SpreadsheetApp.openById/getActiveSpreadsheet/flush`
  - Sheet: `getSheetByName`, `getDataRange().getValues()`, `getRange(r,c,nr,nc).getValues/setValues/setValue`, `getLastRow`, `getLastColumn`, `getMaxColumns`, `insertColumnsAfter`, `appendRow`
  - `CacheService.getScriptCache().get/put/removeAll`
  - `LockService.getScriptLock().tryLock/releaseLock`
  - `PropertiesService.getScriptProperties().getProperty` (`SS_ID` → 'test')
  - `Utilities.formatDate(d, tz, desen)` (desenler: `yyyy-MM-dd`, `yyyy-MM-dd HH:mm`, `yyyy-MM-dd'T'HH:mm`, `yyyy`, `MM`; İstanbul = sabit UTC+3)
  - `Utilities.parseDate(s, tz, 'yyyy-MM-dd')` → `new Date(s + 'T00:00:00+03:00')`
  - `Utilities.newBlob(s).getBytes()`
  - `console`

- [ ] **Step 1: Write the failing test** – `altyapi.test.js`:
  - `oku_ekle_gidis_donus`: `Parcalar` başlıklarıyla boş ortam kurulur. `ctx.ekle_('Parcalar', {ParcaKodu:'P-0001', ParcaAdi:'Yağ filtresi', Birim:'Adet', MinStok:0, Aktif:'Evet'})` çalıştırılır. Ardından `ctx.oku_('Parcalar',['ParcaKodu','ParcaAdi'])` `[{_satir:2, ParcaKodu:'P-0001', ParcaAdi:'Yağ filtresi'}]` döner.
  - `yeniNo_bos_sekmede`: `ctx.yeniNo_('Parcalar','P-',4) === 'P-0001'`.
  - `stok_hesabi`: `ctx.stokDurumuHesapla_([{Tur:'ALIS',ParcaKodu:'P-0001',Miktar:10,BirimMaliyet:400},{Tur:'ALIS',ParcaKodu:'P-0001',Miktar:10,BirimMaliyet:550}])['P-0001'].ort === 475`.
- [ ] **Step 2: Run** `node --test test/birim/` → FAIL (`gas-sahte.js` yok).
- [ ] **Step 3: Implement** `gas-sahte.js`. Bütün `.gs` dosyalarının metni birleştirilip tek `vm.runInContext` ile çalıştırılır, böylece `var`/`function` global'leri bağlama düşer. Satırlar her sekmede yoğun dizi olarak tutulur. `getRange` 1 tabanlıdır, dizi gerektikçe büyür.
- [ ] **Step 4: Run** `node --test test/birim/` → 3 PASS.
- [ ] **Step 5: Commit** – `test: Apps Script kodu için Node'da sahte Google ortamı`

### Task 2: Veri.gs – toplu yazma, ardışık numara, FaturaTarihi sütunu

**Files:**
- Modify: `servis/Veri.gs` (`EK_SUTUNLAR` satırı ve "Yazma" bölümü; `yeniNo_`'nun altı)
- Test: `test/birim/veri.test.js`

**Interfaces:**
- Consumes: Görev 1 `ortamKur`.
- Produces:
  - `topluEkle_(ad: string, kayitlar: Array<{Sutun: deger}>) → void`. Fonksiyon `hucreDegeri_` uygular, `getLastRow()+1`'den başlayarak **tek** `setValues` çağrısı yapar ve `delete _kt.tablo[ad]` ile bellekteki tabloyu temizler. Boş diziyle çağrılırsa hiçbir şey yapmaz.
  - `yeniNolar_(ad, onek, hane, adet: number) → string[]`. `yeniNo_` mantığıyla ilk numarayı bulur ve ardışık `adet` kadar numara üretir.
  - `EK_SUTUNLAR` artık şöyledir: `{ IsEmirleri: ['SoforAdi','YapilanIslem'], ParcaHareketleri: ['FaturaTarihi'] }`.

- [ ] **Step 1: Write the failing tests:**
  - `topluEkle_tek_yazma`: 3 kayıt yazılır. `oku_` 3 satır döner. Sahte sheet'in `setValues` sayacı 1, `appendRow` sayacı 0 olmalı.
  - `topluEkle_formul_korumasi`: `{ParcaAdi:'=1+1'}` yazılınca hücre `"'=1+1"` olur.
  - `yeniNolar_devam_eder`: Sekmede P-0002 ve P-0009 varken `yeniNolar_('Parcalar','P-',4,3)` → `['P-0010','P-0011','P-0012']`.
  - `ek_sutun_faturatarihi`: `FaturaTarihi`'siz `ParcaHareketleri` ile `ekSutunlariHazirla_('ParcaHareketleri')` → `['FaturaTarihi']` döner ve başlık satırının sonuna eklenir.
- [ ] **Step 2: Run** `node --test test/birim/` → yeni testler FAIL.
- [ ] **Step 3: Implement** `topluEkle_`, `yeniNolar_` ve `EK_SUTUNLAR` değişikliğini `servis/Veri.gs` içinde yap.
- [ ] **Step 4: Run** `node --test test/birim/` → hepsi PASS.
- [ ] **Step 5: Commit** – `feat(servis): topluEkle_, yeniNolar_ ve ParcaHareketleri.FaturaTarihi`

### Task 3: servis – `topluParcaAlis` işlemi

**Files:**
- Create: `servis/TopluAlis.gs`
- Modify: `servis/Kod.gs` (`islemTablosu_`: `topluParcaAlis: { fn: topluParcaAlis, roller: 'OY', yazma: true }` eklenir; yanına `// proje sahibinin isteğiyle eklendi` yorumu)
- Modify: `servis/Veri.gs` (`SURUM_SERVIS = '1.1.0'`)
- Modify: `docs/js/api.js` (`YAZMA_ISLEMLERI`'ne `'topluParcaAlis'`)
- Test: `test/birim/toplu-alis.test.js`

**Interfaces:**
- Consumes: `topluEkle_`, `yeniNolar_`, `ekSutunlariHazirla_` (Görev 2). Mevcut yardımcılar: `metin_`, `sayi_`, `dolu_`, `tarihAyristir_`, `bugun_`, `listede_`, `listeler_`, `parcaListesi_`, `bul_`, `oku_`, `kucukHarf_`, `faturaNoNormal_`, `round2_`, `stokHesapla_`, `stokOnbellekSil_`, `onbellekSil_`, `log_`, `ktHata_`.
- Produces: `topluParcaAlis(veri, kullanici) → { hareketler: [{hareketId, parcaKodu, yeniStok}], yeniParcalar: [{parcaKodu, parcaAdi}], toplam: number }`. `toplam` KDV hariçtir ve `round2_` ile yuvarlanır.
  - Girdi: `{ firmaId, faturaNo, faturaTarihi: 'YYYY-MM-DD', satirlar: [{ parcaKodu?, yeniParca?: {parcaAdi, birim, kategori?}, miktar, birimFiyat }] }`.
  - Bir satırda `parcaKodu` ya da `yeniParca` bulunur, ikisi birden bulunamaz.
- Doğrulama sırası. İlk hatada fırlatılır, o ana kadar hiçbir şey yazılmamıştır:
  1. firma
  2. faturaNo
  3. faturaTarihi
  4. satır sayısı (1–50)
  5. her satır (parça var ve aktif / yeni ad ve birim; miktar > 0; birimFiyat > 0)
  6. yeni adların mevcut kartlarla ve birbirleriyle çakışması (`kucukHarf_(ad.trim())`)
  7. çift fatura
- Satır hatası mesajları:
  - mevcut kartla çakışma: `<N>. satır: Bu adla kayıtlı bir parça zaten var: <ParcaKodu>.`
  - istek içinde çakışma: `<N>. satır: Bu parça adı listede iki kez yazılmış.`
- Yazma sırası:
  1. `ekSutunlariHazirla_('ParcaHareketleri')`
  2. yeni kartlar: `topluEkle_('Parcalar', …)` (MinStok 0, Aktif 'Evet', Kategori yoksa '')
  3. hareketler: `topluEkle_('ParcaHareketleri', …)`, alanlar `parcaAlis` ile aynı ve `FaturaTarihi` eklenir
  4. `onbellekSil_(['parcalar'])` ve `stokOnbellekSil_()`
  5. **tek** `log_(kullanici,'topluParcaAlis','ParcaHareketleri', <ilk>+'..'+<son>, null, {FirmaID, FaturaNo, hareketler:[…], yeniParcalar:[…]})`
  6. `stokHesapla_(false)` ile yeni stoklar

- [ ] **Step 1: Write the failing tests.** Ortam: `Firmalar` sekmesinde `F-001` (Atakul) bulunur. `Parcalar` sekmesinde `P-0001 'Yağ filtresi Ford Cargo (GC466744AD)' Adet Aktif=Evet` ve `P-0002 'Eski parça' Aktif=Hayir` bulunur. `Listeler.Birim` sütununda `Adet, Set, Litre` vardır. `kullanici = {kullaniciAdi:'ofis@x'}`.
  - `atakul_faturasi`: 6 satır gönderilir. Satırlardan biri `parcaKodu:'P-0001'`, beşi `yeniParca` olur. Değerler Atakul faturasındakilerdir: 28×525, 20×750, 13×700, 28×825, 10×200, 10×225. Beklenen: `toplam === 66150`, `yeniParcalar` kodları `P-0003..P-0007`, `ParcaHareketleri` 6 ALIS satırı içerir ve hepsinde `FaturaNo='ATK2026000009615'`, `FirmaID='F-001'`, `FaturaTarihi` dolu olur. P-0001'in `yeniStok === 28` olur. Log sekmesinde tam 1 satır bulunur.
  - `cift_fatura_normal`: Önce yukarıdaki kayıt yapılır, sonra aynı firma ile `faturaNo:'atk 2026000009615'` gönderilir. Sonuç `kod==='KURAL'` olmalı ve mesaj `daha önce işlenmiş (H-000001)` içermelidir. Hareket sayısı değişmez.
  - `cift_fatura_elle_girilmis`: `ParcaHareketleri`'nde elle girilmiş `ALIS F-001 ATK1` satırı varken `faturaNo:'ATK1'` → KURAL. Aynı numara başka bir firmayla (`F-002`) girilirse kabul edilir.
  - `ayni_ad_turkce_harf`: `yeniParca.parcaAdi:'YAĞ FİLTRESİ FORD CARGO (GC466744AD)'` → `alan==='satir:1'`, mesaj `1. satır: Bu adla kayıtlı bir parça zaten var: P-0001.`
  - `istek_icinde_ayni_ad`: 2. ve 3. satır aynı yeni adı taşır → `alan==='satir:3'`.
  - `hata_hicbir_sey_yazmaz`: 4 satırdan 4.'sü `parcaKodu:'P-0002'` (pasif) olur → `alan==='satir:4'`, mesaj `4. satır: Bu parça kullanımdan kaldırılmış.` olur. `Parcalar`, `ParcaHareketleri` ve `Log` sekmelerinin satır sayıları değişmez.
  - `gecersiz_degerler`: miktar 0 → `satir:N` ve `sıfırdan büyük`. Birim `Koli` (listede yok) → `satir:N`. 51 satır → DOGRULAMA. Boş satır dizisi → DOGRULAMA. Firma `F-999` → BULUNAMADI. Fatura tarihi yarın → DOGRULAMA `Fatura tarihi geçersiz.`. Fatura no boş → DOGRULAMA.
  - `ikisi_birden`: Satırda hem `parcaKodu` hem `yeniParca` varsa → `satir:1` DOGRULAMA.
- [ ] **Step 2: Run** `node --test test/birim/` → FAIL (`topluParcaAlis is not defined`).
- [ ] **Step 3: Implement** `topluParcaAlis(veri, kullanici)` in `servis/TopluAlis.gs`. Satır doğrulamasında `metin_`/`sayi_` hataları `try/catch` ile yakalanır ve `ktHata_(e.kod, N + '. satır: ' + e.mesaj, 'satir:' + N)` olarak yeniden fırlatılır. `islemTablosu_` kaydı, `SURUM_SERVIS` ve `api.js` değişiklikleri de bu adımda yapılır.
- [ ] **Step 4: Run** `node --test test/birim/` → hepsi PASS.
- [ ] **Step 5: Commit** – `feat(servis): topluParcaAlis – faturanın bütün kalemleri tek işlemde`

### Task 4: ön yüz saf yardımcıları – `docs/js/toplu.js`

**Files:**
- Create: `docs/js/toplu.js` (desen `bicim.js` ile aynı: `(function(kok){…})(typeof window!=='undefined'?window:globalThis)` → `kok.KT_TOPLU`)
- Test: `test/birim/toplu-on.test.js` (`bicim.js` ve `toplu.js` dosyaları `vm` ile yüklenir)

**Interfaces:**
- Consumes: `KT_BICIM.sayiAyristir`.
- Produces `window.KT_TOPLU`:
  - `sayiOku(metin) → number|null|NaN`. Önce sondaki birim sözcükleri atılır (`/\s*[A-Za-zÇĞİÖŞÜçğıöşü.]+\.?\s*$/`, ör. "28 Adet", "10 Ad.", "5 Lt"), sonra `sayiAyristir` çağrılır.
  - `yapistirAyristir(metin) → Array<{parca: string, miktar: number|null, birimFiyat: number|null}>`. Satırlar `\r?\n`, sütunlar `\t` ile ayrılır. Sütun sırası Parça, Miktar, Birim fiyat. Tamamen boş satırlar atılır.
  - `satirDurumu({parca, miktar, birimFiyat}) → 'bos'|'eksik'|'gecersiz'|'tamam'`. `parca` boş olmayan metindir. Sayılar `sayiOku` sonucudur.
    - `bos`: üçü de boş
    - `eksik`: biri dolu, biri boş
    - `gecersiz`: NaN ya da ≤ 0
  - `istekHazirla(ust: {firmaId, faturaNo, faturaTarihi}, satirlar: Array<{parcaKodu?, yeniParca?, miktar, birimFiyat}>) → veri`. `bos` satırlar atılır. Gövde Görev 3 girdisiyle birebir aynıdır.
  - `toplam(satirlar) → number`. Yalnızca `tamam` satırlar toplanır, `round2`.

- [ ] **Step 1: Write the failing tests:**
  - `yapistir_birimli_ve_tr_sayi`: `"YAKIT FİLTRESİ MOTOR ÜSTÜ\t28 Adet\t525,0000 TL\nKURUTUCU FİLTRE E.M.\t13\t1.234,50\n\n"` → `[{parca:'YAKIT FİLTRESİ MOTOR ÜSTÜ',miktar:28,birimFiyat:525},{parca:'KURUTUCU FİLTRE E.M.',miktar:13,birimFiyat:1234.5}]`
  - `satir_durumu`: `{parca:'',miktar:null,birimFiyat:null}`→`bos`; `{parca:'X',miktar:null,birimFiyat:5}`→`eksik`; `{parca:'X',miktar:0,birimFiyat:5}`→`gecersiz`; `{parca:'X',miktar:2,birimFiyat:5}`→`tamam`
  - `istek_hazirla_bos_satirlari_atar`: 3 satırdan biri boş → `satirlar.length===2`. Üst alanlar aynen taşınır.
  - `toplam_atakul`: Atakul'un 6 satırı → `66150`.
- [ ] **Step 2: Run** `node --test test/birim/` → FAIL.
- [ ] **Step 3: Implement** `docs/js/toplu.js`.
- [ ] **Step 4: Run** `node --test test/birim/` → hepsi PASS.
- [ ] **Step 5: Commit** – `feat(on): toplu alış yardımcıları (yapıştırma, satır durumu, istek)`

### Task 5: "Toplu Parça Alışı" ekranı

**Files:**
- Modify: `docs/js/ekranlar.js`
  - `aramaliSecim` fonksiyonuna 4. isteğe bağlı parametre `secenek = { serbest: false, eslestir: null }` eklenir.
    - `serbest:true` iken blur yazılan metni silmez.
    - `eslestir(metin) → secenek|null` dönüş değeri doluysa o seçenek seçilir.
    - Dönen nesneye `metin: () => input.value.trim()` ve `metinAyarla(m)` eklenir.
    - Mevcut çağıranların davranışı değişmez.
  - Yeni `function topluParcaAlis(kap)` "Parça Alışı" bölümünün altına eklenir ve `KT_EKRAN`'a eklenir.
  - Ana menüde `kutucuk('#/parca/toplu', 'paket', 'Toplu Parça Alışı', 'Bir faturanın bütün kalemleri')` Parça Alışı'nın hemen arkasına konur.
- Modify: `docs/js/app.js`
  - rota `[/^\/parca\/toplu$/, E.topluParcaAlis, ['Ofis','Yonetici']]`
  - yan menüde `['#/parca/toplu','Toplu Parça Alışı']`, Parça Alışı'nın arkasına
- Modify: `docs/index.html` (`<script src="./js/toplu.js">` `ekranlar.js`'ten önce), `docs/sw.js` (`SURUM='1.9.0'`, KABUK'a `'./js/toplu.js'`), `docs/config.js` (`SURUM:'1.9.0'`)
- Modify: `docs/css/app.css` (toplu tablo; 640px altında satırlar kart düzenine döner; `.satir-hata` vurgusu; "★ yeni kart" rozeti mevcut `rozet` biçimiyle)

**Interfaces:**
- Consumes: `KT_TOPLU.*` (Görev 4), `API().cagir('topluParcaAlis', veri, {istekId})` (Görev 3 dönüşü), `veri().parcalar`, `veri().firmalar`, `veri().listeler.Birim`.
- Davranış (tasarım 7.2):
  - Üstte Firma (`aramaliSecim(firmaSecenekleri())` + `#/firma/yeni` bağlantısı), Fatura no ve Fatura tarihi (varsayılan `B.bugun()`) bulunur.
  - Ekran 3 satırla açılır. "+ Satır ekle" düğmesi vardır. Son satırın birim fiyat alanında Enter'a basılınca yeni satır eklenir. Satır ✕ ile silinir.
  - Satırdaki parça seçimi `serbest:true` ile çalışır. `eslestir` metni şu sırayla mevcut kartlarla karşılaştırır: `parcaKodu` tam eşleşmesi, sonra `kucukHarf` + kırpılmış `parcaAdi` tam eşleşmesi.
  - Seçim yoksa ve metin doluysa satırda "★ yeni kart" rozeti, Birim seçimi (varsayılan `Adet`, listede yoksa ilk öğe) ve Kategori alanı görünür.
  - Tutar her girişte `miktar × birimFiyat` olarak güncellenir. Altta kalem sayısı ve `KT_TOPLU.toplam` gösterilir.
  - Parça kutusuna `\t` veya `\n` içeren metin yapıştırılırsa `preventDefault` çalışır ve `yapistirAyristir` sonucu o satırdan başlayarak dağıtılır. Gerekirse satır eklenir.
  - "Stoğa işle": `eksik`/`gecersiz` satırlar `.satir-hata` ile işaretlenir ve gönderim yapılmaz. Hepsi `bos` ise "En az bir kalem girin." gösterilir.
  - Servis hatasında `alan` `satir:N` ise, gönderilen N. satır (boşlar atıldıktan sonraki sıra) vurgulanır ve odağa alınır. Bu yüzden gönderim sırasında gönderilen satır → ekran satırı eşlemesi tutulur.
  - Başarıda: "N kalem stoğa işlendi" ve yeni kart varsa "· K yeni parça kartı açıldı (P-…, …)". Ardından her kalemin yeni stoğu, `APP().verileriYenile()` çağrısı ve "Yeni fatura gir" (ekranı sıfırlar) ile "Stoğa git" (`#/stok`) düğmeleri gelir.

- [ ] **Step 1: Run** `node --test test/birim/` → mevcut testler PASS (başlangıç noktası).
- [ ] **Step 2: Implement** yukarıdaki değişiklikleri yap.
- [ ] **Step 3: Sözdizimi denetimi:** `node --check docs/js/ekranlar.js; node --check docs/js/app.js; node --check docs/js/toplu.js; node --check docs/sw.js` → çıktı yok.
- [ ] **Step 4: Tarayıcıda elle doğrulama.** `docs/` yerel sunucuda (`http://localhost:8795`) açılır, `SERVIS_URL` test dağıtımını gösterir. Yönetici ile giriş yapılır, sonra:
  1. Menüde ve ana sayfada "Toplu Parça Alışı" görünür. Kademe Sorumlusu rolünde görünmez.
  2. Atakul faturasının 6 satırı Excel'den yapıştırılır → 6 satır dolar, toplam 66.150,00 TL gösterilir.
  3. Bir satıra mevcut kart adı farklı harflerle yazılır → mevcut kart seçilir, "★ yeni kart" görünmez (Review Focus 1).
  4. Bir satırın miktarı silinir → "Stoğa işle" o satırı kırmızı işaretler, istek gitmez.
  5. Kaydedilir → başarı kutusu açılır. Stok ekranında 6 kalem görünür. E-Tabloda 6 ALIS satırı, `FaturaTarihi` dolu, Log'da 1 satır bulunur.
  6. Aynı fatura tekrar girilir → "daha önce işlenmiş" mesajı görünür.
  7. Telefon genişliğinde (≤640px) satırlar kart düzeninde görünür ve kullanılabilir.
- [ ] **Step 5: Commit** – `feat(on): Toplu Parça Alışı ekranı (1.9.0)`

### Task 6: Belgeler ve dağıtım

**Files:**
- Modify: `test/TESTLER.md`. Yeni bölüm "Toplu Parça Alışı" eklenir, testler TA01–TA07 olarak numaralanır. Görev 5 adım 4'teki 7 kontrol mevcut tablo biçiminde yazılır.
- Modify: `docs/kilavuz.html`. "Parça Alışı" bölümünün arkasına kısa bir "Toplu Parça Alışı" bölümü eklenir: ne işe yarar, satır doldurma, yapıştırma, yeni kart, aynı faturayı tekrar girme uyarısı. Ekran görüntüsü yoktur, metin yeterlidir.
- Modify: `KURULUM.md`. 51. satırdaki yapıştırılacak dosyalar listesine `TopluAlis` eklenir. "Güncelleme" bölümüne şu not eklenir: "1.1.0: `TopluAlis.gs` ekleyin, `Veri.gs`, `Kod.gs` güncelleyin, sonra Kademe → Kurulum'u bir kez çalıştırın (ParcaHareketleri'ne FaturaTarihi sütunu eklenir), Dağıtımları yönet → Yeni sürüm."

- [ ] **Step 1: Implement** belge değişikliklerini yap.
- [ ] **Step 2: Run** `node --test test/birim/` → hepsi PASS. `git diff --stat` yalnızca beklenen dosyaları göstermeli.
- [ ] **Step 3: Commit** – `docs: Toplu Parça Alışı kılavuz, kabul testleri, kurulum notu`
- [ ] **Step 4: Proje sahibine dağıtım adımlarını ver.** Bu adımlar elle yapılır, çünkü Apps Script editörüne yapıştırma ve GitHub Pages'e push gerekir.
  1. Değişen `.gs` dosyalarını editöre yapıştır.
  2. Kurulum'u çalıştır.
  3. Yeni sürümü dağıt.
  4. `docs/` için push yap.
