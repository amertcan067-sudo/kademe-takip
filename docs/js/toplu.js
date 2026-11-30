// toplu.js – Toplu Parça Alışı ekranının saf yardımcıları (DOM yok; Node'da test edilir)
(function (kok) {
  'use strict';

  const B = kok.KT_BICIM;
  const HARF = 'A-Za-zÇĞİÖŞÜçğıöşü';
  const SONDAKI_BIRIM = new RegExp('\\s*[' + HARF + '][' + HARF + '.]*\\s*$');

  /** '28 Adet' → 28, '10 Ad.' → 10, '1.234,50 TL' → 1234.5. Boşsa null, çözülemezse NaN. */
  function sayiOku(metin) {
    if (metin === null || metin === undefined) return null;
    if (typeof metin === 'number') return metin;
    let s = String(metin).trim();
    if (s === '') return null;
    if (/^-?\d/.test(s)) s = s.replace(SONDAKI_BIRIM, '');
    return B.sayiAyristir(s);
  }

  /**
   * Excel/E-Tablo'dan kopyalanan metin → satırlar. Sütun sırası: Parça, Miktar, Birim fiyat.
   * Tamamen boş satırlar atılır.
   */
  function yapistirAyristir(metin) {
    return String(metin || '')
      .split(/\r?\n/)
      .map((satir) => satir.split('\t'))
      .filter((h) => h.some((x) => x.trim() !== ''))
      .map((h) => ({
        parca: (h[0] || '').trim(),
        miktar: sayiOku(h[1]),
        birimFiyat: sayiOku(h[2])
      }));
  }

  function bosMu(v) {
    return v === null || v === undefined || v === '';
  }

  /** {parca: metin, miktar, birimFiyat} → 'bos' | 'eksik' | 'gecersiz' | 'tamam' */
  function satirDurumu(s) {
    const parca = String(s.parca || '').trim();
    const alanlar = [parca === '' ? null : parca, s.miktar, s.birimFiyat];
    const dolu = alanlar.filter((v) => !bosMu(v)).length;
    if (dolu === 0) return 'bos';
    if (dolu < 3) return 'eksik';
    const gecerli = (n) => typeof n === 'number' && isFinite(n) && n > 0;
    return gecerli(s.miktar) && gecerli(s.birimFiyat) ? 'tamam' : 'gecersiz';
  }

  function satirParcaMetni(s) {
    if (s.parcaKodu) return s.parcaKodu;
    if (s.yeniParca) return s.yeniParca.parcaAdi || '';
    return '';
  }

  /** Servis isteği (topluParcaAlis). 'bos' satırlar atılır; sıra korunur. */
  function istekHazirla(ust, satirlar) {
    return {
      firmaId: ust.firmaId,
      faturaNo: ust.faturaNo,
      faturaTarihi: ust.faturaTarihi,
      satirlar: satirlar
        .filter((s) => satirDurumu({ parca: satirParcaMetni(s), miktar: s.miktar, birimFiyat: s.birimFiyat }) !== 'bos')
        .map((s) => {
          const o = s.parcaKodu ? { parcaKodu: s.parcaKodu } : { yeniParca: s.yeniParca };
          o.miktar = s.miktar;
          o.birimFiyat = s.birimFiyat;
          return o;
        })
    };
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  /** Yalnızca 'tamam' satırların KDV hariç toplamı. */
  function toplam(satirlar) {
    return round2(satirlar
      .filter((s) => satirDurumu(s) === 'tamam')
      .reduce((t, s) => t + round2(s.miktar * s.birimFiyat), 0));
  }

  const sayiBicim6 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 6 });

  /** Kutuya yazılacak sayı: hassasiyet korunur (12.3456 → '12,3456'; yapıştırmada yuvarlama olmasın). */
  function sayiMetni(n) {
    return typeof n === 'number' && isFinite(n) ? sayiBicim6.format(n) : '';
  }

  /**
   * İstek kimliği (çift kayıt önleme). Aynı gövde tekrar gönderilirse (ör. zaman aşımından sonra)
   * aynı kimlik kullanılır; gövde değiştiyse yeni kimlik alınır. Aksi halde sunucu ilk isteğin
   * saklanan cevabını döndürür ve düzeltmeler sessizce kaybolur.
   * durum: {id, govde(JSON metni|null)} → yeni durum
   */
  function kimlikSec(durum, govde, yeniId) {
    const metin = JSON.stringify(govde);
    return durum && durum.govde === metin ? durum : { id: yeniId(), govde: metin };
  }

  kok.KT_TOPLU = { sayiOku, sayiMetni, yapistirAyristir, satirDurumu, istekHazirla, toplam, round2, kimlikSec };
})(typeof window !== 'undefined' ? window : globalThis);
