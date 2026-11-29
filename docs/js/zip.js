// zip.js – tarayıcıda ZIP dosyası oluşturur (arşiv indirme için). Dış kütüphane yok.
// Sıkıştırma yapılmaz ("store"): fotoğraf ve PDF zaten sıkıştırılmıştır; CSV'ler küçüktür.
// Türkçe klasör/dosya adları için UTF-8 bayrağı (bit 11) ve Info-ZIP Unicode Path alanı (0x7075) yazılır;
// böylece Windows "Tümünü ayıkla", 7-Zip ve macOS adları doğru gösterir.
(function () {
  'use strict';

  const CRC_TABLO = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bayt) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bayt.length; i++) c = CRC_TABLO[(c ^ bayt[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /** Tarihi ZIP'in kullandığı DOS biçimine çevirir. */
  function dosZamani(d) {
    const zaman = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
    const tarih = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { zaman, tarih };
  }

  const kodla = (s) => new TextEncoder().encode(s);

  /**
   * dosyalar: [{ ad: 'klasör/alt klasör/dosya.txt', veri: Uint8Array | string }]
   * Döner: Blob (application/zip)
   */
  function olustur(dosyalar) {
    const parcalar = [];
    const merkez = [];
    let konum = 0;
    const { zaman, tarih } = dosZamani(new Date());

    for (const d of dosyalar) {
      const veri = typeof d.veri === 'string' ? kodla(d.veri) : d.veri;
      const ad = kodla(d.ad);
      const crc = crc32(veri);
      // Info-ZIP Unicode Path ek alanı: sürüm 1 + adın CRC'si + UTF-8 ad
      const ek = new Uint8Array(4 + 5 + ad.length);
      const ev = new DataView(ek.buffer);
      ev.setUint16(0, 0x7075, true); ev.setUint16(2, 5 + ad.length, true);
      ek[4] = 1; ev.setUint32(5, crc32(ad), true); ek.set(ad, 9);

      const yerel = new Uint8Array(30 + ad.length + ek.length);
      const y = new DataView(yerel.buffer);
      y.setUint32(0, 0x04034b50, true);   // yerel dosya başlığı
      y.setUint16(4, 20, true);           // gereken sürüm
      y.setUint16(6, 0x0800, true);       // bayrak: adlar UTF-8
      y.setUint16(8, 0, true);            // sıkıştırma yok
      y.setUint16(10, zaman, true); y.setUint16(12, tarih, true);
      y.setUint32(14, crc, true);
      y.setUint32(18, veri.length, true); y.setUint32(22, veri.length, true);
      y.setUint16(26, ad.length, true); y.setUint16(28, ek.length, true);
      yerel.set(ad, 30); yerel.set(ek, 30 + ad.length);
      parcalar.push(yerel, veri);

      const m = new Uint8Array(46 + ad.length + ek.length);
      const mv = new DataView(m.buffer);
      mv.setUint32(0, 0x02014b50, true);  // merkezi dizin kaydı
      mv.setUint16(4, 0x031E, true);      // yapan: Unix, sürüm 3.0 (izinler için)
      mv.setUint16(6, 20, true);
      mv.setUint16(8, 0x0800, true);
      mv.setUint16(10, 0, true);
      mv.setUint16(12, zaman, true); mv.setUint16(14, tarih, true);
      mv.setUint32(16, crc, true);
      mv.setUint32(20, veri.length, true); mv.setUint32(24, veri.length, true);
      mv.setUint16(28, ad.length, true); mv.setUint16(30, ek.length, true);
      mv.setUint16(32, 0, true); mv.setUint16(34, 0, true); mv.setUint16(36, 0, true);
      mv.setUint32(38, (0o100644 << 16) >>> 0, true); // normal dosya, okunur
      mv.setUint32(42, konum, true);
      m.set(ad, 46); m.set(ek, 46 + ad.length);
      merkez.push(m);

      konum += yerel.length + veri.length;
    }

    const merkezBoyu = merkez.reduce((t, m) => t + m.length, 0);
    const son = new Uint8Array(22);
    const s = new DataView(son.buffer);
    s.setUint32(0, 0x06054b50, true);     // merkezi dizin sonu
    s.setUint16(8, dosyalar.length, true); s.setUint16(10, dosyalar.length, true);
    s.setUint32(12, merkezBoyu, true); s.setUint32(16, konum, true);
    return new Blob([...parcalar, ...merkez, son], { type: 'application/zip' });
  }

  window.KT_ZIP = { olustur, crc32 };
})();
