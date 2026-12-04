/**
 * TopluAlis.gs – Toplu parça alışı (proje sahibinin isteğiyle eklendi).
 * Bir faturanın bütün kalemleri tek işlemde ParcaHareketleri'ne ALIS olarak yazılır;
 * kartı olmayan parçaların kartı aynı işlemde açılır.
 * Tasarım: tasarim/2026-11-30-toplu-parca-alisi-tasarim.md
 *
 * Kural: bütün doğrulama YAZMADAN ÖNCE yapılır; her sekmeye tek yazma (topluEkle_) yapılır.
 */

var TOPLU_EN_FAZLA_SATIR = 50;

/**
 * veri: { firmaId, faturaNo, faturaTarihi: 'YYYY-MM-DD',
 *         satirlar: [ { parcaKodu } | { yeniParca: {parcaAdi, birim, kategori?} }, miktar, birimFiyat ] }
 * Döner: { hareketler: [{hareketId, parcaKodu, yeniStok}], yeniParcalar: [{parcaKodu, parcaAdi}], toplam }
 */
function topluParcaAlis(veri, kullanici) {
  // 1) Firma
  var firma = bul_('Firmalar', 'FirmaID', String(veri.firmaId || '').trim().toUpperCase());
  if (!firma) throw ktHata_('BULUNAMADI', 'Firma bulunamadı.', 'firmaId');
  var firmaId = String(firma.FirmaID).trim();

  // 2) Fatura no, 3) fatura tarihi
  var faturaNo = metin_(veri, 'faturaNo', true);
  if (!dolu_(veri, 'faturaTarihi')) throw ktHata_('DOGRULAMA', 'Fatura tarihi boş bırakılamaz.', 'faturaTarihi');
  var faturaTarihi = tarihAyristir_(veri.faturaTarihi, 'faturaTarihi', 'Fatura tarihi');
  if (faturaTarihi.getTime() > bugun_().getTime()) throw ktHata_('DOGRULAMA', 'Fatura tarihi geçersiz.', 'faturaTarihi');

  // Çift fatura: aynı firma + aynı fatura no (boşluksuz, büyük harf) ile ALIS varsa red.
  // Satırlardan ÖNCE denetlenir: aynı fatura tekrar girilirse asıl sorun budur (satırdaki
  // "bu adla parça var" hataları ikinci kayıtta doğal olarak çıkar ve yanıltır).
  var normal = faturaNoNormal_(faturaNo);
  oku_('ParcaHareketleri', ['HareketID', 'Tur', 'FirmaID', 'FaturaNo']).forEach(function (h) {
    if (String(h.Tur).trim() === 'ALIS' && String(h.FirmaID).trim() === firmaId && faturaNoNormal_(h.FaturaNo) === normal) {
      throw ktHata_('KURAL', 'Bu firmanın ' + faturaNo + ' numaralı faturası daha önce işlenmiş (' + h.HareketID + ').', 'faturaNo');
    }
  });

  // Satır sayısı
  var satirlar = Array.isArray(veri.satirlar) ? veri.satirlar : [];
  if (!satirlar.length) throw ktHata_('DOGRULAMA', 'En az bir kalem girin.', 'satirlar');
  if (satirlar.length > TOPLU_EN_FAZLA_SATIR) {
    throw ktHata_('DOGRULAMA', 'Bir faturada en fazla ' + TOPLU_EN_FAZLA_SATIR + ' kalem girilebilir.', 'satirlar');
  }

  // Her satır; yeni adların mevcut kartlarla ve birbirleriyle çakışması
  var parcalar = {};
  var adlar = {};
  oku_('Parcalar', ['ParcaKodu', 'ParcaAdi', 'Aktif']).forEach(function (p) {
    var kod = String(p.ParcaKodu).trim();
    if (!kod) return;
    parcalar[kod] = p;
    adlar[kucukHarf_(String(p.ParcaAdi).trim())] = kod;
  });
  var birimler = listeler_().Birim || [];
  var istekAdlari = {};
  var hazir = satirlar.map(function (s, i) {
    var n = i + 1;
    try {
      return topluSatirDogrula_(s, parcalar, adlar, istekAdlari, birimler);
    } catch (e) {
      if (e && e.ktHata) throw ktHata_(e.kod, n + '. satır: ' + e.mesaj, 'satir:' + n);
      throw e;
    }
  });

  // ---- Yazma ----
  ekSutunlariHazirla_('ParcaHareketleri');

  var yeniler = hazir.filter(function (h) { return h.yeniParca; });
  // Yer, İLK yazmadan önce iki sayfada da açılır: kartlar yazılıp hareketler yazılamazsa yarım kayıt kalırdı.
  satirYeriAc_('Parcalar', yeniler.length);
  satirYeriAc_('ParcaHareketleri', hazir.length);
  var yeniKodlar = yeniNolar_('Parcalar', 'P-', 4, yeniler.length);
  var yeniKartlar = yeniler.map(function (h, j) {
    h.parcaKodu = yeniKodlar[j];
    return {
      ParcaKodu: h.parcaKodu,
      ParcaAdi: h.yeniParca.parcaAdi,
      Kategori: h.yeniParca.kategori,
      Birim: h.yeniParca.birim,
      MinStok: 0,
      Aktif: 'Evet'
    };
  });
  topluEkle_('Parcalar', yeniKartlar);

  var hareketIdleri = yeniNolar_('ParcaHareketleri', 'H-', 6, hazir.length);
  var simdi = new Date();
  var toplam = 0;
  var hareketler = hazir.map(function (h, j) {
    var tutar = round2_(h.miktar * h.birimFiyat);
    toplam += tutar;
    return {
      HareketID: hareketIdleri[j],
      Tarih: simdi,
      Tur: 'ALIS',
      ParcaKodu: h.parcaKodu,
      Miktar: h.miktar,
      BirimMaliyet: round2_(h.birimFiyat),
      Tutar: tutar,
      FirmaID: firmaId,
      FaturaNo: faturaNo,
      FaturaTarihi: faturaTarihi,
      Kullanici: kullanici.kullaniciAdi
    };
  });
  topluEkle_('ParcaHareketleri', hareketler);

  onbellekSil_(['parcalar']);
  stokOnbellekSil_();

  var yeniParcalar = yeniKartlar.map(function (k) { return { parcaKodu: k.ParcaKodu, parcaAdi: k.ParcaAdi }; });
  log_(kullanici, 'topluParcaAlis', 'ParcaHareketleri',
    hareketIdleri[0] + '..' + hareketIdleri[hareketIdleri.length - 1], null, {
      FirmaID: firmaId,
      FaturaNo: faturaNo,
      hareketler: hareketIdleri.join(','),
      yeniParcalar: yeniKodlar.join(',')
    });

  var stok = stokHesapla_(false);
  yeniKartlar.forEach(function (k) {
    degisen_('parcalar', 'parcaKodu', {
      parcaKodu: k.ParcaKodu, parcaAdi: k.ParcaAdi, birim: k.Birim, minStok: 0, stok: 0, ortMaliyet: 0
    });
  });
  hareketler.forEach(function (h) {
    var s = stok[h.ParcaKodu] || { stok: 0, ortMaliyet: 0 };
    degisen_('parcalar', 'parcaKodu', { parcaKodu: h.ParcaKodu, stok: s.stok, ortMaliyet: round2_(s.ortMaliyet) });
  });
  return {
    hareketler: hareketler.map(function (h) {
      return { hareketId: h.HareketID, parcaKodu: h.ParcaKodu, yeniStok: (stok[h.ParcaKodu] || { stok: 0 }).stok };
    }),
    yeniParcalar: yeniParcalar,
    toplam: round2_(toplam)
  };
}

