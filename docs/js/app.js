// app.js – yönlendirme (#/...), oturum durumu, menü, kurulum düğmesi, sürüm güncelleme şeridi
(function () {
  'use strict';

  const E = window.KT_EKRAN;
  const UI = window.KT_UI;
  const API = window.KT_API;
  const h = UI.h;

  const IOS_KART_ANAHTARI = 'kt_ios_kart_kapali';

  // Rotalar: [desen, ekran, roller(boş: herkes), açık(giriş gerekmez)]
  const ROTALAR = [
    [/^\/giris$/, E.giris, null, true],
    [/^\/ana$/, E.ana],
    [/^\/sayac$/, E.sayac],
    [/^\/yakit$/, E.yakit],
    [/^\/isemri\/yeni$/, E.isEmriYeni],
    [/^\/isemri\/liste$/, E.isEmriListe],
    [/^\/isemri\/([^/]+)$/, E.isEmriDetay],
    [/^\/araclar$/, E.araclar],
    [/^\/arac\/yeni$/, E.aracYeni],
    [/^\/arac\/([^/]+)$/, E.aracDetay],
    [/^\/stok$/, E.stok, ['Ofis', 'Yonetici']],
    [/^\/parca\/yeni$/, E.parcaYeni, ['Ofis', 'Yonetici']],
    [/^\/parca\/alis$/, E.parcaAlis, ['Ofis', 'Yonetici']],
    [/^\/firma\/yeni$/, E.firmaYeni, ['Ofis', 'Yonetici']],
    [/^\/faturalar$/, E.faturalar, ['Ofis', 'Yonetici']]
  ];

  const app = {
    durum: null, // baslangicVerisi cevabı
    kurulumOlayi: null
  };

  /* ---------------- Oturum ---------------- */

  // Son başlangıç verisi cihazda saklanır: uygulama açılınca ekran beklemeden çizilir,
  // güncel veri arka planda gelir. Çıkışta ve oturum bitince silinir.
  const VERI_ANAHTARI = 'kt_veri';

  function veriKaydet(v) {
    try { localStorage.setItem(VERI_ANAHTARI, JSON.stringify(v)); } catch (e) { /* yer yoksa önemli değil */ }
  }
  function veriOku() {
    try { return JSON.parse(localStorage.getItem(VERI_ANAHTARI) || 'null'); } catch (e) { return null; }
  }
  function veriSil() {
    try { localStorage.removeItem(VERI_ANAHTARI); } catch (e) { /* yok say */ }
  }

  async function baslangicYukle() {
    const v = await API.cagir('baslangicVerisi', {});
    app.durum = v;
    veriKaydet(v);
    ustCiz();
    return v;
  }

  /** Kayıttan sonra listeleri (araç, parça, stok…) tazeler. Hata olursa sessiz kalır: kayıt zaten yapılmıştır. */
  async function verileriYenile() {
    try {
      return await baslangicYukle();
    } catch (e) {
      console.error('Veriler yenilenemedi', e);
      return null;
    }
  }

  async function girisYapildi() {
    await baslangicYukle();
    if (location.hash === '#/ana') ciz();
    else location.hash = '#/ana';
  }

  function oturumBitti() {
    app.durum = null;
    API.tokenSil();
    veriSil();
    UI.bildir('Oturum süresi doldu', 'uyari');
    ustCiz();
    if (location.hash !== '#/giris') location.hash = '#/giris';
    else ciz();
  }

  async function cikisYap() {
    try { await API.cagir('cikis', {}); } catch (e) { /* çevrimdışı olabilir; yerelde yine çıkılır */ }
    API.tokenSil();
    veriSil();
    app.durum = null;
    ustCiz();
    location.hash = '#/giris';
  }

  /* ---------------- Üst çubuk ---------------- */

  function ustCiz() {
    const ust = document.getElementById('ust');
    const d = app.durum;
    if (!d || !d.kullanici) { ust.hidden = true; ust.replaceChildren(); return; }
    const oy = d.kullanici.rol === 'Ofis' || d.kullanici.rol === 'Yonetici';
    const baglantilar = [
      ['#/sayac', 'Km/Saat'], ['#/yakit', 'Yakıt'], ['#/isemri/yeni', 'İş Emri Aç'],
      ['#/isemri/liste', 'İş Emirleri'], ['#/araclar', 'Araçlar']
    ];
    if (oy) baglantilar.push(['#/parca/alis', 'Parça Alışı'], ['#/stok', 'Stok'], ['#/faturalar', 'Faturalar']);
    ust.replaceChildren(
      h('a', { class: 'marka', href: '#/ana', 'aria-label': 'Kademe Takip – ana menü' },
        h('span', { class: 'marka-isaret', 'aria-hidden': 'true' }, 'KT'), h('span', { class: 'marka-ad' }, 'Kademe Takip')),
      h('nav', { class: 'ust-menu', 'aria-label': 'Menü' },
        baglantilar.map(([href, metin]) => h('a', { href, 'aria-current': location.hash === href ? 'page' : null }, metin))),
      h('div', { class: 'ust-sag' },
        h('span', { class: 'ust-kullanici' }, window.KT_SIMGE ? window.KT_SIMGE('kisi', 18) : null, d.kullanici.adSoyad),
        h('button', { type: 'button', class: 'btn btn-kucuk btn-hayalet', onclick: cikisYap },
          window.KT_SIMGE ? window.KT_SIMGE('cikis', 18) : null, 'Çıkış')));
    ust.hidden = false;
  }

  /* ---------------- Yönlendirme ---------------- */

  let cizimNo = 0;

  function ciz() {
    const no = ++cizimNo;
    const yol = (location.hash || '#/ana').replace(/^#/, '') || '/ana';
    let rota = null;
    let param = null;
    for (const r of ROTALAR) {
      const m = r[0].exec(yol);
      if (m) { rota = r; param = m[1] !== undefined ? decodeURIComponent(m[1]) : null; break; }
    }
    if (!rota) { location.replace('#/ana'); return; }

    const girisli = !!(app.durum && app.durum.kullanici);
    if (!rota[3] && !girisli) { location.replace('#/giris'); return; }
    if (rota[3] && girisli) { location.replace('#/ana'); return; }

    const icerik = document.getElementById('icerik');
    const kap = h('div', { class: 'ekran' }); // giriş animasyonu: css/app.css .ekran
    icerik.replaceChildren(kap);

    // aktif menü bağlantısı
    document.querySelectorAll('.ust-menu a').forEach((a) => {
      if (a.getAttribute('href') === location.hash) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });

    if (rota[2] && !rota[2].includes(app.durum.kullanici.rol)) {
      kap.appendChild(h('div', { class: 'hata-kutu', role: 'alert' }, 'Bu ekran için yetkiniz yok.'));
      return;
    }
    try {
      const sonuc = rota[1](kap, param);
      if (sonuc && sonuc.catch) sonuc.catch((e) => console.error(e));
    } catch (e) {
      console.error(e);
      kap.appendChild(h('div', { class: 'hata-kutu', role: 'alert' }, 'Beklenmeyen bir hata oluştu'));
    }
    if (no === cizimNo) {
      window.scrollTo(0, 0);
      icerik.focus({ preventScroll: true });
    }
  }

  function yenidenCiz() {
    const y = window.scrollY;
    ciz();
    // Aynı ekran yenilenince kaydırma yeri korunsun (veri gelince)
    setTimeout(() => window.scrollTo(0, y), 600);
  }

  /* ---------------- Kurulum (ana ekrana ekleme) ---------------- */

  function iosMu() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function bagimsizMi() {
    return window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  }

  function kurulumBilgisi() {
    let iosKapali = false;
    try { iosKapali = localStorage.getItem(IOS_KART_ANAHTARI) === '1'; } catch (e) { /* yok say */ }
    return {
      androidDugmesi: !!app.kurulumOlayi,
      iosKarti: iosMu() && !bagimsizMi() && !iosKapali
    };
  }

  function iosKartiKapat() {
    try { localStorage.setItem(IOS_KART_ANAHTARI, '1'); } catch (e) { /* yok say */ }
  }

  async function uygulamayiYukle() {
    const olay = app.kurulumOlayi;
    if (!olay) return;
    app.kurulumOlayi = null;
    olay.prompt();
    try { await olay.userChoice; } catch (e) { /* yok say */ }
    if (location.hash === '#/ana') ciz();
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    app.kurulumOlayi = e;
    if (location.hash === '#/ana') ciz();
  });
  window.addEventListener('appinstalled', () => {
    app.kurulumOlayi = null;
  });

  /* ---------------- Service worker ve sürüm güncelleme ---------------- */

  let yenilemeIstendi = false;

  function surumSeridiGoster(bekleyen) {
    const serit = document.getElementById('surum-serit');
    serit.hidden = false;
    document.getElementById('surum-yenile').onclick = () => {
      yenilemeIstendi = true;
      bekleyen.postMessage({ tip: 'SKIP_WAITING' });
    };
  }

  function swKaydet() {
    if (!('serviceWorker' in navigator)) return;
    // İlk ziyarette (henüz service worker yokken) şerit gösterilmez ve sayfa yenilenmez.
    const oncedenKurulu = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!yenilemeIstendi) return;
      yenilemeIstendi = false;
      location.reload();
    });
    navigator.serviceWorker.register('./sw.js').then((kayit) => {
      if (kayit.waiting && oncedenKurulu) surumSeridiGoster(kayit.waiting);
      kayit.addEventListener('updatefound', () => {
        const yeni = kayit.installing;
        if (!yeni) return;
        yeni.addEventListener('statechange', () => {
          if (yeni.state === 'installed' && oncedenKurulu) surumSeridiGoster(yeni);
        });
      });
      // Uygulama öne gelince güncelleme var mı bak
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') kayit.update().catch(() => {});
      });
    }).catch((e) => console.error('Service worker kaydedilemedi', e));
  }

  /* ---------------- İnternet durumu ---------------- */

  function baglantiDurumu() {
    document.getElementById('cevrimdisi').hidden = navigator.onLine;
  }
  window.addEventListener('online', baglantiDurumu);
  window.addEventListener('offline', baglantiDurumu);

  /* ---------------- Başlangıç ---------------- */

  async function basla() {
    swKaydet();
    UI.listeAnimasyonu(document.getElementById('bildirim'), 'bildirim');
    baglantiDurumu();
    window.addEventListener('hashchange', ciz);

    const kayitli = API.tokenAl() ? veriOku() : null;
    if (kayitli && kayitli.kullanici) {
      // Hızlı açılış: son veriyle hemen çiz, güncelini arka planda al.
      app.durum = kayitli;
      ustCiz();
      if (!location.hash || location.hash === '#' || location.hash === '#/') location.replace('#/ana');
      ciz();
      baslangicYukle()
        .then(() => { if (location.hash === '#/ana') ciz(); })
        .catch((e) => console.error('Veriler yenilenemedi', e)); // OTURUM_YOK ise api.js girişe döndürür
      return;
    }
    if (API.tokenAl()) {
      try {
        await baslangicYukle();
      } catch (e) {
        if (e.kod !== 'OTURUM_YOK') {
          // Bağlantı yok vb.: veri gerektiren ekranlar çalışmaz; tekrar deneme düğmesi göster.
          const icerik = document.getElementById('icerik');
          icerik.replaceChildren(h('div', { class: 'giris-kutu' },
            h('h1', null, 'Kademe Takip'),
            h('div', { class: 'hata-kutu', role: 'alert' }, e.mesaj || 'Sunucuya ulaşılamadı.'),
            h('button', { type: 'button', class: 'btn btn-birincil', onclick: () => location.reload() }, 'Tekrar dene')));
          return;
        }
      }
    }
    if (!location.hash || location.hash === '#' || location.hash === '#/') location.replace('#/ana');
    ciz();
  }

  window.KT_APP = Object.assign(app, {
    verileriYenile, girisYapildi, oturumBitti, yenidenCiz, kurulumBilgisi, iosKartiKapat, uygulamayiYukle
  });

  basla();
})();
