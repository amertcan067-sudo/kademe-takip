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
    [/^\/rapor\/([^/]+)$/, E.servisRaporu], // servis raporu (proje sahibinin isteği)
    [/^\/raporlar(?:\/(.+))?$/, E.raporlar], // menüdeki Servis raporu: iş emirleri | ay sonu
    [/^\/araclar$/, E.araclar],
    [/^\/arac\/yeni$/, E.aracYeni],
    [/^\/arac\/([^/]+)$/, E.aracDetay],
    [/^\/stok$/, E.stok, ['Ofis', 'Yonetici']],
    [/^\/parca\/yeni$/, E.parcaYeni, ['Ofis', 'Yonetici']],
    [/^\/parca\/alis$/, E.parcaAlis, ['Ofis', 'Yonetici']],
    [/^\/parca\/toplu$/, E.topluParcaAlis, ['Ofis', 'Yonetici']], // toplu parça alışı (proje sahibinin isteği)
    [/^\/firma\/yeni$/, E.firmaYeni, ['Ofis', 'Yonetici']],
    [/^\/faturalar$/, E.faturalar, ['Ofis', 'Yonetici']],
    [/^\/arsiv$/, E.arsiv, ['Ofis', 'Yonetici']], // proje sahibinin isteğiyle eklendi
    [/^\/rapor-aylik(?:\/(\d{4}-\d{2}))?$/, E.aylikRapor, ['Ofis', 'Yonetici']] // aylık araç maliyet raporu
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

  // Her yerel güncellemede artar. Tam veri istenirken bir kayıt yapıldıysa gelen cevap o kaydı
  // içermeyebilir; o cevap kullanılmaz, yenisi istenir (yeni kayıt ekrandan kaybolmasın diye).
  let yerelNo = 0;

  async function baslangicYukle() {
    const no = yerelNo;
    const v = await API.cagir('baslangicVerisi', {});
    if (no !== yerelNo && app.durum) {
      verileriYenile();
      return app.durum;
    }
    const ustDegisti = !app.durum || !app.durum.kullanici || !v.kullanici ||
      app.durum.kullanici.adSoyad !== v.kullanici.adSoyad || app.durum.kullanici.rol !== v.kullanici.rol;
    app.durum = v;
    veriKaydet(v);
    if (ustDegisti) ustCiz(); // üst çubuk yalnızca ad/rol değiştiyse yeniden çizilir (açık menü kapanmasın)
    return v;
  }

  /**
   * Yazma cevabındaki "_degisen" kayıtlarını app.durum içindeki listelere işler (api.js çağırır).
   * Bütün veriyi yeniden indirmek gerekmez. Var olan kayıt YERİNDE güncellenir (ekranların elindeki
   * nesne aynı kalır); listede yoksa ve eksiksiz bir kayıtsa sona eklenir.
   */
  const DEGISEN_LISTELER = [['araclar', 'aracId', 'plaka'], ['parcalar', 'parcaKodu', 'parcaAdi'], ['firmalar', 'firmaId', 'firmaAdi']];

  function degisenUygula(dg) {
    const d = app.durum;
    if (!d || !dg || typeof dg !== 'object') return;
    const maliyetGorur = d.kullanici && (d.kullanici.rol === 'Ofis' || d.kullanici.rol === 'Yonetici');
    DEGISEN_LISTELER.forEach(([liste, kimlik, tamAlan]) => {
      if (!Array.isArray(dg[liste])) return;
      if (!Array.isArray(d[liste])) d[liste] = [];
      dg[liste].forEach((k) => {
        if (!k || k[kimlik] === undefined) return;
        const yeni = Object.assign({}, k);
        if (liste === 'parcalar' && !maliyetGorur) delete yeni.ortMaliyet;
        const eski = d[liste].find((x) => x[kimlik] === yeni[kimlik]);
        if (eski) Object.assign(eski, yeni);
        else if (tamAlan in yeni) d[liste].push(yeni);
      });
    });
    if (typeof dg.acikIsEmriFark === 'number') {
      d.acikIsEmriSayisi = Math.max(0, (Number(d.acikIsEmriSayisi) || 0) + dg.acikIsEmriFark);
    }
    yerelNo++;
    veriKaydet(d);
  }

  /**
   * Kayıttan sonra tam veriyi ARKA PLANDA tazeler; kullanıcı beklemez, ekran kilitlenmez.
   * Ekran zaten yerelde güncellenmiştir (degisenUygula); bu yalnızca başka kullanıcıların
   * değişikliklerini de almak içindir. Art arda kayıtlarda tek istek yapılır.
   * Hata olursa sessiz kalır: kayıt zaten yapılmıştır.
   */
  const YENILEME_GECIKME_MS = 3000;
  let yenilemeZamanlayici = null;
  let yenilemeSuruyor = false;
  let yenilemeBekliyor = false;

  function verileriYenile() {
    if (yenilemeSuruyor) { yenilemeBekliyor = true; return; }
    clearTimeout(yenilemeZamanlayici);
    yenilemeZamanlayici = setTimeout(arkaPlandaYenile, YENILEME_GECIKME_MS);
  }

  async function arkaPlandaYenile() {
    yenilemeZamanlayici = null;
    if (!app.durum || !API.tokenAl()) return;
    yenilemeSuruyor = true;
    try {
      await baslangicYukle();
    } catch (e) {
      console.error('Veriler yenilenemedi', e);
    } finally {
      yenilemeSuruyor = false;
      if (yenilemeBekliyor) { yenilemeBekliyor = false; verileriYenile(); }
    }
  }

  function yenilemeIptal() {
    clearTimeout(yenilemeZamanlayici);
    yenilemeZamanlayici = null;
    yenilemeBekliyor = false;
  }

  async function girisYapildi() {
    await baslangicYukle();
    if (location.hash === '#/ana') ciz();
    else location.hash = '#/ana';
  }

  function oturumBitti() {
    yenilemeIptal();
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
    yenilemeIptal();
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
      ['#/isemri/liste', 'İş Emirleri'], ['#/araclar', 'Araçlar'], ['#/raporlar', 'Servis raporu']
    ];
    if (oy) baglantilar.push(['#/parca/alis', 'Parça Alışı'], ['#/parca/toplu', 'Toplu Parça Alışı'], ['#/stok', 'Stok'], ['#/faturalar', 'Faturalar'], ['#/arsiv', 'Arşiv']);
    baglantilar.push(['./kilavuz.html', 'Yardım']); // kullanım kılavuzu (herkes)
    const simge = (ad, b) => (window.KT_SIMGE ? window.KT_SIMGE(ad, b) : null);
    const menuDugme = h('button', {
      type: 'button', class: 'btn btn-kucuk btn-hayalet menu-dugme', 'aria-label': 'Menü',
      'aria-expanded': 'false', 'aria-controls': 'ust-menu', onclick: () => menuAc(!ust.classList.contains('acik'))
    }, simge('menu', 22));
    ust.replaceChildren(
      h('a', { class: 'marka', href: '#/ana', 'aria-label': 'Kademe Takip – ana menü' },
        h('img', { class: 'marka-logo', src: './icons/logo-128.png', alt: '', width: 36, height: 36 }),
        h('span', { class: 'marka-ad' }, 'Kademe Takip')),
      h('nav', { class: 'ust-menu', id: 'ust-menu', 'aria-label': 'Menü', onclick: (e) => { if (e.target.closest('a')) menuAc(false); } },
        h('div', { class: 'menu-panel-kullanici' }, simge('kisi', 18), d.kullanici.adSoyad),
        baglantilar.map(([href, metin]) => h('a', { href, 'aria-current': location.hash === href ? 'page' : null }, metin)),
        h('span', { class: 'ust-gosterge ilk', 'aria-hidden': 'true' })),
      h('div', { class: 'ust-sag' },
        h('span', { class: 'ust-kullanici' }, simge('kisi', 18), d.kullanici.adSoyad),
        h('button', { type: 'button', class: 'btn btn-kucuk btn-hayalet', onclick: cikisYap },
          simge('cikis', 18), 'Çıkış'),
        menuDugme));
    ust.classList.remove('acik');
    ust.hidden = false;
    gostergeGuncelle(true);
  }

  /** Telefonda ☰ menüsünü açar/kapatır. */
  function menuAc(ac) {
    const ust = document.getElementById('ust');
    ust.classList.toggle('acik', !!ac);
    const d = ust.querySelector('.menu-dugme');
    if (d) d.setAttribute('aria-expanded', String(!!ac));
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menuAc(false); });
  document.addEventListener('click', (e) => {
    const ust = document.getElementById('ust');
    if (ust && ust.classList.contains('acik') && !ust.contains(e.target)) menuAc(false);
  });

  /**
   * Aktif sayfanın altındaki turuncu çizgiyi o bağlantının altına taşır.
   * Yalnızca transform kullanılır: translateX ile yerine kayar, scaleX ile bağlantı genişliğine uzar.
   */
  function gostergeGuncelle(aniden) {
    const menu = document.querySelector('.ust-menu');
    const cizgi = menu && menu.querySelector('.ust-gosterge');
    if (!cizgi) return;
    const aktif = menu.querySelector('a[aria-current="page"]');
    if (aniden) cizgi.classList.add('ilk');
    if (aktif && aktif.offsetWidth) {
      const pay = 12; // bağlantının iç boşluğu kadar içeriden
      cizgi.style.transform = 'translateX(' + (aktif.offsetLeft + pay) + 'px) scaleX(' + Math.max(1, aktif.offsetWidth - pay * 2) + ')';
      cizgi.style.opacity = '1';
    } else {
      cizgi.style.opacity = '0';
    }
    if (aniden) requestAnimationFrame(() => requestAnimationFrame(() => cizgi.classList.remove('ilk')));
  }
  window.addEventListener('resize', () => gostergeGuncelle(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => gostergeGuncelle(true));

  /* ---------------- Yönlendirme ---------------- */

  let cizimNo = 0;
  let sonYol = null;

  // View Transitions: destekleyen tarayıcıda sayfa geçişini tarayıcı yumuşatır; desteklemeyende normal çizim.
  const VT_VAR = typeof document.startViewTransition === 'function';
  const hareketAzalt = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (VT_VAR) document.documentElement.classList.add('vt');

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

    // Başka sayfaya mı gidildi, yoksa aynı sayfa veriyle mi tazeleniyor?
    const gezinti = sonYol !== yol;
    sonYol = yol;
    menuAc(false);

    const uygula = () => {
      if (no !== cizimNo) return; // arada yeni bir çizim başladıysa bu eski
      app.gezinti = gezinti;
      const icerik = document.getElementById('icerik');
      const kap = h('div', { class: 'ekran' }); // giriş animasyonu: css/app.css .ekran
      icerik.replaceChildren(kap);

      // aktif menü bağlantısı ve kayan çizgi
      document.querySelectorAll('.ust-menu a').forEach((a) => {
        if (a.getAttribute('href') === location.hash) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
      gostergeGuncelle(VT_VAR && gezinti); // View Transitions çizgiyi kendisi kaydırır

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
      app.gezinti = false;
      if (gezinti) {
        window.scrollTo(0, 0);
        icerik.focus({ preventScroll: true });
      }
    };

    if (VT_VAR && gezinti && !hareketAzalt() && document.visibilityState === 'visible') {
      try {
        const gecis = document.startViewTransition(uygula);
        // Arka arkaya iki geçiş olursa tarayıcı öncekini atlar; bu beklenen bir durum, hata sayılmaz.
        const yut = () => {};
        gecis.ready.catch(yut); gecis.finished.catch(yut); gecis.updateCallbackDone.catch(yut);
      } catch (e) { uygula(); }
    } else {
      uygula();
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
            h('img', { class: 'giris-logo', src: './icons/logo-128.png', alt: '', width: 72, height: 72 }),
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
    verileriYenile, degisenUygula, girisYapildi, oturumBitti, yenidenCiz, kurulumBilgisi, iosKartiKapat, uygulamayiYukle
  });

  basla();
})();
