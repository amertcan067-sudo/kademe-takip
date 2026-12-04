// api.js – servis çağrısı (tek nokta), token, istekId, hata eşleme
(function () {
  'use strict';

  const TOKEN_ANAHTARI = 'kt_token';
  const ZAMAN_ASIMI_MS = 30000;

  // Yazma yapan işlemler: her istek bir istekId taşır (tekrar önleme, Bölüm 5.4).
  const YAZMA_ISLEMLERI = new Set([
    'aracEkle', 'aracGuncelle', 'sayacKaydet', 'yakitKaydet', 'isEmriAc', 'isEmriGuncelle',
    'iscilikEkle', 'parcaEkle', 'firmaEkle', 'parcaAlis', 'parcaCikis', 'disServiseGonder',
    'disServisDonus', 'faturaGir', 'faturaDosyasiEkle', 'isEmriKapat', 'topluParcaAlis', 'kayitSil', 'isEmriSil'
  ]);

  // Ön yüzde sabit gösterilen mesajlar (Bölüm 5.3). Diğer kodlarda servis mesajı gösterilir.
  const SABIT_MESAJLAR = {
    OTURUM_YOK: 'Oturum süresi doldu',
    KILITLI: '15 dakika sonra tekrar deneyin',
    MESGUL: 'Sistem meşgul, tekrar deneyin',
    SUNUCU: 'Beklenmeyen bir hata oluştu'
  };

  function tokenAl() {
    try { return localStorage.getItem(TOKEN_ANAHTARI); } catch (e) { return null; }
  }
  function tokenKaydet(t) {
    try { localStorage.setItem(TOKEN_ANAHTARI, t); } catch (e) { /* özel gezinme vb. */ }
  }
  function tokenSil() {
    try { localStorage.removeItem(TOKEN_ANAHTARI); } catch (e) { /* yok say */ }
  }

  /** Yeni istek kimliği (crypto.randomUUID; eski tarayıcılar için yedek). */
  function yeniId() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  function hata(kod, mesaj, alan) {
    return { kod, mesaj, alan: alan || null };
  }

  /**
   * Servisi çağırır. Başarıda veri'yi döner; hatada {kod, mesaj, alan} fırlatır.
   * secenek.istekId: aynı formun tekrar gönderiminde aynı kimlik kullanılır (çift kayıt olmaz).
   * ONAY_GEREKLI gelirse onay penceresi açılır; onaylanırsa veri.onay=true ve YENİ istekId ile tekrar gönderilir.
   */
  async function cagir(islem, veri, secenek) {
    veri = veri || {};
    secenek = secenek || {};
    const url = window.KT_CONFIG && window.KT_CONFIG.SERVIS_URL;
    // https zorunlu; yalnızca bilgisayarda deneme için http://localhost kabul edilir.
    if (!url || !/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(url)) {
      throw hata('AYAR', 'Servis adresi ayarlanmamış (config.js içindeki SERVIS_URL).');
    }
    if (!navigator.onLine) throw hata('BAGLANTI', 'İnternet bağlantısı yok.');

    const govde = { islem, veri };
    if (islem !== 'giris') govde.token = tokenAl();
    if (YAZMA_ISLEMLERI.has(islem)) govde.istekId = secenek.istekId || yeniId();

    const denetci = new AbortController();
    const zamanlayici = setTimeout(() => denetci.abort(), ZAMAN_ASIMI_MS);
    let cevap;
    try {
      // text/plain: application/json tarayıcının ön isteğine (CORS preflight) yol açar; Apps Script desteklemez.
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(govde),
        signal: denetci.signal
      });
      cevap = await r.json();
    } catch (e) {
      if (e && e.name === 'AbortError') throw hata('ZAMAN_ASIMI', 'Bağlantı zaman aşımına uğradı');
      throw hata('BAGLANTI', navigator.onLine ? 'Sunucuya ulaşılamadı. Tekrar deneyin.' : 'İnternet bağlantısı yok.');
    } finally {
      clearTimeout(zamanlayici);
    }

    if (cevap && cevap.ok) {
      // Yazma cevabındaki değişen kayıtlar yerel veriye işlenir (bütün veri yeniden indirilmez).
      const v = cevap.veri;
      if (v && typeof v === 'object' && v._degisen && window.KT_APP && window.KT_APP.degisenUygula) {
        try { window.KT_APP.degisenUygula(v._degisen); } catch (e) { console.error(e); }
      }
      return v;
    }

    const h = (cevap && cevap.hata) || { kod: 'SUNUCU' };
    const mesaj = SABIT_MESAJLAR[h.kod] || h.mesaj || SABIT_MESAJLAR.SUNUCU;

    if (h.kod === 'OTURUM_YOK') {
      tokenSil();
      if (window.KT_APP) window.KT_APP.oturumBitti();
    }

    if (h.kod === 'ONAY_GEREKLI' && !secenek.onaysiz) {
      const onay = await window.KT_UI.onayIste(h.mesaj, 'Evet, doğru', 'Vazgeç');
      if (!onay) throw hata('IPTAL', '');
      return cagir(islem, Object.assign({}, veri, { onay: true }), Object.assign({}, secenek, { istekId: yeniId() }));
    }

    throw hata(h.kod, mesaj, h.alan);
  }

  window.KT_API = { cagir, yeniId, tokenAl, tokenKaydet, tokenSil };
})();