/**
 * Tek satırı doğrular. Hatalar satır öneki olmadan fırlatılır (çağıran ekler).
 * istekAdlari: aynı istekteki yeni parça adları (küçük harf) → çakışma denetimi.
 * Döner: { parcaKodu | yeniParca:{parcaAdi, birim, kategori}, miktar, birimFiyat }
 */
function topluSatirDogrula_(s, parcalar, adlar, istekAdlari, birimler) {
  if (!s || typeof s !== 'object') throw ktHata_('DOGRULAMA', 'Satır geçersiz.');
  var kodVar = dolu_(s, 'parcaKodu');
  var yeniVar = !!(s.yeniParca && typeof s.yeniParca === 'object');
  if (kodVar && yeniVar) throw ktHata_('DOGRULAMA', 'Hem mevcut parça hem yeni parça verilemez.');
  if (!kodVar && !yeniVar) throw ktHata_('DOGRULAMA', 'Parça seçin veya yeni parça adı yazın.');

  var sonuc = {};
  if (kodVar) {
    var kod = String(s.parcaKodu).trim().toUpperCase();
    var p = parcalar[kod];
    if (!p) throw ktHata_('BULUNAMADI', 'Parça bulunamadı.');
    if (String(p.Aktif).trim() === 'Hayir') throw ktHata_('KURAL', 'Bu parça kullanımdan kaldırılmış.');
    sonuc.parcaKodu = kod;
  } else {
    var yp = s.yeniParca;
    var parcaAdi = metin_(yp, 'parcaAdi', true);
    var birim = metin_(yp, 'birim', true);
    listede_(birim, birimler, 'birim');
    var anahtar = kucukHarf_(parcaAdi);
    if (adlar[anahtar]) throw ktHata_('KURAL', 'Bu adla kayıtlı bir parça zaten var: ' + adlar[anahtar] + '.');
    if (istekAdlari[anahtar]) throw ktHata_('KURAL', 'Bu parça adı listede iki kez yazılmış.');
    istekAdlari[anahtar] = true;
    sonuc.yeniParca = { parcaAdi: parcaAdi, birim: birim, kategori: metin_(yp, 'kategori', false) };
  }
  sonuc.miktar = sayi_(s, 'miktar', true, true);
  sonuc.birimFiyat = sayi_(s, 'birimFiyat', true, true);
  return sonuc;
}
