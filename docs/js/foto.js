// foto.js – görsel sıkıştırma (uzun kenar ≤ 1600 px, JPEG 0.75), PDF okuma, base64 dönüşümleri
(function () {
  'use strict';

  const UZUN_KENAR = 1600;
  const KALITE = 0.75;
  const EN_BUYUK = 10 * 1024 * 1024;
  const UYGUN_DEGIL = 'Dosya türü veya boyutu uygun değil.';

  function blobBase64(blob) {
    return new Promise((coz, reddet) => {
      const r = new FileReader();
      r.onload = () => coz(String(r.result).split(',')[1] || ''); // data: öneki olmadan
      r.onerror = () => reddet(r.error);
      r.readAsDataURL(blob);
    });
  }

  async function gorselAc(dosya) {
    // EXIF yönü: createImageBitmap(file, {imageOrientation: 'from-image'}); desteklenmiyorsa Image.
    if (window.createImageBitmap) {
      try {
        return await createImageBitmap(dosya, { imageOrientation: 'from-image' });
      } catch (e) { /* Image ile devam */ }
    }
    return new Promise((coz, reddet) => {
      const url = URL.createObjectURL(dosya);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); coz(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reddet(new Error('Görsel açılamadı')); };
      img.src = url;
    });
  }

  /** Görseli küçültüp JPEG yapar. Döner: {ad, mime, base64, onizleme(blob URL)} */
  async function gorselSikistir(dosya) {
    if (!dosya || !/^image\//.test(dosya.type || 'image/')) throw new Error(UYGUN_DEGIL);
    let kaynak;
    try {
      kaynak = await gorselAc(dosya);
    } catch (e) {
      throw new Error(UYGUN_DEGIL);
    }
    const g = kaynak.width;
    const y = kaynak.height;
    const oran = Math.min(1, UZUN_KENAR / Math.max(g, y));
    const tuval = document.createElement('canvas');
    tuval.width = Math.max(1, Math.round(g * oran));
    tuval.height = Math.max(1, Math.round(y * oran));
    const ctx = tuval.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, tuval.width, tuval.height);
    ctx.drawImage(kaynak, 0, 0, tuval.width, tuval.height);
    if (kaynak.close) kaynak.close();
    const blob = await new Promise((coz) => tuval.toBlob(coz, 'image/jpeg', KALITE));
    if (!blob || blob.size > EN_BUYUK) throw new Error(UYGUN_DEGIL);
    const ad = (dosya.name || 'foto').replace(/\.[^.]+$/, '') + '.jpg';
    return { ad, mime: 'image/jpeg', base64: await blobBase64(blob), onizleme: URL.createObjectURL(blob) };
  }

  /** Fatura dosyası: PDF olduğu gibi (≤10 MB), görsel ise sıkıştırılır. */
  async function belgeHazirla(dosya) {
    if (!dosya) return null;
    if (dosya.type === 'application/pdf' || /\.pdf$/i.test(dosya.name || '')) {
      if (dosya.size > EN_BUYUK) throw new Error(UYGUN_DEGIL);
      return { ad: dosya.name || 'fatura.pdf', mime: 'application/pdf', base64: await blobBase64(dosya) };
    }
    if (/^image\//.test(dosya.type)) return gorselSikistir(dosya);
    throw new Error(UYGUN_DEGIL);
  }

  /** base64 → Blob */
  function base64Blob(b64, mime) {
    const ikili = atob(b64);
    const dizi = new Uint8Array(ikili.length);
    for (let i = 0; i < ikili.length; i++) dizi[i] = ikili.charCodeAt(i);
    return new Blob([dizi], { type: mime });
  }

  window.KT_FOTO = { gorselSikistir, belgeHazirla, base64Blob };
})();
