 // ekranlar.js – ortak arayüz parçaları (KT_UI) ve ekran çizim fonksiyonları (KT_EKRAN)
(function () {
  'use strict';

  const B = window.KT_BICIM;
  const API = () => window.KT_API;
  const APP = () => window.KT_APP;

  /* ================================================================== */
  /* Etiketler                                                          */
  /* ================================================================== */

  const IE_DURUM = {
    Acik: 'Açık', Teshiste: 'Teşhiste', ParcaBekliyor: 'Parça bekliyor', Onarimda: 'Onarımda',
    DisServiste: 'Dış serviste', Tamamlandi: 'Tamamlandı', Kapatildi: 'Kapatıldı', Iptal: 'İptal'
  };
  const IE_RENK = {
    Acik: 'vurgu', Teshiste: 'uyari', ParcaBekliyor: 'uyari', Onarimda: 'vurgu',
    DisServiste: 'ana', Tamamlandi: 'basari', Kapatildi: 'gri', Iptal: 'hata'
  };
  const ARAC_DURUM = { Aktif: 'Aktif', Arizali: 'Arızalı', Kademede: 'Kademede', DisServiste: 'Dış serviste', Pasif: 'Pasif' };
  const ARAC_RENK = { Aktif: 'basari', Arizali: 'hata', Kademede: 'uyari', DisServiste: 'ana', Pasif: 'gri' };
  const IE_TUR = { 'Ariza onarimi': 'Arıza onarımı', 'Periyodik bakim': 'Periyodik bakım', 'Hasar/kaza': 'Hasar/kaza', Revizyon: 'Revizyon', Diger: 'Diğer' };
  const SAYAC_TURU = { KM: 'Km', SAAT: 'Çalışma saati', IKISI: 'Km ve saat' };
  const KAYNAK = { Elle: 'Elle', IsEmriKapanis: 'İş emri kapanışı', Yakit: 'Yakıt', Kontrol: 'Kontrol' };
  const ODEME = { Odenmedi: 'Ödenmedi', Kismi: 'Kısmi', Odendi: 'Ödendi' };
  // Bölüm 8.1 – isEmriGuncelle ile gidilebilecek durumlar (sunucu da aynı kuralı uygular)
  const IE_GECIS = {
    Acik: ['Teshiste', 'ParcaBekliyor', 'Onarimda', 'Iptal'],
    Teshiste: ['ParcaBekliyor', 'Onarimda'],
    ParcaBekliyor: ['Onarimda'],
    Onarimda: ['ParcaBekliyor', 'Tamamlandi'],
    DisServiste: [],
    Tamamlandi: ['Onarimda']
  };
  const DIS_SERVISE_GONDERILEBILIR = ['Acik', 'Teshiste', 'ParcaBekliyor', 'Onarimda'];
  const KAPALI = ['Kapatildi', 'Iptal'];

  /* ================================================================== */
  /* DOM yardımcıları                                                   */
  /* ================================================================== */

  /** Öğe oluşturur. Metinler her zaman textContent ile eklenir (HTML enjeksiyonu yok). */
  function h(etiket, oz, ...cocuklar) {
    const el = document.createElement(etiket);
    if (oz) {
      for (const [k, v] of Object.entries(oz)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value') el.value = v;
        else if (k === 'checked') el.checked = !!v;
        else if (k === 'hidden') el.hidden = !!v;
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    ekle(el, cocuklar);
    return el;
  }

  function ekle(el, cocuklar) {
    for (const c of cocuklar) {
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) ekle(el, c);
      else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
  }

  function rol() {
    const d = APP().durum;
    return d && d.kullanici ? d.kullanici.rol : '';
  }
  function ofisMi() {
    return rol() === 'Ofis' || rol() === 'Yonetici';
  }
  function veri() {
    return APP().durum || {};
  }

  function rozet(metin, renk) {
    return h('span', { class: 'rozet rozet-' + (renk || 'gri') }, metin);
  }
  function ieDurumRozet(d) {
    return rozet(IE_DURUM[d] || d, IE_RENK[d]);
  }
  function aracDurumRozet(d) {
    return rozet(ARAC_DURUM[d] || d, ARAC_RENK[d]);
  }

  /** Lucide simgesi (js/simgeler.js) */
  function S(ad, boyut) {
    return window.KT_SIMGE ? window.KT_SIMGE(ad, boyut) : null;
  }

  /** TR plakası görünümünde araç plakası. buyuk: detay başlığı için. */
  function plaka(no, buyuk) {
    if (!no) return null;
    return h('span', { class: 'plaka' + (buyuk ? ' plaka-buyuk' : ''), 'aria-label': 'Plaka ' + no },
      h('span', { class: 'plaka-tr', 'aria-hidden': 'true' }, 'TR'),
      h('span', { class: 'plaka-no' }, no));
  }

  /** Araç: plaka + kod (liste satırlarında, kartlarda) */
  function aracGosterim(aracId, plakaNo, tur) {
    return h('span', { class: 'arac-satir' }, plaka(plakaNo), h('span', { class: 'arac-kod' }, aracId), tur ? h('span', { class: 'soluk' }, tur) : null);
  }

  function baslik(kap, metin, geriHedef, altMetin) {
    if (geriHedef !== null) {
      kap.appendChild(h('a', { class: 'geri', href: geriHedef || '#/ana' }, S('sol', 18), geriHedef && geriHedef !== '#/ana' ? 'Geri' : 'Ana menü'));
    }
    kap.appendChild(h('h1', null, metin));
    if (altMetin) kap.appendChild(h('p', { class: 'alt-baslik' }, altMetin));
  }

  function aracEtiketi(a) {
    return [a.aracId, a.plaka, a.tur].filter(Boolean).join(' · ');
  }

  function aracBul(aracId) {
    return (veri().araclar || []).find((a) => a.aracId === aracId) || null;
  }

  /** Kayıttan hemen sonra ekrandaki araç bilgisini günceller (sunucudan tazesi arka planda gelir). */
  function sayacYerelGuncelle(aracId, km, saat) {
    const a = aracBul(aracId);
    if (!a) return;
    if (km !== null && km !== undefined) a.guncelKm = km;
    if (saat !== null && saat !== undefined) a.guncelSaat = saat;
    if ((km !== null && km !== undefined) || (saat !== null && saat !== undefined)) a.sayacTarihi = B.bugun();
  }

  function sayacOzeti(a) {
    if (!a) return '';
    const p = [];
    if (a.guncelKm !== null && a.guncelKm !== undefined && a.guncelKm !== '') p.push(B.km(a.guncelKm));
    if (a.guncelSaat !== null && a.guncelSaat !== undefined && a.guncelSaat !== '') p.push(B.saat(a.guncelSaat));
    if (!p.length) return 'Henüz sayaç kaydı yok';
    return 'Son değer: ' + p.join(' · ') + (a.sayacTarihi ? ' · ' + B.tarih(a.sayacTarihi) : '');
  }

  /** İskelet yükleme (içeriğin yerini gösteren gri bloklar); hata olursa kutu ve "Tekrar dene". */
  function iskelet() {
    const kart = () => h('div', { class: 'iskelet-kart' },
      h('div', { class: 'iskelet-cizgi kisa' }), h('div', { class: 'iskelet-cizgi' }), h('div', { class: 'iskelet-cizgi orta' }));
    return h('div', { class: 'yukleniyor iskelet', role: 'status' },
      h('span', { class: 'gorunmez' }, 'Yükleniyor…'), kart(), kart(), kart());
  }
  async function yukle(kap, is) {
    const y = iskelet();
    kap.appendChild(y);
    try {
      const sonuc = await is();
      y.remove();
      return sonuc;
    } catch (e) {
      y.remove();
      if (e && e.kod === 'OTURUM_YOK') return undefined;
      kap.appendChild(h('div', { class: 'hata-kutu', role: 'alert' },
        (e && e.mesaj) || 'Beklenmeyen bir hata oluştu', ' ',
        h('button', { type: 'button', class: 'btn btn-kucuk', onclick: () => APP().yenidenCiz() }, 'Tekrar dene')));
      return undefined;
    }
  }

  /* ================================================================== */
  /* Liste animasyonu (AutoAnimate – vendor/auto-animate.js, MIT)       */
  /* ================================================================== */

  const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';
  const hareketAzalt = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * Bir kabın doğrudan çocukları eklenince/çıkınca/yer değiştirince yumuşak animasyon.
   * tur: 'liste' (satırlar, kartlar) | 'bildirim' (alttan gelen bildirimler)
   * Kütüphanenin varsayılan "ease-in" girişi yerine kendi eğrilerimiz kullanılır.
   */
  function listeAnimasyonu(kap, tur) {
    if (!kap || typeof window.autoAnimate !== 'function' || hareketAzalt()) return;
    const bildirim = tur === 'bildirim';
    window.autoAnimate(kap, (el, eylem, eski, yeni) => {
      // Bildirim: geniş ekranda sağ alttan sağa doğru, telefonda alttan kayar
      const gizli = !bildirim ? 'translateY(8px)'
        : (window.matchMedia('(min-width: 768px)').matches ? 'translateX(110%)' : 'translateY(100%)');
      if (eylem === 'add') {
        return new KeyframeEffect(el, [{ opacity: 0, transform: gizli }, { opacity: 1, transform: 'none' }],
          { duration: bildirim ? 220 : 200, easing: EASE_OUT });
      }
      if (eylem === 'remove') {
        return new KeyframeEffect(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: gizli }],
          { duration: 150, easing: EASE_OUT });
      }
      // remain: kalan öğeler yeni yerlerine kayar (FLIP)
      const dx = eski.left - yeni.left;
      const dy = eski.top - yeni.top;
      return new KeyframeEffect(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 220, easing: EASE_IN_OUT });
    });
  }

  /* ================================================================== */
  /* Bildirim ve onay penceresi                                         */
  /* ================================================================== */

  function bildir(mesaj, tur) {
    const kap = document.getElementById('bildirim');
    const oge = h('div', { class: 'bildirim-oge bildirim-' + (tur || 'basari') },
      S(tur === 'hata' || tur === 'uyari' ? 'uyari' : 'tamam', 20), h('span', null, mesaj));
    kap.appendChild(oge);
    setTimeout(() => oge.remove(), tur === 'hata' ? 6000 : 3000);
  }

  /**
   * İş emri kapanınca kısa (≈1 sn) konfeti. tsParticles confetti (MIT, vendor/) yalnızca ilk kullanımda yüklenir;
   * service worker önbelleğinde olduğu için internet yokken de çalışır. "Hareketi azalt" açıksa hiç çıkmaz.
   */
  let konfetiYukleniyor = null;
  function konfeti() {
    if (hareketAzalt()) return;
    if (!konfetiYukleniyor) {
      konfetiYukleniyor = window.confetti ? Promise.resolve() : new Promise((coz, red) => {
        const sc = document.createElement('script');
        sc.src = './vendor/tsparticles.confetti.bundle.min.js';
        sc.onload = coz;
        sc.onerror = () => { konfetiYukleniyor = null; red(new Error('konfeti yüklenemedi')); };
        document.head.appendChild(sc);
      });
    }
    konfetiYukleniyor.then(() => window.confetti({
      count: 150, spread: 80, startVelocity: 48, ticks: 120, gravity: 1.2, decay: 0.92, scalar: 1.25,
      position: { x: 50, y: 70 },
      colors: ['#A8461B', '#D9773A', '#F4B183', '#E0A800', '#2E7D4F'],
      zIndex: 70, disableForReducedMotion: true
    })).catch(() => { /* konfeti süs; olmasa da olur */ });
  }

  /** Onay penceresi. Döner: Promise<boolean> */
  function onayIste(mesaj, evetMetni, hayirMetni, tehlikeli) {
    return new Promise((coz) => {
      const onceki = document.activeElement;
      const evet = h('button', { type: 'button', class: 'btn ' + (tehlikeli ? 'btn-tehlike-dolu' : 'btn-birincil') }, evetMetni || 'Evet');
      const hayir = h('button', { type: 'button', class: 'btn' }, hayirMetni || 'Vazgeç');
      const metinId = 'onay-' + Date.now();
      const perde = h('div', { class: 'perde' },
        h('div', { class: 'pencere', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': metinId },
          h('p', { id: metinId }, mesaj),
          h('div', { class: 'dugmeler' }, hayir, evet)));
      function bitir(sonuc) {
        document.removeEventListener('keydown', tus);
        // Kapanış animasyonu (150 ms), sonra kaldır. animationend gelmezse zaman aşımıyla yine kaldır.
        perde.classList.add('kapaniyor');
        let kaldirildi = false;
        const kaldir = () => { if (!kaldirildi) { kaldirildi = true; perde.remove(); } };
        perde.addEventListener('animationend', (e) => { if (e.target === perde) kaldir(); });
        setTimeout(kaldir, 250);
        if (onceki && onceki.focus) onceki.focus();
        coz(sonuc);
      }
      function tus(e) {
        if (e.key === 'Escape') bitir(false);
        if (e.key === 'Tab') { // odağı pencere içinde tut
          const odak = [hayir, evet];
          const i = odak.indexOf(document.activeElement);
          e.preventDefault();
          odak[(i + (e.shiftKey ? -1 : 1) + odak.length) % odak.length].focus();
        }
      }
      evet.addEventListener('click', () => bitir(true));
      hayir.addEventListener('click', () => bitir(false));
      document.addEventListener('keydown', tus);
      document.body.appendChild(perde);
      evet.focus();
    });
  }

  /* ================================================================== */
  /* Form                                                               */
  /* ================================================================== */

  let alanSayaci = 0;

  class Form {
    constructor(oz) {
      this.alanlar = {};
      this.istekId = API().yeniId(); // aynı form tekrar gönderilirse aynı kimlik (çift kayıt olmaz)
      this.el = h('form', Object.assign({ class: 'form', novalidate: true }, oz || {}));
      this.genelHata = h('div', { class: 'hata-kutu form-hata', role: 'alert', hidden: true });
      this.el.appendChild(this.genelHata);
    }

    /** Alan ekler. eleman: input/select/textarea ya da {kok, input} nesnesi. Döner: alanın kök öğesi */
    alan(ad, etiket, eleman, secenek) {
      secenek = secenek || {};
      const input = eleman.input || eleman;
      const kokEleman = eleman.kok || eleman;
      const id = 'a-' + ad + '-' + (++alanSayaci);
      input.id = id;
      if (!input.name) input.name = ad;
      const hata = h('div', { class: 'alan-hata', id: id + '-h', hidden: true });
      input.setAttribute('aria-describedby', id + '-h');
      const zorunluIsaret = h('span', { class: 'zorunlu', 'aria-hidden': 'true', hidden: !secenek.zorunlu }, ' *');
      const kok = h('div', { class: 'alan' },
        h('label', { for: id }, etiket, zorunluIsaret),
        secenek.aciklama ? h('div', { class: 'alan-aciklama' }, secenek.aciklama) : null,
        kokEleman, hata);
      this.alanlar[ad] = { kok, input, hata, etiket, zorunlu: !!secenek.zorunlu, zorunluIsaret, deger: eleman.deger, bosMesaj: secenek.bosMesaj };
      return kok;
    }

    zorunluYap(ad, zorunlu) {
      const a = this.alanlar[ad];
      if (!a) return;
      a.zorunlu = zorunlu;
      a.zorunluIsaret.hidden = !zorunlu;
    }

    deger(ad) {
      const a = this.alanlar[ad];
      if (!a) return undefined;
      if (a.deger) return a.deger();
      return typeof a.input.value === 'string' ? a.input.value.trim() : a.input.value;
    }

    /** Sayı alanı: boşsa null, geçersizse hata gösterip istisna fırlatır. */
    sayi(ad) {
      const v = this.deger(ad);
      const n = B.sayiAyristir(v);
      if (n === null) return null;
      if (!isFinite(n)) {
        this.hata(ad, this.alanlar[ad].etiket + ' geçerli bir sayı olmalı.');
        throw { kod: 'ON_DOGRULAMA' };
      }
      return n;
    }

    temizle() {
      this.genelHata.hidden = true;
      Object.values(this.alanlar).forEach((a) => {
        a.hata.hidden = true;
        a.hata.textContent = '';
        a.input.removeAttribute('aria-invalid');
      });
    }

    hata(ad, mesaj) {
      const a = ad && this.alanlar[ad];
      if (a && !a.kok.hidden) {
        a.hata.textContent = mesaj;
        a.hata.hidden = false;
        a.input.setAttribute('aria-invalid', 'true');
        a.input.focus();
        // Hafifçe sallan (yalnızca transform; "hareketi azalt" açıksa CSS kapatır)
        a.input.classList.remove('salla');
        void a.input.offsetWidth;
        a.input.classList.add('salla');
        a.input.addEventListener('animationend', () => a.input.classList.remove('salla'), { once: true });
      } else {
        this.genelHata.textContent = mesaj;
        this.genelHata.hidden = false;
        this.genelHata.scrollIntoView({ block: 'nearest' });
      }
    }

    /** Zorunlu alan kontrolü (hızlı geri bildirim; asıl kontrol sunucudadır). */
    zorunlulariKontrolEt() {
      for (const [ad, a] of Object.entries(this.alanlar)) {
        if (!a.zorunlu || a.kok.hidden) continue;
        const v = this.deger(ad);
        if (v === null || v === undefined || v === '') {
          this.hata(ad, a.bosMesaj || a.etiket + ' boş bırakılamaz.');
          return false;
        }
      }
      return true;
    }

    /**
     * Gönderim: düğme kilitlenir ve "Kaydediliyor…" (ya da bekleyenMetin) yazar; hata alan altında veya kırmızı bildirimle gösterilir.
     * is(): Promise. Başarıda istekId yenilenir.
     */
    gonderim(dugme, is, bekleyenMetin) {
      this.el.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (dugme.disabled) return;
        this.temizle();
        if (!this.zorunlulariKontrolEt()) return;
        const eskiIcerik = Array.from(dugme.childNodes);
        dugme.classList.remove('kaydedildi');
        dugme.disabled = true;
        dugme.setAttribute('aria-busy', 'true');
        dugme.textContent = bekleyenMetin || 'Kaydediliyor…';
        let basarili = false;
        try {
          await is();
          this.istekId = API().yeniId();
          basarili = true;
        } catch (h) {
          this.hataGoster(h);
        } finally {
          dugme.disabled = false;
          dugme.removeAttribute('aria-busy');
          dugme.replaceChildren(...eskiIcerik);
          if (basarili && dugme.isConnected) {
            // Kısa süre yeşil + tik (düğme yazısı değişmez)
            dugme.classList.add('kaydedildi');
            setTimeout(() => dugme.classList.remove('kaydedildi'), 1200);
          }
        }
      });
    }

    hataGoster(h) {
      if (!h || h.kod === 'IPTAL' || h.kod === 'ON_DOGRULAMA' || h.kod === 'OTURUM_YOK') return;
      if (h.alan && this.alanlar[h.alan] && !this.alanlar[h.alan].kok.hidden) {
        this.hata(h.alan, h.mesaj);
      } else {
        this.hata(null, h.mesaj || 'Beklenmeyen bir hata oluştu');
        bildir(h.mesaj || 'Beklenmeyen bir hata oluştu', 'hata');
      }
    }
  }

  /* ================================================================== */
  /* Giriş öğeleri                                                      */
  /* ================================================================== */

  function metinGirisi(oz) {
    return h('input', Object.assign({ type: 'text', autocomplete: 'off' }, oz || {}));
  }
  function sayiGirisi(tam, oz) {
    return h('input', Object.assign({ type: 'text', inputmode: tam ? 'numeric' : 'decimal', autocomplete: 'off' }, oz || {}));
  }
  function tarihGirisi(deger) {
    return h('input', { type: 'date', value: deger || '' });
  }
  function metinKutusu(oz) {
    return h('textarea', Object.assign({ rows: 3, maxlength: 500 }, oz || {}));
  }
  function secimKutusu(secenekler, secili, bosMetin) {
    const s = h('select', null,
      bosMetin !== undefined ? h('option', { value: '' }, bosMetin) : null,
      secenekler.map((o) => {
        const deger = typeof o === 'object' ? o.deger : o;
        const etiket = typeof o === 'object' ? o.etiket : o;
        return h('option', { value: String(deger) }, etiket);
      }));
    if (secili !== undefined && secili !== null) s.value = String(secili);
    return s;
  }

  /** Düğme grubu (ör. Normal/Acil). Döner: {kok, input, deger} */
  function secenekDugmeleri(secenekler, secili, degisince) {
    let deger = secili;
    const dugmeler = secenekler.map((o) => h('button', {
      type: 'button', class: 'secenek', 'aria-pressed': String(o.deger === secili),
      onclick: () => {
        deger = o.deger;
        dugmeler.forEach((d, i) => d.setAttribute('aria-pressed', String(secenekler[i].deger === deger)));
        if (degisince) degisince(deger);
      }
    }, o.etiket));
    const kok = h('div', { class: 'secenekler', role: 'group' }, dugmeler);
    return { kok, input: dugmeler[0], deger: () => deger };
  }

  /**
   * Aramalı liste (yazdıkça süzülen). secenekler: [{deger, etiket, nesne}]
   * ayar (isteğe bağlı, Toplu Parça Alışı için):
   *   serbest: true  → listede olmayan yazı silinmez (yeni parça adı olarak kalır)
   *   eslestir(metin) → seçenek|null: kutudan çıkınca yazı bir seçeneğe karşılık geliyorsa o seçilir
   *   yazinca()      → yazı her değiştiğinde (serbest kipte durum göstermek için)
   */
  function aramaliSecim(secenekler, secince, yerTutucu, ayar) {
    ayar = ayar || {};
    const serbest = !!ayar.serbest;
    let secili = null;
    let aktif = -1;
    let gorunen = [];
    const listeId = 'liste-' + (++alanSayaci);
    const input = h('input', {
      type: 'text', autocomplete: 'off', role: 'combobox', 'aria-expanded': 'false',
      'aria-autocomplete': 'list', 'aria-controls': listeId, placeholder: yerTutucu || 'Aramak için yazın…'
    });
    const liste = h('ul', { class: 'secim-liste', role: 'listbox', id: listeId, hidden: true });

    const norm = (s) => String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/\s+/g, ' ');

    function ac(goster) {
      liste.hidden = !goster;
      input.setAttribute('aria-expanded', String(goster));
    }
    function ciz() {
      const q = norm(input.value.trim());
      gorunen = secenekler.filter((s) => !q || norm(s.etiket).includes(q) || norm(s.etiket).replace(/\s/g, '').includes(q.replace(/\s/g, ''))).slice(0, 60);
      aktif = -1;
      liste.replaceChildren(...(gorunen.length
        ? gorunen.map((s, i) => h('li', {
          role: 'option', class: 'secim-oge', id: listeId + '-' + i, 'aria-selected': 'false',
          onmousedown: (e) => { e.preventDefault(); sec(s); }
        }, s.etiket))
        : [h('li', { class: 'secim-bos' }, serbest ? 'Listede yok: yeni parça kartı açılacak' : 'Sonuç yok')]));
      ac(true);
    }
    /** Serbest kipte: yazı bir seçeneğe karşılık geliyorsa onu seç. */
    function eslestirDene() {
      const m = input.value.trim();
      const e = m && ayar.eslestir ? ayar.eslestir(m) : null;
      if (e) sec(e);
      return !!e;
    }
    function vurgula(i) {
      aktif = i;
      Array.from(liste.children).forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
      if (i >= 0 && liste.children[i]) {
        input.setAttribute('aria-activedescendant', liste.children[i].id);
        liste.children[i].scrollIntoView({ block: 'nearest' });
      }
    }
    function sec(s) {
      secili = s;
      input.value = s ? s.etiket : '';
      ac(false);
      if (secince) secince(s);
    }
    input.addEventListener('input', () => {
      if (secili) { secili = null; if (secince) secince(null); }
      ciz();
      if (ayar.yazinca) ayar.yazinca();
    });
    input.addEventListener('focus', () => { if (!secili) ciz(); });
    input.addEventListener('click', () => { if (secili) { input.select(); ciz(); } });
    input.addEventListener('blur', () => setTimeout(() => {
      ac(false);
      if (secili) return;
      if (!serbest) input.value = '';
      else if (!eslestirDene() && ayar.yazinca) ayar.yazinca();
    }, 150));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (liste.hidden) ciz(); vurgula(Math.min(aktif + 1, gorunen.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); vurgula(Math.max(aktif - 1, 0)); }
      else if (e.key === 'Enter' && !liste.hidden) {
        e.preventDefault();
        if (aktif >= 0 && gorunen[aktif]) sec(gorunen[aktif]);
        else if (serbest) { ac(false); if (!eslestirDene() && ayar.yazinca) ayar.yazinca(); }
        else if (gorunen.length === 1) sec(gorunen[0]);
      } else if (e.key === 'Escape') ac(false);
    });

    const kok = h('div', { class: 'secim' }, input, liste);
    return {
      kok,
      input,
      deger: () => (secili ? secili.deger : ''),
      secili: () => secili,
      ayarla: (deger) => sec(secenekler.find((s) => s.deger === deger) || null),
      temizle: () => sec(null),
      /** Serbest kipte yazılan metin (seçim yoksa yeni parça adı). */
      metin: () => input.value.trim(),
      /** Serbest kipte metni koyar; bir seçeneğe karşılık geliyorsa onu seçer. */
      metinAyarla: (m) => {
        if (secili) { secili = null; if (secince) secince(null); }
        input.value = String(m || '');
        if (!eslestirDene() && ayar.yazinca) ayar.yazinca();
      }
    };
  }

  function aracSecenekleri(pasifHaric) {
    return (veri().araclar || [])
      .filter((a) => !pasifHaric || a.durum !== 'Pasif')
      .map((a) => ({ deger: a.aracId, etiket: aracEtiketi(a), nesne: a }));
  }

  function firmaSecenekleri() {
    return (veri().firmalar || []).map((f) => ({ deger: f.firmaId, etiket: f.firmaId + ' · ' + f.firmaAdi, nesne: f }));
  }

  function parcaSecenekleri() {
    return (veri().parcalar || []).map((p) => ({
      deger: p.parcaKodu,
      etiket: p.parcaKodu + ' · ' + p.parcaAdi + ' · Stok: ' + B.sayi(p.stok) + ' ' + p.birim,
      nesne: p
    }));
  }

  /** Tablo (dar ekranda kart görünümü). sutunlar: [{baslik, deger(satir), sinif}] */
  function tablo(sutunlar, satirlar, tikla) {
    return h('table', { class: 'tablo' },
      h('thead', null, h('tr', null, sutunlar.map((s) => h('th', { class: s.sinif || null, scope: 'col' }, s.baslik)))),
      h('tbody', null, satirlar.map((r) => h('tr', {
        class: tikla ? 'tiklanir' : null,
        onclick: tikla ? (e) => { if (!e.target.closest('a,button')) tikla(r); } : null
      }, sutunlar.map((s) => h('td', { class: s.sinif || null, 'data-etiket': s.baslik }, s.deger(r)))))));
  }

  /**
   * Aramayla süzülen tablo: satırlar bir kez oluşturulur, süzünce yalnızca görünürlük değişir.
   * Böylece eşleşmeyen satırlar sönerek çıkar, kalanlar yerine kayar (her harfte tablo baştan çizilmez).
   * Döner: { kok, suz(kosul) }
   */
  function suzulenTablo(sutunlar, liste, tikla, bosMetin) {
    const t = tablo(sutunlar, liste, tikla);
    const govde = t.tBodies[0];
    const satirlar = Array.from(govde.children);
    const bos = bosMesaj(bosMetin);
    bos.hidden = true;
    listeAnimasyonu(govde, 'liste');
    return {
      kok: h('div', null, t, bos),
      suz(kosul) {
        const gorunen = satirlar.filter((tr, i) => kosul(liste[i]));
        govde.replaceChildren(...gorunen);
        t.hidden = !gorunen.length;
        bos.hidden = !!gorunen.length;
      }
    };
  }

  function bosMesaj(metin) {
    return h('p', { class: 'soluk' }, metin);
  }

  /* ================================================================== */
  /* Dosya görüntüleme (dosyaGetir)                                     */
  /* ================================================================== */

  async function dosyaAc(baglanti) {
    // Açılır pencere engelini önlemek için pencere tıklama anında açılır.
    const pencere = window.open('', '_blank');
    try {
      const d = await API().cagir('dosyaGetir', { baglanti });
      const url = URL.createObjectURL(window.KT_FOTO.base64Blob(d.base64, d.mime));
      if (pencere) {
        pencere.location.href = url;
      } else {
        const a = h('a', { href: url, download: d.ad, target: '_blank', rel: 'noopener' });
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (e) {
      if (pencere) pencere.close();
      if (e.kod !== 'OTURUM_YOK') bildir(e.mesaj || 'Dosya açılamadı.', 'hata');
    }
  }

  async function fotoYukle(kutu, baglanti) {
    try {
      const d = await API().cagir('dosyaGetir', { baglanti });
      const url = URL.createObjectURL(window.KT_FOTO.base64Blob(d.base64, d.mime));
      kutu.replaceChildren(h('img', { src: url, alt: 'Arıza fotoğrafı' }));
      kutu.onclick = () => window.open(url, '_blank');
    } catch (e) {
      kutu.textContent = 'Fotoğraf açılamadı';
    }
  }

  /* ================================================================== */
  /* EKRANLAR                                                           */
  /* ================================================================== */

  /* ---------------- Giriş ---------------- */
  // Logodaki K işaretinin düz (tek renk) çizimi: K, kesik ve basamaklar.
  // ic=true: daire içine yerleşecek <g>; değilse tek başına <svg>.
  function kMarkasi(sinif, ic) {
    const sekil = '<path d="M14 6h20v88H14z"/><path d="M34 46 66 6h32L44 66z"/><path d="M46 64 68 94H40l-6-7V74z"/>' +
      '<path d="M66 70h8v24h-8zM78 58h8v36h-8zM90 46h8v48h-8z"/>' +
      '<path class="k-kesik" d="M2 98C26 66 58 36 108 14 74 36 46 66 24 98z"/>';
    if (ic) return '<g fill="currentColor" transform="translate(17 18.8) scale(.6)">' + sekil + '</g>';
    return '<svg class="' + sinif + '" viewBox="0 0 110 100" aria-hidden="true" focusable="false"><g fill="currentColor">' + sekil + '</g></svg>';
  }

  function giris(kap) {
    const f = new Form();
    const kAdi = h('input', { type: 'email', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', inputmode: 'email' });
    const pin = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'current-password', maxlength: 6, pattern: '[0-9]*' });
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, S('girisYap', 20), 'Giriş');
    const simgeli = (kok, simge) => { kok.querySelector('label').prepend(S(simge, 18)); kok.classList.add('simgeli-alan'); return kok; };
    f.el.append(
      simgeli(f.alan('kullaniciAdi', 'Kullanıcı adı (e-posta)', kAdi, { zorunlu: true }), 'kisi'),
      simgeli(f.alan('pin', 'PIN', pin, { zorunlu: true }), 'kilit'),
      dugme);
    f.gonderim(dugme, async () => {
      try {
        const s = await API().cagir('giris', { kullaniciAdi: f.deger('kullaniciAdi'), pin: f.deger('pin') });
        API().tokenKaydet(s.token);
        pin.value = '';
        await APP().girisYapildi();
      } catch (e) {
        pin.value = '';
        throw e;
      }
    }, 'Giriş yapılıyor…');
    // Arka plan: köşelerde çapraz şeritler ve soluk büyük K (yalnızca süs; ekran okuyucudan gizli)
    const zemin = h('div', { class: 'giris-zemin', 'aria-hidden': 'true' });
    zemin.innerHTML = kMarkasi('giris-filigran');
    const isaret = h('span', { class: 'giris-isaret' });
    isaret.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="4.5"/>' + kMarkasi(null, true) + '</svg>';
    const marka = h('div', { class: 'giris-marka' }, isaret, h('span', { class: 'giris-ayrac', 'aria-hidden': 'true' }),
      h('h1', { class: 'giris-baslik' }, h('span', { class: 'giris-kademe' }, 'Kademe'), ' ', h('span', { class: 'giris-takip' }, 'Takip')));
    kap.append(zemin, h('div', { class: 'giris-kutu' },
      h('div', { class: 'giris-ust' }, marka, h('p', null, 'Araç bakım ve onarım takibi')),
      h('div', { class: 'kart' }, f.el),
      h('p', { class: 'surum-yazi' }, h('a', { href: './kilavuz.html' }, 'Kullanım kılavuzu'), h('span', null, '\u00a0· Kademe Takip v' + window.KT_CONFIG.SURUM))));
    setTimeout(() => kAdi.focus(), 0);
  }

  /* ---------------- Ana menü ---------------- */

  // Özet rakamlarının son gösterilen değerleri: veri arka planda tazelenince rakam yeniden 0'dan saymasın.
  const ozetOnceki = {};

  /** Rakamı eski değerden yeni değere kısa sürede sayarak yazar (count-up). */
  function sayarakYaz(el, anahtar, hedef) {
    const bas = ozetOnceki[anahtar] === undefined ? 0 : ozetOnceki[anahtar];
    ozetOnceki[anahtar] = hedef;
    if (hareketAzalt() || bas === hedef) { el.textContent = String(hedef); return; }
    const sure = 550;
    const t0 = performance.now();
    el.textContent = String(bas);
    const adim = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / sure));
      const e = 1 - Math.pow(1 - p, 3); // yavaşlayarak dur
      el.textContent = String(Math.round(bas + (hedef - bas) * e));
      if (p < 1 && el.isConnected) requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  }

  function selamMetni() {
    const s = new Date().getHours();
    if (s >= 5 && s < 12) return 'Günaydın';
    if (s >= 12 && s < 18) return 'İyi günler';
    return 'İyi akşamlar';
  }

  function ana(kap) {
    const d = veri();
    const oy = ofisMi();
    const araclar = d.araclar || [];
    const parcalar = d.parcalar || [];
    // Sayfaya gelindiyse öğeler sırayla belirir; aynı sayfa veriyle tazelenince beklemeden gelir.
    const sirali = !!APP().gezinti && !hareketAzalt();
    let sira = 0;
    const siraStil = () => '--i:' + Math.min(sira++, 10);

    // Menü kartı: simge + ad + kısa açıklama (+ sayı) + ok
    const kutucuk = (href, simge, ad, ek, sayi) => h('a', { class: 'kutucuk sira', style: siraStil(), href },
      h('span', { class: 'kutucuk-simge' }, S(simge, 22)),
      h('span', { class: 'kutucuk-metin' }, h('span', { class: 'kutucuk-ad' }, ad), ek ? h('span', { class: 'kutucuk-ek' }, ek) : null),
      sayi ? h('span', { class: 'kutucuk-sayi', 'aria-label': sayi + ' adet' }, String(sayi)) : null,
      h('span', { class: 'kutucuk-ok' }, S('sag', 20)));
    const grup = (baslikMetni, satirlar, renk) => h('section', { class: 'menu-grup grup-' + (renk || 'mavi'), 'aria-label': baslikMetni },
      h('h2', { class: 'sira', style: siraStil() }, baslikMetni),
      h('nav', { class: 'kutucuklar' }, satirlar));

    const tarih = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    const adSoyad = d.kullanici ? d.kullanici.adSoyad : '';

    const icerik = [];
    icerik.push(h('div', { class: 'karsilama sira', style: siraStil() },
      h('h1', null, tarih.charAt(0).toLocaleUpperCase('tr') + tarih.slice(1)),
      h('span', { class: 'selam' }, selamMetni() + (adSoyad ? ', ' + adSoyad : ''))));

    const kurulum = APP().kurulumBilgisi();
    if (kurulum.androidDugmesi) {
      icerik.push(h('div', { class: 'yukle-satir sira', style: siraStil() },
        h('p', null, 'Ana ekrana ekleyip uygulama gibi açın.'),
        h('button', { type: 'button', class: 'btn btn-kucuk', onclick: () => APP().uygulamayiYukle() }, S('indir', 18), 'Uygulamayı yükle')));
    }
    if (kurulum.iosKarti) {
      const kart = h('div', { class: 'bilgi-kutu', role: 'note' },
        h('span', null, h('strong', null, 'Ana ekrana ekleyin. '),
          'Safari\'de alttaki Paylaş düğmesine dokunun, ardından "Ana Ekrana Ekle"yi seçin.'),
        h('button', { type: 'button', class: 'kapat-x', 'aria-label': 'Kapat', onclick: () => { APP().iosKartiKapat(); kart.remove(); } }, S('kapat', 20)));
      icerik.push(kart);
    }

    // Günün özeti (gerçek veriden): üç kart; rakamlar sayarak çıkar, kartlar ilgili sayfaya gider
    const acik = d.acikIsEmriSayisi || 0;
    const disarida = araclar.filter((a) => a.durum === 'DisServiste').length;
    const ozetKart = (anahtar, href, sayi, etiket, sinif, nabiz) => {
      const sayiEl = h('span', { class: 'ozet-sayi', 'aria-hidden': 'true' }, String(sayi));
      const kart = h('a', { class: 'ozet-oge sira' + (sinif ? ' ' + sinif : ''), style: siraStil(), href, 'aria-label': sayi + ' ' + etiket },
        nabiz ? h('span', { class: 'nabiz', 'aria-hidden': 'true' }) : null,
        sayiEl, h('span', { class: 'ozet-etiket', 'aria-hidden': 'true' }, etiket));
      sayarakYaz(sayiEl, anahtar, sayi);
      return kart;
    };
    const ilk = ozetKart('acik', '#/isemri/liste', acik, 'açık iş emri');
    const ikinci = ozetKart('disarida', oy ? '#/faturalar' : '#/isemri/liste', disarida, 'dış serviste');
    let ucuncu;
    if (oy) {
      const n = parcalar.filter((p) => Number(p.stok) <= Number(p.minStok)).length;
      ucuncu = ozetKart('kritik', '#/stok', n, 'kritik stok', 'kritik' + (n > 0 ? ' dikkat' : ''), n > 0);
    } else {
      ucuncu = ozetKart('kademede', '#/araclar', araclar.filter((a) => a.durum === 'Kademede').length, 'araç kademede');
    }
    icerik.push(h('div', { class: 'ozet', role: 'group', 'aria-label': 'Günün özeti' }, ilk, ikinci, ucuncu));

    const gruplar = [];
    gruplar.push(grup('Kayıt', [
      kutucuk('#/sayac', 'sayac', 'Km/Saat Gir', 'Sayaç değerini kaydedin'),
      kutucuk('#/yakit', 'yakit', 'Yakıt Gir', 'Litre ve tutarı girin'),
      kutucuk('#/isemri/yeni', 'anahtar', 'İş Emri Aç', 'Arıza, bakım veya hasar için')
    ]));
    gruplar.push(grup('Takip', [
      kutucuk('#/isemri/liste', 'liste', 'Açık İşler', 'İş emirleri ve durumları', acik || null),
      kutucuk('#/araclar', 'kamyon', 'Araçlar', 'Araç listesi ve geçmişi'),
      kutucuk('#/raporlar', 'fatura', 'Servis raporu', oy ? 'İş emri raporu ve ay sonu maliyet özeti' : 'İş emirlerinin yazdırılabilir raporu'),
      kutucuk('./kilavuz.html', 'belge', 'Kullanım kılavuzu', 'Her ekran ve düğme adım adım')
    ], 'yesil'));
    if (oy) {
      gruplar.push(grup('Depo ve faturalar', [
        kutucuk('#/parca/alis', 'paket', 'Parça Alışı', 'Faturalı parça girişi'),
        kutucuk('#/parca/toplu', 'paket', 'Toplu Parça Alışı', 'Bir faturanın bütün kalemleri'),
        kutucuk('#/stok', 'stok', 'Stok', 'Mevcut stok ve değeri'),
        kutucuk('#/faturalar', 'fatura', 'Bekleyen Faturalar', 'Dış servis faturaları')
      ], 'amber'));
      gruplar.push(grup('Tanımlar', [
        kutucuk('#/arac/yeni', 'kamyon', 'Araç ekle'),
        kutucuk('#/parca/yeni', 'paket', 'Parça ekle'),
        kutucuk('#/firma/yeni', 'ayar', 'Firma ekle'),
        kutucuk('#/arsiv', 'indir', 'Arşiv indir', 'Kayıtları ve dosyaları bilgisayara klasör olarak indir')
      ], 'lacivert'));
    }

    icerik.push(h('div', { class: 'ana-gruplar' }, gruplar));
    kap.appendChild(h('div', { class: 'ana-menu' + (sirali ? ' sirali' : '') }, icerik));
  }

  /* ---------------- Km/Saat Gir ---------------- */
  function sayac(kap) {
    baslik(kap, 'Km / Saat Gir');
    const f = new Form();
    const bilgi = h('div', { class: 'bilgi-kutu', hidden: true, 'aria-live': 'polite' });
    const km = sayiGirisi(true);
    const saat = sayiGirisi(false);
    const kmAlan = f.alan('km', 'Km', km);
    const saatAlan = f.alan('saat', 'Saat', saat);
    kmAlan.hidden = true;
    saatAlan.hidden = true;

    const sec = aramaliSecim(aracSecenekleri(true), (s) => {
      const a = s ? aracBul(s.deger) : null;
      bilgi.hidden = !a;
      bilgi.textContent = sayacOzeti(a);
      const t = a ? a.sayacTuru : '';
      kmAlan.hidden = !(t === 'KM' || t === 'IKISI');
      saatAlan.hidden = !(t === 'SAAT' || t === 'IKISI');
      f.zorunluYap('km', !kmAlan.hidden);
      f.zorunluYap('saat', !saatAlan.hidden);
    }, 'Araç kodu veya plaka yazın…');

    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Kaydet');
    f.el.append(f.alan('aracId', 'Araç', sec, { zorunlu: true }), bilgi, kmAlan, saatAlan, dugme);
    f.gonderim(dugme, async () => {
      const v = { aracId: sec.deger() };
      if (!kmAlan.hidden) v.km = f.sayi('km');
      if (!saatAlan.hidden) v.saat = f.sayi('saat');
      await API().cagir('sayacKaydet', v, { istekId: f.istekId });
      km.value = '';
      saat.value = '';
      sayacYerelGuncelle(v.aracId, v.km, v.saat);
      bilgi.textContent = sayacOzeti(aracBul(v.aracId));
      bildir('Sayaç kaydedildi.');
      APP().verileriYenile();
    });
    kap.appendChild(f.el);
  }

  /* ---------------- Yakıt Gir ---------------- */
  function yakit(kap) {
    baslik(kap, 'Yakıt Gir');
    const f = new Form();
    const bilgi = h('div', { class: 'bilgi-kutu', hidden: true });
    const kmAlan = f.alan('km', 'Km (isteğe bağlı)', sayiGirisi(true));
    const saatAlan = f.alan('saat', 'Saat (isteğe bağlı)', sayiGirisi(false));
    kmAlan.hidden = true;
    saatAlan.hidden = true;
    const sec = aramaliSecim(aracSecenekleri(true), (s) => {
      const a = s ? aracBul(s.deger) : null;
      bilgi.hidden = !a;
      bilgi.textContent = sayacOzeti(a);
      const t = a ? a.sayacTuru : '';
      kmAlan.hidden = !(t === 'KM' || t === 'IKISI');
      saatAlan.hidden = !(t === 'SAAT' || t === 'IKISI');
    }, 'Araç kodu veya plaka yazın…');
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Kaydet');
    f.el.append(
      f.alan('aracId', 'Araç', sec, { zorunlu: true }), bilgi,
      f.alan('litre', 'Litre', sayiGirisi(false), { zorunlu: true }),
      f.alan('tutar', 'Tutar (KDV hariç, TL)', sayiGirisi(false), { zorunlu: true }),
      kmAlan, saatAlan, dugme);
    f.gonderim(dugme, async () => {
      const v = { aracId: sec.deger(), litre: f.sayi('litre'), tutar: f.sayi('tutar') };
      if (!kmAlan.hidden) v.km = f.sayi('km');
      if (!saatAlan.hidden) v.saat = f.sayi('saat');
      await API().cagir('yakitKaydet', v, { istekId: f.istekId });
      ['litre', 'tutar', 'km', 'saat'].forEach((a) => { f.alanlar[a].input.value = ''; });
      sayacYerelGuncelle(v.aracId, v.km, v.saat);
      bilgi.textContent = sayacOzeti(aracBul(v.aracId));
      bildir('Yakıt kaydedildi.');
      APP().verileriYenile();
    });
    kap.appendChild(f.el);
  }

  /* ---------------- İş Emri Aç ---------------- */
  function isEmriYeni(kap) {
    baslik(kap, 'İş Emri Aç');
    const d = veri();
    const f = new Form();
    const sec = aramaliSecim(aracSecenekleri(true), null, 'Araç kodu veya plaka yazın…');
    const turler = (d.listeler && d.listeler.IsEmriTur) || Object.keys(IE_TUR);
    const tur = secimKutusu(turler.map((t) => ({ deger: t, etiket: IE_TUR[t] || t })), 'Ariza onarimi');
    const oncelik = secenekDugmeleri([{ deger: 'Normal', etiket: 'Normal' }, { deger: 'Acil', etiket: 'Acil (araç çalışamaz)' }], 'Normal');
    const sikayet = metinKutusu();

    // Fotoğraflar (0–3)
    const fotolar = [];
    let isleniyor = 0;
    const onizleme = h('div', { class: 'fotolar' });
    const dosyaGirisi = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
    const fotoDugme = h('button', { type: 'button', class: 'btn', onclick: () => dosyaGirisi.click() }, S('kamera', 20), 'Fotoğraf ekle');
    listeAnimasyonu(onizleme, 'liste');
    function fotoCiz() {
      // Her fotoğrafın öğesi bir kez oluşturulur; böylece yalnızca eklenen/kaldırılan hareket eder.
      fotolar.forEach((ft) => {
        if (ft.el) return;
        ft.el = h('div', { class: 'foto' },
          h('img', { src: ft.onizleme, alt: 'Fotoğraf' }),
          h('button', { type: 'button', class: 'foto-kaldir', 'aria-label': 'Fotoğrafı kaldır',
            onclick: () => { fotolar.splice(fotolar.indexOf(ft), 1); fotoCiz(); } }, S('kapat', 18)));
      });
      onizleme.replaceChildren(...fotolar.map((ft) => ft.el));
      fotoDugme.hidden = fotolar.length >= 3;
    }
    dosyaGirisi.addEventListener('change', async () => {
      const dosya = dosyaGirisi.files[0];
      dosyaGirisi.value = '';
      if (!dosya || fotolar.length >= 3) return;
      isleniyor++;
      fotoDugme.disabled = true;
      fotoDugme.textContent = 'Fotoğraf hazırlanıyor…';
      try {
        fotolar.push(await window.KT_FOTO.gorselSikistir(dosya));
        fotoCiz();
      } catch (e) {
        bildir(e.message || 'Dosya türü veya boyutu uygun değil.', 'hata');
      } finally {
        isleniyor--;
        fotoDugme.disabled = false;
        fotoDugme.replaceChildren(S('kamera', 20), 'Fotoğraf ekle');
      }
    });

    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'İş emrini aç');
    f.el.append(
      f.alan('aracId', 'Araç', sec, { zorunlu: true }),
      f.alan('tur', 'Tür', tur, { zorunlu: true }),
      f.alan('oncelik', 'Öncelik', oncelik, { zorunlu: true }),
      f.alan('sikayet', 'Şikâyet', sikayet, { zorunlu: true }),
      f.alan('soforAdi', 'Araç şoförü', metinGirisi({ maxlength: 100, autocomplete: 'off', placeholder: 'Ad soyad' }),
        { aciklama: 'Aracı kullanan şoför. Servis raporunda görünür; sonradan da yazılabilir.' }),
      h('div', { class: 'alan' }, h('span', { class: 'alan-etiket' }, 'Fotoğraf (en çok 3)'), onizleme, h('div', { class: 'dugmeler' }, fotoDugme), dosyaGirisi),
      dugme);
    f.gonderim(dugme, async () => {
      if (isleniyor) { bildir('Fotoğraf hazırlanıyor, lütfen bekleyin.', 'uyari'); return; }
      const sonuc = await API().cagir('isEmriAc', {
        aracId: sec.deger(), tur: f.deger('tur'), oncelik: oncelik.deger(), sikayet: f.deger('sikayet'),
        soforAdi: f.deger('soforAdi') || undefined,
        fotograflar: fotolar.map((ft) => ({ ad: ft.ad, mime: ft.mime, base64: ft.base64 }))
      }, { istekId: f.istekId });
      bildir(sonuc.isEmriNo + ' numaralı iş emri açıldı.');
      APP().verileriYenile();
      location.hash = '#/isemri/' + encodeURIComponent(sonuc.isEmriNo);
    });
    kap.appendChild(f.el);
  }

  /* ---------------- Açık İşler / iş emri listesi ---------------- */
  async function isEmriListe(kap) {
    baslik(kap, 'İş Emirleri');
    const kapsam = sessionStorage.getItem('kt_ie_kapsam') === 'tumu' ? 'tumu' : 'acik';
    const sekme = (deger, etiket) => h('button', {
      type: 'button', class: 'secenek', 'aria-pressed': String(kapsam === deger),
      onclick: () => { sessionStorage.setItem('kt_ie_kapsam', deger); APP().yenidenCiz(); }
    }, etiket);
    kap.appendChild(h('div', { class: 'sekmeler', role: 'group', 'aria-label': 'Liste kapsamı' }, sekme('acik', 'Açık'), sekme('tumu', 'Tümü')));
    kap.appendChild(h('div', { class: 'dugmeler' }, h('a', { class: 'btn btn-birincil', href: '#/isemri/yeni' }, S('arti', 20), 'İş emri aç')));

    const liste = await yukle(kap, () => API().cagir('isEmriListe', { kapsam, limit: 100 }));
    if (!liste || !kap.isConnected) return;
    if (!liste.length) { kap.appendChild(bosMesaj(kapsam === 'acik' ? 'Açık iş emri yok.' : 'Kayıtlı iş emri yok.')); return; }
    const git = (r) => { location.hash = '#/isemri/' + encodeURIComponent(r.isEmriNo); };
    kap.appendChild(tablo([
      { baslik: 'No', deger: (r) => h('a', { href: '#/isemri/' + encodeURIComponent(r.isEmriNo) }, r.isEmriNo) },
      { baslik: 'Araç', deger: (r) => aracGosterim(r.aracId, r.plaka) },
      { baslik: 'Şikâyet', deger: (r) => (r.sikayet.length > 70 ? r.sikayet.slice(0, 70) + '…' : r.sikayet) },
      { baslik: 'Durum', deger: (r) => h('span', { class: 'grup' }, r.oncelik === 'Acil' ? rozet('Acil', 'hata') : null, ieDurumRozet(r.durum)) },
      { baslik: 'Açılış', deger: (r) => B.tarih(r.acilisTarihi) }
    ], liste, git));
  }

  /* ---------------- İş Emri Detayı ---------------- */
  async function isEmriDetay(kap, no) {
    baslik(kap, 'İş Emri ' + no, '#/isemri/liste');
    const d = await yukle(kap, () => API().cagir('isEmriDetay', { isEmriNo: no }));
    if (!d || !kap.isConnected) return;
    const ie = d.isEmri;
    const oy = ofisMi();
    const kapali = KAPALI.includes(ie.durum);
    const yenile = () => APP().yenidenCiz();

    // Servis raporu (yazdırılabilir / PDF)
    kap.appendChild(h('div', { class: 'dugmeler', style: 'margin-top:-8px' },
      h('a', { class: 'btn btn-kucuk', href: '#/rapor/' + encodeURIComponent(no) }, S('belge', 18), 'Servis raporu')));

    // Bilgiler
    kap.appendChild(h('div', { class: 'kart' },
      h('div', { class: 'dugmeler', style: 'margin-top:0' }, ie.oncelik === 'Acil' ? rozet('Acil', 'hata') : null, ieDurumRozet(ie.durum)),
      h('dl', { class: 'bilgi-listesi' },
        h('dt', null, 'Araç'), h('dd', null, h('a', { href: '#/arac/' + encodeURIComponent(ie.aracId), style: 'text-decoration:none;color:inherit' }, aracGosterim(ie.aracId, ie.plaka, ie.aracTur))),
        h('dt', null, 'Tür'), h('dd', null, IE_TUR[ie.tur] || ie.tur),
        h('dt', null, 'Açılış'), h('dd', null, B.tarihSaat(ie.acilisTarihi), ie.acanKullanici ? ' · ' + ie.acanKullanici : ''),
        h('dt', null, 'Şikâyet'), h('dd', null, ie.sikayet),
        ie.soforAdi ? [h('dt', null, 'Şoför'), h('dd', null, ie.soforAdi)] : null,
        ie.kapanisTarihi ? [h('dt', null, 'Kapanış'), h('dd', null, B.tarihSaat(ie.kapanisTarihi), ie.kapatanKullanici ? ' · ' + ie.kapatanKullanici : '')] : null,
        ie.kapanisKm !== '' && ie.kapanisKm !== undefined ? [h('dt', null, 'Kapanış km'), h('dd', null, B.km(ie.kapanisKm))] : null,
        ie.kapanisSaat !== '' && ie.kapanisSaat !== undefined ? [h('dt', null, 'Kapanış saat'), h('dd', null, B.saat(ie.kapanisSaat))] : null)));

    if (kapali) kap.appendChild(h('div', { class: 'uyari-kutu' }, 'Bu iş emri kapalı. Değişiklik yapılamaz.'));

    // Bölümler ayrı kartlarda. Bilgisayarda iki sütun: solda iş, sağda maliyet ve kapatma.
    const sol = h('div', { class: 'ie-sutun ie-sol' });
    const sag = h('div', { class: 'ie-sutun ie-sag' });
    const bolum = (sutun, simge, metin, sinif) => {
      const b = h('section', { class: 'kart bolum' + (sinif ? ' ' + sinif : ''), 'aria-label': metin }, h('h2', null, S(simge, 20), metin));
      sutun.appendChild(b);
      return b;
    };

    // Fotoğraflar
    if (d.fotograflar.length) {
      const kutu = h('div', { class: 'fotolar' });
      d.fotograflar.forEach((b) => {
        const f = h('button', { type: 'button', class: 'foto', 'aria-label': 'Fotoğrafı büyüt' }, 'Yükleniyor…');
        kutu.appendChild(f);
        fotoYukle(f, b);
      });
      bolum(sol, 'kamera', 'Fotoğraflar').appendChild(kutu);
    }

    // Teşhis ve durum
    const bTeshis = bolum(sol, 'kalem', 'Teşhis, yapılan işlem ve durum');
    if (!kapali) {
      const f = new Form();
      const teshis = metinKutusu({ value: ie.teshis || '' });
      const yapilan = metinKutusu({ value: ie.yapilanIslem || '', placeholder: 'Ör. Hidrolik pompa contası değiştirildi, sızdırmazlık testi yapıldı.' });
      const sofor = metinGirisi({ value: ie.soforAdi || '', maxlength: 100, placeholder: 'Ad soyad' });
      const dugme = h('button', { type: 'submit', class: 'btn' }, 'Kaydet');
      f.el.append(
        f.alan('teshis', 'Teşhis', teshis, { aciklama: 'Sorun ne?' }),
        f.alan('yapilanIslem', 'Yapılan işlem', yapilan, { aciklama: 'Ne yapıldı? Servis raporunda görünür; "Tamamlandı" için gerekli.' }),
        f.alan('soforAdi', 'Araç şoförü', sofor),
        dugme);
      f.gonderim(dugme, async () => {
        await API().cagir('isEmriGuncelle', {
          isEmriNo: no, teshis: f.deger('teshis'), yapilanIslem: f.deger('yapilanIslem'), soforAdi: f.deger('soforAdi')
        }, { istekId: f.istekId });
        bildir('Kaydedildi.');
        yenile();
      });
      bTeshis.appendChild(f.el);

      const gecisler = (IE_GECIS[ie.durum] || []).filter((g) => g !== 'Iptal' || rol() === 'Yonetici');
      if (gecisler.length) {
        const dugmeler = gecisler.map((g) => h('button', {
          type: 'button', class: 'btn ' + (g === 'Iptal' ? 'btn-tehlike' : g === 'Tamamlandi' ? 'btn-basari' : ''),
          onclick: async (e) => {
            const b = e.currentTarget;
            // Servis raporu: "Tamamlandı" için yapılan işlem kaydedilmiş olmalı (sunucu da kontrol eder)
            // (Alan cevapta yoksa Google tarafı henüz eski sürümdür; o zaman engellenmez.)
            if (g === 'Tamamlandi' && 'yapilanIslem' in ie && !String(ie.yapilanIslem || '').trim()) {
              f.temizle();
              f.hata('yapilanIslem', f.deger('yapilanIslem')
                ? 'Önce "Kaydet"e basın, sonra "Tamamlandı" deyin.'
                : 'Tamamlandı demeden önce yapılan işlemi yazıp "Kaydet"e basın.');
              return;
            }
            if (g === 'Iptal' && !(await onayIste('İş emri iptal edilecek. Bu işlem geri alınamaz. Emin misiniz?', 'İptal et', 'Vazgeç', true))) return;
            b.disabled = true;
            try {
              await API().cagir('isEmriGuncelle', { isEmriNo: no, durum: g });
              bildir('Durum: ' + IE_DURUM[g]);
              if (g === 'Iptal') APP().verileriYenile();
              yenile();
            } catch (h2) {
              b.disabled = false;
              if (h2.kod !== 'OTURUM_YOK') bildir(h2.mesaj, 'hata');
            }
          }
        }, IE_DURUM[g], S('sag', 18)));
        bTeshis.appendChild(h('div', { class: 'dugmeler', role: 'group', 'aria-label': 'Durumu değiştir' }, dugmeler));
      } else if (ie.durum === 'DisServiste') {
        bTeshis.appendChild(h('p', { class: 'soluk' }, 'Araç dış serviste. Dönüş kaydedilince iş emri "Onarımda" olur.'));
      }
    } else {
      bTeshis.appendChild(h('dl', { class: 'bilgi-listesi' },
        h('dt', null, 'Teşhis'), h('dd', null, ie.teshis || h('span', { class: 'soluk' }, 'Yazılmamış')),
        h('dt', null, 'Yapılan işlem'), h('dd', null, ie.yapilanIslem || h('span', { class: 'soluk' }, 'Yazılmamış'))));
    }

    // İşçilik
    const bIscilik = bolum(sol, 'anahtar', 'İşçilik');
    if (d.iscilik.length) {
      const sutunlar = [
        { baslik: 'Tarih', deger: (r) => B.tarih(r.tarih) },
        { baslik: 'Çalışan', deger: (r) => r.calisan },
        { baslik: 'Saat', deger: (r) => B.sayi(r.saat), sinif: 'sayi' }
      ];
      if (oy) sutunlar.push({ baslik: 'Tutar', deger: (r) => B.para(r.tutar), sinif: 'sayi' });
      bIscilik.appendChild(tablo(sutunlar, d.iscilik));
    } else {
      bIscilik.appendChild(bosMesaj('İşçilik girilmemiş.'));
    }
    if (!kapali) {
      const f = new Form();
      const dugme = h('button', { type: 'submit', class: 'btn' }, 'İşçilik ekle');
      f.el.append(
        h('div', { class: 'iki-sutun' },
          f.alan('saat', 'Saat', sayiGirisi(false, { placeholder: 'Ör. 1,5' }), { zorunlu: true, aciklama: 'Çeyrek saat adımlarla (0,25 – 24)' }),
          f.alan('tarih', 'Tarih', tarihGirisi(B.bugun()))),
        dugme);
      f.gonderim(dugme, async () => {
        await API().cagir('iscilikEkle', { isEmriNo: no, saat: f.sayi('saat'), tarih: f.deger('tarih') || undefined }, { istekId: f.istekId });
        bildir('İşçilik eklendi.');
        yenile();
      });
      bIscilik.appendChild(f.el);
    }

    // Parçalar
    if (oy || d.parcaHareketleri.length) {
      const bParca = bolum(sol, 'paket', 'Parçalar');
      if (d.parcaHareketleri.length) {
        const sutunlar = [
          { baslik: 'Tarih', deger: (r) => B.tarih(r.tarih) },
          { baslik: 'Parça', deger: (r) => r.parcaKodu + ' · ' + r.parcaAdi + (r.tur === 'IADE' ? ' (iade)' : '') },
          { baslik: 'Miktar', deger: (r) => B.sayi(r.miktar) + ' ' + (r.birim || ''), sinif: 'sayi' }
        ];
        if (oy) {
          sutunlar.push({ baslik: 'Birim maliyet', deger: (r) => B.para(r.birimMaliyet), sinif: 'sayi' });
          sutunlar.push({ baslik: 'Tutar', deger: (r) => B.para(r.tutar), sinif: 'sayi' });
        }
        bParca.appendChild(tablo(sutunlar, d.parcaHareketleri));
      } else {
        bParca.appendChild(bosMesaj('Parça çıkışı yapılmamış.'));
      }
      if (oy && !kapali) {
        const f = new Form();
        const stokBilgi = h('div', { class: 'bilgi-kutu', hidden: true });
        const parca = aramaliSecim(parcaSecenekleri(), (s) => {
          stokBilgi.hidden = !s;
          if (s) stokBilgi.textContent = 'Mevcut stok: ' + B.sayi(s.nesne.stok) + ' ' + s.nesne.birim;
        }, 'Parça kodu veya adı yazın…');
        const dugme = h('button', { type: 'submit', class: 'btn' }, 'Parça çıkışı yap');
        f.el.append(f.alan('parcaKodu', 'Parça', parca, { zorunlu: true }), stokBilgi,
          f.alan('miktar', 'Miktar', sayiGirisi(false), { zorunlu: true }), dugme);
        f.gonderim(dugme, async () => {
          const s = await API().cagir('parcaCikis', { isEmriNo: no, parcaKodu: parca.deger(), miktar: f.sayi('miktar') }, { istekId: f.istekId });
          bildir('Parça çıkışı yapıldı: ' + B.para(s.tutar) + '. Kalan stok: ' + B.sayi(s.kalanStok));
          const yp = (veri().parcalar || []).find((x) => x.parcaKodu === parca.deger());
          if (yp) yp.stok = s.kalanStok;
          APP().verileriYenile();
          yenile();
        });
        bParca.appendChild(f.el);
      }
    }

    // Dış servis
    const bDis = bolum(sol, 'kamyon', 'Dış servis');
    d.disServis.forEach((ds) => bDis.appendChild(disServisKarti(ds, ie, oy, kapali, yenile)));
    if (!d.disServis.length) bDis.appendChild(bosMesaj('Dış servis kaydı yok.'));
    if (!kapali && DIS_SERVISE_GONDERILEBILIR.includes(ie.durum)) {
      const f = new Form();
      const firma = aramaliSecim(firmaSecenekleri(), null, 'Firma adı yazın…');
      const dugme = h('button', { type: 'submit', class: 'btn' }, 'Dış servise gönder');
      f.el.append(
        f.alan('firmaId', 'Firma', firma, { zorunlu: true }),
        f.alan('yapilanIs', 'Yapılacak iş', metinKutusu(), { zorunlu: true }),
        dugme);
      f.gonderim(dugme, async () => {
        await API().cagir('disServiseGonder', { isEmriNo: no, firmaId: firma.deger(), yapilanIs: f.deger('yapilanIs') }, { istekId: f.istekId });
        bildir('Araç dış servise gönderildi.');
        APP().verileriYenile();
        yenile();
      });
      bDis.appendChild(h('details', { class: 'diger' }, h('summary', null, 'Dış servise gönder'), f.el));
    }

    // Maliyet ve kapatma (Ofis / Yönetici) – sağ sütun
    if (oy && d.maliyet) {
      bolum(sag, 'fatura', 'Maliyet özeti', 'vurgulu').appendChild(h('table', { class: 'maliyet' }, h('tbody', null,
        h('tr', null, h('td', null, 'Parça'), h('td', { class: 'sayi' }, B.para(d.maliyet.parca))),
        h('tr', null, h('td', null, 'İşçilik'), h('td', { class: 'sayi' }, B.para(d.maliyet.iscilik))),
        h('tr', null, h('td', null, 'Dış servis (KDV hariç)'), h('td', { class: 'sayi' }, B.para(d.maliyet.disServis))),
        h('tr', { class: 'toplam' }, h('td', null, 'Toplam'), h('td', { class: 'sayi' }, B.para(d.maliyet.toplam))))));
    }
    if (oy && !kapali) bolum(sag, 'tamam', 'İş emrini kapat').appendChild(kapatmaFormu(ie, yenile));

    // Sağ sütunda bir şey yoksa (ör. kademe sorumlusu) tek sütun
    kap.appendChild(h('div', { class: 'ie-izgara' + (sag.childElementCount ? '' : ' tek') }, sol, sag.childElementCount ? sag : null));
  }

  function disServisKarti(ds, ie, oy, kapali, yenile) {
    const kart = h('div', { class: 'kart' },
      h('h3', { style: 'margin-top:0' }, ds.kayitId + ' · ' + (ds.firmaAdi || ds.firmaId)),
      h('dl', { class: 'bilgi-listesi' },
        h('dt', null, 'Yapılan iş'), h('dd', null, ds.yapilanIs),
        h('dt', null, 'Gönderim'), h('dd', null, B.tarih(ds.gonderimTarihi)),
        h('dt', null, 'Dönüş'), h('dd', null, ds.donusTarihi ? B.tarih(ds.donusTarihi) : rozet('Dışarıda', 'ana')),
        ds.faturaNo ? [h('dt', null, 'Fatura no'), h('dd', null, ds.faturaNo)] : null,
        ds.faturaTarihi ? [h('dt', null, 'Fatura tarihi'), h('dd', null, B.tarih(ds.faturaTarihi))] : null,
        oy && ds.kdvHaricTutar !== '' && ds.kdvHaricTutar !== undefined ? [
          h('dt', null, 'KDV hariç'), h('dd', null, B.para(ds.kdvHaricTutar)),
          h('dt', null, 'KDV'), h('dd', null, B.oran(ds.kdvOrani) + ' · ' + B.para(ds.kdvTutari)),
          h('dt', null, 'Genel toplam'), h('dd', null, B.para(ds.genelToplam)),
          h('dt', null, 'Ödeme'), h('dd', null, ODEME[ds.odemeDurumu] || ds.odemeDurumu || '')] : null,
        !oy && ds.faturaDosyasiVar ? [h('dt', null, 'Fatura dosyası'), h('dd', null, 'Yüklendi')] : null));

    if (oy && ds.faturaDosyasi) {
      kart.appendChild(h('div', { class: 'dugmeler' },
        h('button', { type: 'button', class: 'btn btn-kucuk', onclick: () => dosyaAc(ds.faturaDosyasi) }, S('belge', 18), 'Faturayı gör')));
    }

    if (!kapali && !ds.donusTarihi) {
      const f = new Form();
      const dosya = h('input', { type: 'file', accept: 'application/pdf,image/*' });
      const dugme = h('button', { type: 'submit', class: 'btn' }, 'Dönüşü kaydet');
      f.el.append(
        f.alan('donusTarihi', 'Dönüş tarihi', tarihGirisi(B.bugun())),
        f.alan('dosya', 'Fatura fotoğrafı veya PDF (isteğe bağlı)', dosya),
        dugme);
      f.gonderim(dugme, async () => {
        const v = { kayitId: ds.kayitId, donusTarihi: f.deger('donusTarihi') || undefined };
        if (dosya.files[0]) v.dosya = await dosyaHazirlaVeyaHata(f, dosya.files[0]);
        await API().cagir('disServisDonus', v, { istekId: f.istekId });
        bildir('Dönüş kaydedildi.');
        APP().verileriYenile();
        yenile();
      });
      kart.appendChild(h('details', { class: 'diger' }, h('summary', null, 'Dönüş kaydet'), f.el));
    }

    if (oy && !kapali) {
      const d = veri();
      const f = new Form();
      const oranlar = ((d.listeler && d.listeler.KdvOrani) || [0, 0.01, 0.1, 0.2]).map((o) => ({ deger: Number(o), etiket: B.oran(o) }));
      const varsayilan = ds.kdvOrani !== '' && ds.kdvOrani !== undefined ? Number(ds.kdvOrani) : (d.parametreler ? d.parametreler.varsayilanKdvOrani : 0.2);
      const dosya = h('input', { type: 'file', accept: 'application/pdf,image/*' });
      const dugme = h('button', { type: 'submit', class: 'btn' }, 'Fatura bilgisini kaydet');
      f.el.append(
        f.alan('faturaNo', 'Fatura no', metinGirisi({ value: ds.faturaNo || '' }), { zorunlu: true }),
        f.alan('faturaTarihi', 'Fatura tarihi', tarihGirisi(ds.faturaTarihi || B.bugun()), { zorunlu: true }),
        f.alan('kdvHaricTutar', 'KDV hariç tutar (TL)', sayiGirisi(false, { value: ds.kdvHaricTutar !== '' && ds.kdvHaricTutar !== undefined ? B.sayi(ds.kdvHaricTutar) : '' }), { zorunlu: true }),
        f.alan('kdvOrani', 'KDV oranı', secimKutusu(oranlar, varsayilan), { zorunlu: true }),
        f.alan('dosya', 'Fatura dosyası (isteğe bağlı)', dosya),
        dugme);
      f.gonderim(dugme, async () => {
        const v = {
          kayitId: ds.kayitId, faturaNo: f.deger('faturaNo'), faturaTarihi: f.deger('faturaTarihi'),
          kdvHaricTutar: f.sayi('kdvHaricTutar'), kdvOrani: Number(f.deger('kdvOrani'))
        };
        if (dosya.files[0]) v.dosya = await dosyaHazirlaVeyaHata(f, dosya.files[0]);
        const s = await API().cagir('faturaGir', v, { istekId: f.istekId });
        bildir('Fatura kaydedildi. Genel toplam: ' + B.para(s.genelToplam));
        yenile();
      });
      kart.appendChild(h('details', { class: 'diger' }, h('summary', null, ds.faturaNo ? 'Fatura bilgisini düzelt' : 'Fatura bilgisi gir'), f.el));
    }
    return kart;
  }

  async function dosyaHazirlaVeyaHata(form, dosya) {
    try {
      return await window.KT_FOTO.belgeHazirla(dosya);
    } catch (e) {
      throw { kod: 'DOGRULAMA', alan: 'dosya', mesaj: 'Dosya türü veya boyutu uygun değil.' };
    }
  }

  function kapatmaFormu(ie, yenile) {
    const f = new Form();
    const t = ie.sayacTuru;
    const kmGerek = t === 'KM' || t === 'IKISI';
    const saatGerek = t === 'SAAT' || t === 'IKISI';
    const son = [];
    if (ie.guncelKm !== null && ie.guncelKm !== undefined) son.push(B.km(ie.guncelKm));
    if (ie.guncelSaat !== null && ie.guncelSaat !== undefined) son.push(B.saat(ie.guncelSaat));
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'İş emrini kapat');
    f.el.append(
      son.length ? h('div', { class: 'bilgi-kutu' }, 'Aracın son değeri: ' + son.join(' · ')) : null,
      kmGerek ? f.alan('km', 'Güncel km', sayiGirisi(true), { zorunlu: true, bosMesaj: 'Kapanış için aracın güncel km/saat değerini girin.' }) : null,
      saatGerek ? f.alan('saat', 'Güncel saat', sayiGirisi(false), { zorunlu: true, bosMesaj: 'Kapanış için aracın güncel km/saat değerini girin.' }) : null,
      dugme);
    f.gonderim(dugme, async () => {
      const v = { isEmriNo: ie.isEmriNo };
      if (kmGerek) v.km = f.sayi('km');
      if (saatGerek) v.saat = f.sayi('saat');
      if (!(await onayIste(ie.isEmriNo + ' kapatılacak ve maliyeti sabitlenecek. Bu işlem geri alınamaz. Devam edilsin mi?', 'Kapat', 'Vazgeç', true))) return;
      const s = await API().cagir('isEmriKapat', v, { istekId: f.istekId });
      bildir('İş emri kapatıldı. Toplam maliyet: ' + B.para(s.maliyet.toplam));
      konfeti();
      APP().verileriYenile();
      yenile();
    });
    return f.el;
  }

  /* ---------------- Servis raporu (proje sahibinin isteğiyle eklendi) ---------------- */
  // Bir iş emrinin yazdırılabilir servis fişi: araç, iş, şoför, yapılan işlem, tamiri yapan, parçalar,
  // dış servis ve (yalnızca Ofis/Yönetici) maliyet. "Yazdır" tarayıcının yazdırma penceresini açar (PDF de oradan).
  async function servisRaporu(kap, no) {
    const geriBaglanti = () => h('a', { class: 'geri', href: '#/isemri/' + encodeURIComponent(no) }, S('sol', 18), 'İş emrine dön');
    const isEmriBolumu = h('div', { class: 'rapor-bolum', id: 'rapor-isemri', role: 'tabpanel' });
    kap.appendChild(isEmriBolumu);
    const cubuk = h('div', { class: 'rapor-cubuk' }, geriBaglanti());
    isEmriBolumu.appendChild(cubuk);
    const d = await yukle(isEmriBolumu, () => API().cagir('isEmriDetay', { isEmriNo: no }));
    if (!d || !kap.isConnected) return;
    const ie = d.isEmri;
    const oy = ofisMi();

    // Ofis/Yönetici: aynı ekranda ikinci sekme olarak ay sonu, tüm araçların maliyet özeti
    if (oy) {
      const ayBolumu = h('div', { class: 'rapor-bolum', id: 'rapor-aylik', role: 'tabpanel', hidden: true });
      let ay = String(ie.acilisTarihi || '').slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ay) || ay > buAyMetni()) ay = buAyMetni();
      let yuklendi = false;
      const ayCiz = async (yeniAy) => {
        ay = yeniAy;
        ayBolumu.replaceChildren();
        await aylikRaporIcerik(ayBolumu, ay, ayCiz, geriBaglanti());
      };
      const sekme = (metin, bolum) => h('button', { type: 'button', class: 'secenek', role: 'tab', 'aria-controls': bolum.id }, metin);
      const s1 = sekme('Bu iş emri', isEmriBolumu);
      const s2 = sekme('Ay sonu: tüm araçlar', ayBolumu);
      const sec = (hangi) => {
        const ikinci = hangi === 2;
        s1.setAttribute('aria-pressed', String(!ikinci)); s1.setAttribute('aria-selected', String(!ikinci));
        s2.setAttribute('aria-pressed', String(ikinci)); s2.setAttribute('aria-selected', String(ikinci));
        isEmriBolumu.hidden = ikinci;
        ayBolumu.hidden = !ikinci;
        if (ikinci && !yuklendi) { yuklendi = true; ayCiz(ay); }
      };
      s1.addEventListener('click', () => sec(1));
      s2.addEventListener('click', () => sec(2));
      kap.insertBefore(h('div', { class: 'secenekler rapor-sekmeler', role: 'tablist', 'aria-label': 'Rapor türü' }, s1, s2), isEmriBolumu);
      kap.appendChild(ayBolumu);
      sec(1);
    }
    const bos = (v) => (v === null || v === undefined || String(v).trim() === '' ? '—' : v);
    const satir = (etiket, deger) => [h('dt', null, etiket), h('dd', null, deger === null || deger === undefined || deger === '' ? '—' : deger)];

    cubuk.appendChild(h('button', { type: 'button', class: 'btn btn-birincil', onclick: () => window.print() }, S('belge', 20), 'Yazdır / PDF olarak kaydet'));

    // Tamiri yapan: işçilik girenler, kişi başına toplam saat (ve tutar)
    const kisiler = {};
    d.iscilik.forEach((r) => {
      const k = r.calisan || 'Belirtilmemiş';
      kisiler[k] = kisiler[k] || { saat: 0, tutar: 0 };
      kisiler[k].saat += Number(r.saat) || 0;
      kisiler[k].tutar += Number(r.tutar) || 0;
    });
    const tamirciler = Object.keys(kisiler);
    const kapanis = ie.kapanisTarihi ? B.tarihSaat(ie.kapanisTarihi) : (ie.durum === 'Iptal' ? 'İptal edildi' : 'Açık (' + (IE_DURUM[ie.durum] || ie.durum) + ')');
    const sayac = [ie.kapanisKm !== '' && ie.kapanisKm !== undefined ? B.km(ie.kapanisKm) : null,
      ie.kapanisSaat !== '' && ie.kapanisSaat !== undefined ? B.saat(ie.kapanisSaat) : null].filter(Boolean).join(' · ');

    const parcaSutun = [
      { baslik: 'Parça', deger: (r) => r.parcaKodu + ' · ' + (r.parcaAdi || '') + (r.tur === 'IADE' ? ' (iade)' : '') },
      { baslik: 'Miktar', deger: (r) => B.sayi(r.miktar) + ' ' + (r.birim || ''), sinif: 'sayi' }
    ];
    if (oy) {
      parcaSutun.push({ baslik: 'Birim maliyet', deger: (r) => B.para(r.birimMaliyet), sinif: 'sayi' });
      parcaSutun.push({ baslik: 'Tutar', deger: (r) => (r.tur === 'IADE' ? '−' : '') + B.para(r.tutar), sinif: 'sayi' });
    }
    const basitTablo = (sutunlar, satirlar) => h('table', { class: 'rapor-tablo' },
      h('thead', null, h('tr', null, sutunlar.map((s) => h('th', { class: s.sinif || null }, s.baslik)))),
      h('tbody', null, satirlar.map((r) => h('tr', null, sutunlar.map((s) => h('td', { class: s.sinif || null }, s.deger(r)))))));

    const bolumBasligi = (metin) => h('h2', { class: 'rapor-baslik' }, metin);
    const simdi = new Date();
    const kullanici = (veri().kullanici || {}).adSoyad || '';

    const belge = h('article', { class: 'rapor', 'aria-label': 'Servis raporu ' + no },
      h('header', { class: 'rapor-ust' },
        h('div', null,
          h('div', { class: 'rapor-tur' }, 'SERVİS RAPORU'),
          h('h1', null, ie.isEmriNo)),
        h('div', { class: 'rapor-ust-sag' },
          plaka(ie.plaka, true),
          h('div', { class: 'rapor-arac' }, ie.aracId + (ie.aracTur ? ' · ' + ie.aracTur : '')))),

      h('dl', { class: 'rapor-bilgi' },
        satir('Araç plakası', ie.plaka),
        satir('Araç türü', ie.aracTur),
        satir('İş türü', IE_TUR[ie.tur] || ie.tur),
        satir('Öncelik', ie.oncelik),
        satir('Araç şoförü', ie.soforAdi),
        satir('Tamiri yapan', tamirciler.length ? tamirciler.join(', ') : ''),
        satir('Açılış', B.tarihSaat(ie.acilisTarihi)),
        satir('Kapanış', kapanis),
        sayac ? satir('Kapanış sayacı', sayac) : null),

      bolumBasligi('Şikâyet'),
      h('p', { class: 'rapor-metin' }, bos(ie.sikayet)),
      bolumBasligi('Teşhis'),
      h('p', { class: 'rapor-metin' }, bos(ie.teshis)),
      bolumBasligi('Yapılan işlem'),
      h('p', { class: 'rapor-metin rapor-vurgu' }, bos(ie.yapilanIslem)),

      bolumBasligi('Tamiri yapan ve işçilik'),
      tamirciler.length
        ? basitTablo([
          { baslik: 'Ad soyad', deger: (k) => k },
          { baslik: 'Süre', deger: (k) => B.sayi(kisiler[k].saat) + ' saat', sinif: 'sayi' }
        ].concat(oy ? [{ baslik: 'Tutar', deger: (k) => B.para(kisiler[k].tutar), sinif: 'sayi' }] : []), tamirciler)
        : h('p', { class: 'rapor-metin' }, 'İşçilik girilmemiş.'),

      bolumBasligi('Kullanılan parçalar'),
      d.parcaHareketleri.length ? basitTablo(parcaSutun, d.parcaHareketleri) : h('p', { class: 'rapor-metin' }, 'Parça kullanılmadı.'),

      d.disServis.length ? [
        bolumBasligi('Dış servis'),
        basitTablo([
          { baslik: 'Firma', deger: (r) => r.firmaAdi || r.firmaId },
          { baslik: 'Yapılan iş', deger: (r) => r.yapilanIs },
          { baslik: 'Gönderim / dönüş', deger: (r) => B.tarih(r.gonderimTarihi) + ' → ' + (r.donusTarihi ? B.tarih(r.donusTarihi) : 'dışarıda') }
        ].concat(oy ? [{ baslik: 'KDV hariç', deger: (r) => (r.kdvHaricTutar !== '' && r.kdvHaricTutar !== undefined ? B.para(r.kdvHaricTutar) : 'fatura bekleniyor'), sinif: 'sayi' }] : []), d.disServis)
      ] : null,

      oy && d.maliyet ? [
        bolumBasligi('Maliyet' + (ie.durum === 'Kapatildi' ? '' : ' (iş emri açık; şu ana kadar)')),
        h('table', { class: 'maliyet rapor-maliyet' }, h('tbody', null,
          h('tr', null, h('td', null, 'Parça'), h('td', { class: 'sayi' }, B.para(d.maliyet.parca))),
          h('tr', null, h('td', null, 'İşçilik'), h('td', { class: 'sayi' }, B.para(d.maliyet.iscilik))),
          h('tr', null, h('td', null, 'Dış servis (KDV hariç)'), h('td', { class: 'sayi' }, B.para(d.maliyet.disServis))),
          h('tr', { class: 'toplam' }, h('td', null, 'Toplam'), h('td', { class: 'sayi' }, B.para(d.maliyet.toplam)))))
      ] : null,

      h('div', { class: 'rapor-imzalar' },
        [['Araç şoförü', ie.soforAdi], ['Tamiri yapan', tamirciler.join(', ')], ['Onaylayan', '']].map(([etiket, ad]) =>
          h('div', { class: 'rapor-imza' }, h('div', { class: 'rapor-imza-cizgi' }), h('div', { class: 'rapor-imza-etiket' }, etiket), h('div', { class: 'rapor-imza-ad' }, ad || ' ')))),

      h('footer', { class: 'rapor-alt' },
        'Kademe Takip · Rapor tarihi: ' + B.tarihSaat(isoGun(simdi) + 'T' + String(simdi.getHours()).padStart(2, '0') + ':' + String(simdi.getMinutes()).padStart(2, '0')) +
        (kullanici ? ' · Hazırlayan: ' + kullanici : '')));
    isEmriBolumu.appendChild(belge);
    if (oy) isEmriBolumu.appendChild(kayitSilBolumu(d));
  }

  /* ---------------- Servis raporundan kayıt silme (proje sahibinin isteği; Ofis/Yönetici) ---------------- */
  // Sunucu satırı kaldırmaz, içeriğini temizler; silinen kaydın tamamı Log sekmesine yazılır (KayitSil.gs).
  function silmeHatasi(e) {
    if (!e || e.kod === 'IPTAL' || e.kod === 'OTURUM_YOK') return;
    bildir(e.kod === 'DOGRULAMA' && e.mesaj === 'Geçersiz işlem.'
      ? 'Silme için Google tarafındaki kodun güncellenmesi gerekiyor (KayitSil.gs ekleyip "Dağıt → Dağıtımları yönet → Yeni sürüm").'
      : (e.mesaj || 'Beklenmeyen bir hata oluştu'), 'hata');
  }

  /** Onay sorar, silme işlemini çağırır. Döner: başarılıysa sunucu cevabı, değilse null. */
  async function silmeOnayliCagir(dugme, mesaj, islem, veriler) {
    const onay = await onayIste(mesaj, 'Evet, sil', 'Vazgeç', true);
    if (!onay) return null;
    const eski = Array.from(dugme.childNodes);
    dugme.disabled = true;
    dugme.textContent = 'Siliniyor…';
    try {
      return await API().cagir(islem, veriler);
    } catch (e) {
      silmeHatasi(e);
      return null;
    } finally {
      if (dugme.isConnected) { dugme.disabled = false; dugme.replaceChildren(...eski); }
    }
  }

  function isEmriSilDugmesi(isEmriNo, kucuk, sonra) {
    const dugme = h('button', { type: 'button', class: 'btn btn-tehlike' + (kucuk ? ' btn-kucuk' : ''), 'aria-label': isEmriNo + ' iş emrini sil' },
      S('kapat', kucuk ? 16 : 20), kucuk ? 'Sil' : 'İş emrini tamamen sil');
    dugme.addEventListener('click', async (e) => {
      e.stopPropagation();
      const s = await silmeOnayliCagir(dugme,
        isEmriNo + ' iş emri ve ona bağlı bütün işçilik, parça ve dış servis kayıtları silinecek. ' +
        'Kullanılan parçalar stoğa geri döner. Bu işlem geri alınamaz (silinenler Log sekmesinde kalır). Silinsin mi?',
        'isEmriSil', { isEmriNo });
      if (!s) return;
      const n = s.silinen || {};
      bildir(isEmriNo + ' silindi' + (n.iscilik || n.parca || n.disServis
        ? ' (' + [n.iscilik ? n.iscilik + ' işçilik' : '', n.parca ? n.parca + ' parça' : '', n.disServis ? n.disServis + ' dış servis' : ''].filter(Boolean).join(', ') + ' kaydıyla).'
        : '.'));
      APP().verileriYenile();
      sonra();
    });
    return dugme;
  }

  function kayitSilBolumu(d) {
    const ie = d.isEmri;
    const satirSil = (tur, kayitId, aciklama) => {
      const dugme = h('button', { type: 'button', class: 'btn btn-tehlike btn-kucuk', 'aria-label': aciklama + ' sil' }, S('kapat', 16), 'Sil');
      dugme.addEventListener('click', async () => {
        const ek = tur === 'parca' ? ' Parça stoğa geri döner.' : tur === 'disServis' ? ' Araç hâlâ dışarıda görünüyorsa durumu düzeltilir.' : '';
        const s = await silmeOnayliCagir(dugme, aciklama + ' silinecek.' + ek + ' Silinsin mi?', 'kayitSil', { tur, kayitId });
        if (!s) return;
        bildir('Kayıt silindi.');
        APP().verileriYenile();
        APP().yenidenCiz();
      });
      return dugme;
    };
    const liste = (baslikMetni, satirlar) => [
      h('h3', null, baslikMetni),
      satirlar.length
        ? h('ul', { class: 'sil-liste' }, satirlar.map(([metin, dugme]) => h('li', null, h('span', null, metin), dugme)))
        : h('p', { class: 'soluk' }, 'Kayıt yok.')];

    return h('section', { class: 'kart kayit-sil', 'aria-label': 'Kayıt sil' },
      h('h2', { style: 'margin-top:0' }, 'Kayıt sil'),
      h('p', { class: 'soluk' }, 'Yanlış girilmiş bir satırı silebilirsiniz. Bu bölüm yazdırılmaz.'),
      liste('İşçilik', d.iscilik.map((r) => {
        const m = B.tarih(r.tarih) + ' · ' + (r.calisan || 'Belirtilmemiş') + ' · ' + B.sayi(r.saat) + ' saat' + (r.tutar !== undefined ? ' · ' + B.para(r.tutar) : '');
        return [m, satirSil('iscilik', r.kayitId, 'İşçilik kaydı (' + m + ')')];
      })),
      liste('Parça', d.parcaHareketleri.map((r) => {
        const m = r.parcaKodu + ' · ' + (r.parcaAdi || '') + ' · ' + B.sayi(r.miktar) + ' ' + (r.birim || '') + (r.tur === 'IADE' ? ' (iade)' : '');
        return [m, satirSil('parca', r.hareketId, 'Parça kaydı (' + m + ')')];
      })),
      liste('Dış servis', d.disServis.map((r) => {
        const m = (r.firmaAdi || r.firmaId) + ' · ' + r.yapilanIs + ' · ' + B.tarih(r.gonderimTarihi);
        return [m, satirSil('disServis', r.kayitId, 'Dış servis kaydı (' + m + ')')];
      })),
      h('div', { class: 'dugmeler', style: 'margin-top:16px' },
        isEmriSilDugmesi(ie.isEmriNo, false, () => { location.hash = '#/raporlar'; })));
  }

  /* ---------------- Aylık araç maliyet raporu (proje sahibinin isteğiyle eklendi) ---------------- */
  // Seçilen ayda her araca yapılan harcama tek sayfada: parça, işçilik, dış servis, yakıt, km. Ofis/Yönetici.
  // Yazdırınca yatay A4 (css: .aylik-rapor { page: yatay }).
  const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  function ayMetni(ay) { const [y, a] = ay.split('-').map(Number); return AY_ADLARI[a - 1] + ' ' + y; }
  function ayKaydir(ay, fark) {
    const [y, a] = ay.split('-').map(Number);
    const d = new Date(y, a - 1 + fark, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function buAyMetni() {
    const b = new Date();
    return b.getFullYear() + '-' + String(b.getMonth() + 1).padStart(2, '0');
  }

  /** Kendi sayfası (#/rapor-aylik/<ay>): ay değişince adres değişir. */
  async function aylikRapor(kap, ayParam) {
    const ay = /^\d{4}-\d{2}$/.test(ayParam || '') ? ayParam : buAyMetni();
    await aylikRaporIcerik(kap, ay, (hedef) => { location.hash = '#/rapor-aylik/' + hedef; },
      h('a', { class: 'geri', href: '#/ana' }, S('sol', 18), 'Ana menü'));
  }

  /**
   * Aylık özetin kendisi: ay seçimi + yazdır çubuğu ve rapor. Servis raporunun "Ay sonu" sekmesi de bunu kullanır.
   * git(yeniAy): ay değişince ne yapılacağı. geri: çubuğun solundaki bağlantı.
   */
  async function aylikRaporIcerik(kap, ay, git, geri) {
    const buAy = buAyMetni();

    const ayKutusu = h('input', { type: 'month', value: ay, max: buAy, 'aria-label': 'Ay', onchange: (e) => { if (e.target.value) git(e.target.value); } });
    kap.appendChild(h('div', { class: 'rapor-cubuk' },
      geri,
      h('div', { class: 'ay-secim', role: 'group', 'aria-label': 'Ay seçimi' },
        h('button', { type: 'button', class: 'btn btn-kucuk', 'aria-label': 'Önceki ay', onclick: () => git(ayKaydir(ay, -1)) }, S('sol', 18)),
        ayKutusu,
        h('button', { type: 'button', class: 'btn btn-kucuk', 'aria-label': 'Sonraki ay', disabled: ay >= buAy, onclick: () => git(ayKaydir(ay, 1)) }, S('sag', 18))),
      h('button', { type: 'button', class: 'btn btn-birincil', onclick: () => window.print() }, S('belge', 20), 'Yazdır / PDF olarak kaydet')));

    const d = await yukle(kap, () => API().cagir('aylikMaliyet', { ay }).catch((e) => {
      // Google tarafındaki kod bu raporu henüz bilmiyorsa anlaşılır bir mesaj
      if (e && e.kod === 'DOGRULAMA' && e.mesaj === 'Geçersiz işlem.') {
        throw { kod: 'GUNCEL_DEGIL', mesaj: 'Ay sonu özeti için Google tarafındaki kodun güncellenmesi gerekiyor: APPS_SCRIPT_TEK_DOSYA.gs dosyasını Apps Script içine yapıştırıp "Dağıt → Dağıtımları yönet → Yeni sürüm" ile dağıtın.' };
      }
      throw e;
    }));
    if (!d || !kap.isConnected) return;

    const para = (n) => (n ? B.para(n) : '—');
    const aktifMi = (a) => a.toplam || a.isEmri || a.faturaBekleyen || a.kmArtis || a.saatArtis;
    const satirlar = d.araclar.slice().sort((x, y) => (y.toplam - x.toplam) || x.aracId.localeCompare(y.aracId, 'tr'));
    const harcamali = satirlar.filter((a) => a.toplam).length;
    const sayac = (a) => [a.kmArtis !== null && a.kmArtis !== undefined ? B.km(a.kmArtis) : null,
      a.saatArtis !== null && a.saatArtis !== undefined ? B.saat(a.saatArtis) : null].filter(Boolean).join(' · ') || '—';
    const enCok = satirlar.find((a) => a.toplam);
    const simdi = new Date();
    const kullanici = (veri().kullanici || {}).adSoyad || '';

    const th = (metin, sinif) => h('th', { class: sinif || null, scope: 'col' }, metin);
    const belge = h('article', { class: 'rapor aylik-rapor', 'aria-label': 'Aylık araç maliyet raporu ' + ayMetni(d.ay) },
      h('header', { class: 'rapor-ust' },
        h('div', null,
          h('div', { class: 'rapor-tur' }, 'AYLIK ARAÇ MALİYET RAPORU'),
          h('h1', null, ayMetni(d.ay))),
        h('dl', { class: 'aylik-ozet' },
          h('div', null, h('dt', null, 'Toplam'), h('dd', null, B.para(d.toplam.toplam))),
          h('div', null, h('dt', null, 'Bakım ve onarım'), h('dd', null, B.para(d.toplam.bakim))),
          h('div', null, h('dt', null, 'Yakıt'), h('dd', null, B.para(d.toplam.yakitTutar))),
          h('div', null, h('dt', null, 'Harcaması olan araç'), h('dd', null, harcamali + ' / ' + d.araclar.length)))),

      d.araclar.length ? h('div', { class: 'aylik-kap' }, h('table', { class: 'rapor-tablo aylik-tablo' },
        h('thead', null,
          h('tr', null, th('Araç'), th('İş emri', 'sayi'), th('Parça', 'sayi'), th('İşçilik', 'sayi'), th('Dış servis', 'sayi'),
            th('Bakım toplamı', 'sayi'), th('Yakıt', 'sayi'), th('Ay içi km / saat', 'sayi'), th('Toplam', 'sayi toplam-sutun'))),
        h('tbody', null, satirlar.map((a) => h('tr', { class: aktifMi(a) ? null : 'sessiz' },
          h('td', null, h('span', { class: 'arac-satir' }, plaka(a.plaka), h('a', { class: 'arac-kod', href: '#/arac/' + encodeURIComponent(a.aracId) }, a.aracId)),
            h('div', { class: 'aylik-tur' }, a.tur + (a.durum === 'Pasif' ? ' · pasif' : ''))),
          h('td', { class: 'sayi' }, a.isEmri || '—'),
          h('td', { class: 'sayi' }, para(a.parca)),
          h('td', { class: 'sayi' }, para(a.iscilik)),
          h('td', { class: 'sayi' }, para(a.disServis), a.faturaBekleyen ? h('div', { class: 'aylik-not' }, a.faturaBekleyen + ' fatura bekleniyor') : null),
          h('td', { class: 'sayi' }, para(a.bakim)),
          h('td', { class: 'sayi' }, para(a.yakitTutar), a.yakitLitre ? h('div', { class: 'aylik-not' }, B.sayi(a.yakitLitre) + ' L') : null),
          h('td', { class: 'sayi' }, sayac(a)),
          h('td', { class: 'sayi toplam-sutun' }, para(a.toplam))))),
        h('tfoot', null, h('tr', null,
          h('td', null, 'Toplam (' + d.araclar.length + ' araç)'),
          h('td', { class: 'sayi' }, d.toplam.isEmri || '—'),
          h('td', { class: 'sayi' }, B.para(d.toplam.parca)),
          h('td', { class: 'sayi' }, B.para(d.toplam.iscilik)),
          h('td', { class: 'sayi' }, B.para(d.toplam.disServis)),
          h('td', { class: 'sayi' }, B.para(d.toplam.bakim)),
          h('td', { class: 'sayi' }, B.para(d.toplam.yakitTutar), d.toplam.yakitLitre ? h('div', { class: 'aylik-not' }, B.sayi(d.toplam.yakitLitre) + ' L') : null),
          h('td', { class: 'sayi' }, ''),
          h('td', { class: 'sayi toplam-sutun' }, B.para(d.toplam.toplam)))))) : bosMesaj('Kayıtlı araç yok.'),

      h('div', { class: 'aylik-aciklama' },
        enCok ? h('p', null, h('strong', null, 'En çok harcama: '), enCok.aracId + ' (' + enCok.plaka + ') · ' + B.para(enCok.toplam) + '.') : h('p', null, 'Bu ay hiçbir araca harcama girilmemiş.'),
        d.toplam.faturaBekleyen ? h('p', null, h('strong', null, d.toplam.faturaBekleyen + ' dış servis faturası henüz girilmedi; '), 'fatura girilince tarihinin ayına eklenir.') : null,
        h('p', { class: 'soluk' }, 'Her harcama yapıldığı günün ayına yazılır: parça çıkış tarihi, işçilik tarihi, dış serviste fatura tarihi, yakıtta fiş tarihi. Tutarlar KDV hariçtir. İptal edilen iş emirleri sayılmaz.')),

      h('footer', { class: 'rapor-alt' },
        'Kademe Takip · Rapor tarihi: ' + B.tarihSaat(isoGun(simdi) + 'T' + String(simdi.getHours()).padStart(2, '0') + ':' + String(simdi.getMinutes()).padStart(2, '0')) +
        (kullanici ? ' · Hazırlayan: ' + kullanici : '')));
    kap.appendChild(belge);
  }

  /* ---------------- Servis raporları (menüdeki giriş; proje sahibinin isteğiyle eklendi) ---------------- */
  // Sekmeler: "İş emirleri" (aranabilir liste → servis raporu) ve Ofis/Yönetici için "Ay sonu: tüm araçlar".
  // Adres: #/raporlar (iş emirleri) · #/raporlar/ay-sonu[/<YYYY-AA>]
  async function raporlar(kap, param) {
    const oy = ofisMi();
    const parcalar = String(param || '').split('/');
    const aySonu = oy && parcalar[0] === 'ay-sonu';
    baslik(kap, 'Servis raporu', '#/ana', oy
      ? 'Bir iş emrinin servis raporunu açın ya da ay sonu bütün araçların maliyet özetine bakın.'
      : 'Raporunu görmek istediğiniz iş emrine dokunun.');

    if (oy) {
      const sekme = (metin, hedef, secili) => h('a', {
        class: 'secenek', role: 'tab', href: hedef, 'aria-selected': String(secili), 'aria-pressed': String(secili),
        style: 'display:inline-flex;align-items:center;justify-content:center;text-decoration:none'
      }, metin);
      kap.appendChild(h('div', { class: 'secenekler rapor-sekmeler', role: 'tablist', 'aria-label': 'Rapor türü', style: 'margin:0 0 16px' },
        sekme('İş emirleri', '#/raporlar', !aySonu),
        sekme('Ay sonu: tüm araçlar', '#/raporlar/ay-sonu', aySonu)));
    }

    if (aySonu) {
      const ay = /^\d{4}-\d{2}$/.test(parcalar[1] || '') ? parcalar[1] : buAyMetni();
      await aylikRaporIcerik(kap, ay, (yeni) => { location.hash = '#/raporlar/ay-sonu/' + yeni; }, h('span'));
      return;
    }

    // İş emirleri: aranabilir liste; satıra dokununca servis raporu
    const arama = h('input', { type: 'search', placeholder: 'İş emri no, plaka, araç kodu veya şikâyet ara…', 'aria-label': 'İş emri ara' });
    kap.appendChild(h('div', { class: 'arac-cubugu' }, h('div', { class: 'ara-kutu' }, S('ara', 18), arama)));
    const sonuc = h('div');
    kap.appendChild(sonuc);
    const liste = await yukle(kap, () => API().cagir('isEmriListe', { kapsam: 'tumu', limit: 200 }));
    if (!liste || !kap.isConnected) return;
    if (!liste.length) { sonuc.appendChild(bosMesaj('Henüz iş emri yok.')); return; }
    const raporaGit = (r) => { location.hash = '#/rapor/' + encodeURIComponent(r.isEmriNo); };
    const st = suzulenTablo([
      { baslik: 'İş emri', deger: (r) => h('a', { href: '#/rapor/' + encodeURIComponent(r.isEmriNo) }, r.isEmriNo), sinif: 'tek-satir' },
      { baslik: 'Araç', deger: (r) => aracGosterim(r.aracId, r.plaka) },
      { baslik: 'Şikâyet', deger: (r) => (r.sikayet.length > 60 ? r.sikayet.slice(0, 60) + '…' : r.sikayet) },
      { baslik: 'Durum', deger: (r) => ieDurumRozet(r.durum) },
      { baslik: 'Açılış', deger: (r) => B.tarih(r.acilisTarihi) },
      { baslik: '', deger: (r) => h('span', { class: 'satir-dugmeler' },
        h('a', { class: 'btn btn-kucuk', href: '#/rapor/' + encodeURIComponent(r.isEmriNo) }, S('belge', 16), 'Raporu aç'),
        oy ? isEmriSilDugmesi(r.isEmriNo, true, () => APP().yenidenCiz()) : null), sinif: 'tek-satir' }
    ], liste, raporaGit, 'Aramanıza uyan iş emri yok.');
    sonuc.appendChild(st.kok);
    const norm = (s) => String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/\s+/g, '');
    arama.addEventListener('input', () => {
      const q = norm(arama.value);
      st.suz((r) => !q || norm([r.isEmriNo, r.plaka, r.aracId, r.sikayet].join(' ')).includes(q));
    });
  }

  /* ---------------- Arşiv indir (proje sahibinin isteğiyle eklendi) ---------------- */
  // Seçilen dönemin kayıtlarını (Excel'de açılan CSV), fotoğraflarını ve faturalarını bilgisayara
  // düzenli klasörler hâlinde tek bir ZIP olarak indirir. Google'daki hiçbir şey değişmez/silinmez.

  const ARSIV_TABLOLAR = [
    ['IsEmirleri', 'İş emirleri'], ['Iscilik', 'İşçilik'], ['ParcaHareketleri', 'Parça hareketleri'],
    ['DisServis', 'Dış servis'], ['ArizaBildirimleri', 'Arıza bildirimleri'], ['SayacOkumalari', 'Sayaç okumaları'],
    ['Yakit', 'Yakıt'], ['Araclar', 'Araçlar'], ['Parcalar', 'Parçalar'], ['Firmalar', 'Firmalar'],
    ['Kullanicilar', 'Kullanıcılar (PIN hariç)'], ['Parametreler', 'Parametreler'], ['Listeler', 'Listeler'], ['Log', 'İşlem kaydı (log)']
  ];
  const UZANTI = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

  /** Windows'ta geçersiz karakterleri temizler. */
  function guvenliAd(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/[\\/:*?"<>|\u0000-\u001F]/g, '-').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '') || 'adsız';
  }
  /** "2026-01-05 09:12" → "05.01.2026 09:12" */
  function trTarih(s) {
    return String(s || '').replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3.$2.$1');
  }
  /** Excel (Türkçe) için CSV hücresi: ondalık virgül, ; ayıraç, formül sanılmasın diye başa ' */
  function csvHucre(v) {
    let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v === null || v === undefined ? '' : v);
    if (typeof v !== 'number' && /^[=+@]|^-[^0-9]/.test(s)) s = "'" + s;
    return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csv(t) {
    return '﻿' + [t.sutunlar].concat(t.satirlar).map((r) => r.map(csvHucre).join(';')).join('\r\n') + '\r\n';
  }
  function b64Bayt(b64) {
    const ikili = atob(b64);
    const u = new Uint8Array(ikili.length);
    for (let i = 0; i < ikili.length; i++) u[i] = ikili.charCodeAt(i);
    return u;
  }
  function boyutMetni(bayt) {
    return bayt < 1048576 ? B.sayi(Math.max(1, Math.round(bayt / 1024))) + ' KB' : B.sayi(bayt / 1048576, 1) + ' MB';
  }
  function tarihEkle(d, gun) { const x = new Date(d); x.setDate(x.getDate() + gun); return x; }
  function isoGun(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /** Arşiv verisinden ZIP içindeki dosyaları üretir. dosyaVerisi: baglanti → {veri, mime, ad} */
  function arsivDosyalari(d, dosyaVerisi, hatalilar) {
    const kok = guvenliAd('Kademe Takip Arşivi (' + trTarih(d.baslangic) + ' - ' + trTarih(d.bitis) + ')') + '/';
    const cikti = [];
    const tablo = {};
    d.tablolar.forEach((t) => { tablo[t.ad] = t; });
    const kayitlar = (ad) => {
      const t = tablo[ad];
      if (!t) return [];
      return t.satirlar.map((r) => { const o = {}; t.sutunlar.forEach((s, i) => { o[s] = r[i]; }); return o; });
    };

    // 1) Tablolar (Excel)
    let no = 0;
    ARSIV_TABLOLAR.forEach(([ad, etiket]) => {
      if (!tablo[ad]) return;
      no++;
      cikti.push({ ad: kok + 'Tablolar (Excel)/' + String(no).padStart(2, '0') + ' ' + etiket + '.csv', veri: csv(tablo[ad]) });
    });

    // 2) Araç → iş emri klasörleri
    const araclar = {};
    kayitlar('Araclar').forEach((a) => { araclar[String(a.AracID)] = a; });
    const firmalar = {};
    kayitlar('Firmalar').forEach((f) => { firmalar[String(f.FirmaID)] = f.FirmaAdi; });
    const parcalar = {};
    kayitlar('Parcalar').forEach((p) => { parcalar[String(p.ParcaKodu)] = p; });
    const aracKlasoru = (aracId, plaka) => {
      const a = araclar[aracId];
      return kok + 'Araçlar/' + guvenliAd(aracId + ((plaka || (a && a.Plaka)) ? ' (' + (plaka || a.Plaka) + ')' : '')) + '/';
    };
    const ieKlasoru = {};
    const iscilik = kayitlar('Iscilik');
    const hareket = kayitlar('ParcaHareketleri');
    const dis = kayitlar('DisServis');
    const ieDosyalari = {};

    // Dosyalar: iş emrine bağlıysa onun klasörüne, değilse aracın "Arıza bildirimleri" klasörüne
    const fotoSayaci = {};
    const yerlesik = [];
    d.dosyalar.forEach((f) => {
      const v = dosyaVerisi[f.baglanti];
      if (!v) return;
      const uz = UZANTI[v.mime] || (String(v.ad).split('.').pop() || 'dat');
      let klasor;
      let ad;
      if (f.isEmriNo) {
        klasor = '@IE:' + f.isEmriNo;
      } else {
        klasor = aracKlasoru(f.aracId, f.plaka) + 'Arıza bildirimleri/' + guvenliAd(f.kayitId) + '/';
      }
      if (f.tur === 'foto') {
        const k = klasor + '|foto';
        fotoSayaci[k] = (fotoSayaci[k] || 0) + 1;
        ad = 'Fotoğraflar/Arıza fotoğrafı ' + fotoSayaci[k] + '.' + uz;
      } else {
        ad = 'Faturalar/' + guvenliAd(f.kayitId + (f.faturaNo ? ' - Fatura ' + f.faturaNo : ' - Fatura')) + '.' + uz;
      }
      yerlesik.push({ klasor, ad, veri: v.veri, f });
    });

    kayitlar('IsEmirleri').forEach((ie) => {
      const ieNo = String(ie.IsEmriNo);
      const klasor = aracKlasoru(String(ie.AracID)) + guvenliAd(ieNo + ' - ' + trTarih(String(ie.AcilisTarihi).slice(0, 10))) + '/';
      ieKlasoru[ieNo] = klasor;
      ieDosyalari[ieNo] = [];
    });
    yerlesik.forEach((y) => {
      if (y.klasor.startsWith('@IE:')) {
        const ieNo = y.klasor.slice(4);
        if (!ieKlasoru[ieNo]) { // iş emri dönem dışında kalmışsa: aracın altında kendi klasörü
          ieKlasoru[ieNo] = aracKlasoru(y.f.aracId, y.f.plaka) + guvenliAd(ieNo) + '/';
          ieDosyalari[ieNo] = [];
        }
        ieDosyalari[ieNo].push(y.ad);
        cikti.push({ ad: ieKlasoru[ieNo] + y.ad, veri: y.veri });
      } else {
        cikti.push({ ad: y.klasor + y.ad, veri: y.veri });
      }
    });

    // İş emri özeti (okunur metin)
    const satir = (etiket, deger) => (deger === '' || deger === null || deger === undefined ? null : (etiket + ':').padEnd(24) + deger);
    kayitlar('IsEmirleri').forEach((ie) => {
      const ieNo = String(ie.IsEmriNo);
      const a = araclar[String(ie.AracID)] || {};
      const m = [];
      m.push('İŞ EMRİ ' + ieNo, '='.repeat(40));
      [
        satir('Araç', [ie.AracID, a.Plaka, a.Tur].filter(Boolean).join(' · ')),
        satir('Tür', IE_TUR[ie.Tur] || ie.Tur),
        satir('Öncelik', ie.Oncelik),
        satir('Durum', IE_DURUM[ie.Durum] || ie.Durum),
        satir('Açılış', trTarih(ie.AcilisTarihi) + (ie.AcanKullanici ? ' · ' + ie.AcanKullanici : '')),
        ie.KapanisTarihi ? satir('Kapanış', trTarih(ie.KapanisTarihi) + (ie.KapatanKullanici ? ' · ' + ie.KapatanKullanici : '')) : null,
        satir('Kapanış km', ie.KapanisKm !== '' ? B.sayi(ie.KapanisKm) : ''),
        satir('Kapanış saat', ie.KapanisSaat !== '' ? B.sayi(ie.KapanisSaat) : ''),
        satir('Şoför', ie.SoforAdi),
        satir('Şikâyet', ie.Sikayet),
        satir('Teşhis', ie.Teshis),
        satir('Yapılan işlem', ie.YapilanIslem)
      ].filter(Boolean).forEach((x) => m.push(x));

      const isc = iscilik.filter((r) => String(r.IsEmriNo) === ieNo);
      m.push('', 'İŞÇİLİK', '-'.repeat(40));
      if (!isc.length) m.push('  Yok');
      isc.forEach((r) => m.push('  ' + trTarih(r.Tarih) + '  ' + r.Calisan + '  ' + B.sayi(r.Saat) + ' saat  ' + B.para(r.Tutar)));

      const ph = hareket.filter((r) => String(r.IsEmriNo) === ieNo);
      m.push('', 'PARÇALAR', '-'.repeat(40));
      if (!ph.length) m.push('  Yok');
      ph.forEach((r) => {
        const p = parcalar[String(r.ParcaKodu)] || {};
        m.push('  ' + trTarih(r.Tarih) + '  ' + r.ParcaKodu + ' · ' + (p.ParcaAdi || '') + '  ' + B.sayi(r.Miktar) + ' ' + (p.Birim || '') +
          '  ' + B.para(r.Tutar) + (r.Tur === 'IADE' ? ' (iade)' : ''));
      });

      const ds = dis.filter((r) => String(r.IsEmriNo) === ieNo);
      m.push('', 'DIŞ SERVİS', '-'.repeat(40));
      if (!ds.length) m.push('  Yok');
      ds.forEach((r) => {
        m.push('  ' + r.KayitID + ' · ' + (firmalar[String(r.FirmaID)] || r.FirmaID) + ' · ' + r.YapilanIs);
        m.push('    Gönderim ' + trTarih(r.GonderimTarihi) + (r.DonusTarihi ? ' · Dönüş ' + trTarih(r.DonusTarihi) : ' · Dışarıda'));
        if (r.FaturaNo) m.push('    Fatura ' + r.FaturaNo + ' (' + trTarih(r.FaturaTarihi) + ') · KDV hariç ' + B.para(r.KdvHaricTutar) + ' · Genel toplam ' + B.para(r.GenelToplam));
      });

      // Kapanmış iş emrinde kapanışta sabitlenen tutarlar; açıkta uygulamadaki hesabın aynısı
      // (Parça = Σ çıkış − Σ iade, İşçilik = Σ tutar, Dış servis = Σ KDV hariç)
      const kapandi = ie.Durum === 'Kapatildi';
      const top = (liste, alan) => liste.reduce((t, r) => t + (Number(r[alan]) || 0), 0);
      const mParca = kapandi ? Number(ie.ParcaToplam) || 0
        : top(ph.filter((r) => r.Tur === 'CIKIS'), 'Tutar') - top(ph.filter((r) => r.Tur === 'IADE'), 'Tutar');
      const mIsc = kapandi ? Number(ie.IscilikToplam) || 0 : top(isc, 'Tutar');
      const mDis = kapandi ? Number(ie.DisServisToplam) || 0 : top(ds, 'KdvHaricTutar');
      const mTop = kapandi ? Number(ie.GenelToplam) || 0 : mParca + mIsc + mDis;
      m.push('', 'MALİYET' + (kapandi ? ' (kapanışta sabitlendi)' : ' (iş emri açık; şu ana kadar)'), '-'.repeat(40));
      [satir('Parça', B.para(mParca)), satir('İşçilik', B.para(mIsc)),
        satir('Dış servis (KDV hariç)', B.para(mDis)), satir('Toplam', B.para(mTop))]
        .forEach((x) => m.push('  ' + x));

      const dz = ieDosyalari[ieNo] || [];
      m.push('', 'DOSYALAR', '-'.repeat(40));
      if (!dz.length) m.push('  Yok');
      dz.forEach((x) => m.push('  ' + x));
      cikti.push({ ad: ieKlasoru[ieNo] + 'İş emri özeti.txt', veri: '﻿' + m.join('\r\n') + '\r\n' });
    });

    // 3) BENİ OKU
    const foto = d.dosyalar.filter((f) => f.tur === 'foto').length;
    const fatura = d.dosyalar.filter((f) => f.tur === 'fatura').length;
    const ieSayisi = (tablo.IsEmirleri ? tablo.IsEmirleri.satirlar.length : 0);
    const oku = [
      'KADEME TAKİP ARŞİVİ',
      '='.repeat(40),
      'Dönem           : ' + trTarih(d.baslangic) + ' - ' + trTarih(d.bitis),
      'Hazırlanma      : ' + trTarih(d.hazirlanma.replace('T', ' ')),
      'Hazırlayan      : ' + d.hazirlayan,
      'İş emri         : ' + ieSayisi,
      'Fotoğraf        : ' + foto,
      'Fatura dosyası  : ' + fatura,
      '',
      'KLASÖRLER',
      '-'.repeat(40),
      'Tablolar (Excel)/    Kayıtların tamamı. Çift tıklayınca Excel\'de açılır.',
      '                     Dönemde açılan iş emirlerine bağlı kayıtlar tarihleri dönem dışında olsa da dahildir.',
      '                     Araçlar, parçalar, firmalar gibi tanımlar her zaman tam iner. Kullanıcı PIN\'leri yoktur.',
      'Araçlar/             Her araç için bir klasör:  "TM-01 (67 AB 101)"',
      '  └ İş emri klasörü  "IE-2026-0001 - 05.01.2026"',
      '      ├ İş emri özeti.txt   Bilgiler, işçilik, parçalar, dış servis ve maliyet',
      '      ├ Fotoğraflar/        Arıza fotoğrafları',
      '      └ Faturalar/          Dış servis faturaları (PDF veya fotoğraf)',
      '',
      'Bu arşiv yalnızca bir kopyadır: Google E-Tablolar ve Google Drive\'daki hiçbir şey silinmedi.'
    ];
    if (hatalilar.length) {
      oku.push('', 'İNDİRİLEMEYEN DOSYALAR (' + hatalilar.length + ')', '-'.repeat(40));
      hatalilar.forEach((h2) => oku.push('  ' + (h2.f.tur === 'foto' ? 'Fotoğraf' : 'Fatura') + ' · ' + (h2.f.isEmriNo || h2.f.kayitId) + ' · ' + h2.mesaj + ' · ' + h2.f.baglanti));
    }
    cikti.unshift({ ad: kok + 'BENİ OKU.txt', veri: '﻿' + oku.join('\r\n') + '\r\n' });
    return cikti;
  }

  function arsiv(kap) {
    baslik(kap, 'Arşiv indir', '#/ana',
      'Seçtiğiniz dönemin kayıtlarını, fotoğraflarını ve faturalarını bilgisayara düzenli klasörler hâlinde indirir. Google\'daki hiçbir şey silinmez.');
    const bugun = new Date();
    const bas = tarihGirisi(bugun.getFullYear() + '-01-01');
    const bit = tarihGirisi(isoGun(bugun));
    const ayar = (b, s) => { bas.value = isoGun(b); bit.value = isoGun(s); };
    const kisa = (metin, fn) => h('button', { type: 'button', class: 'btn btn-kucuk', onclick: fn }, metin);
    const y = bugun.getFullYear();
    const m = bugun.getMonth();
    const hizli = h('div', { class: 'dugmeler', role: 'group', 'aria-label': 'Hızlı seçim' },
      kisa('Bu ay', () => ayar(new Date(y, m, 1), bugun)),
      kisa('Geçen ay', () => ayar(new Date(y, m - 1, 1), tarihEkle(new Date(y, m, 1), -1))),
      kisa('Bu yıl', () => ayar(new Date(y, 0, 1), bugun)),
      kisa('Geçen yıl', () => ayar(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31))));
    const dosyaKutusu = h('input', { type: 'checkbox', id: 'arsiv-dosya', checked: true });
    const f = new Form();
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, S('indir', 20), 'Arşivi hazırla ve indir');
    const iptal = h('button', { type: 'button', class: 'btn', hidden: true }, 'İptal');
    const cubuk = h('span', { class: 'arsiv-cubuk-dolu' });
    const metin = h('p', { class: 'arsiv-metin', 'aria-live': 'polite' });
    const ilerleme = h('div', { class: 'arsiv-ilerleme', hidden: true },
      h('div', { class: 'arsiv-cubuk', role: 'progressbar', 'aria-label': 'İlerleme', 'aria-valuemin': '0', 'aria-valuemax': '100' }, cubuk), metin);
    const sonuc = h('div');

    f.el.append(
      h('div', { class: 'iki-sutun' },
        f.alan('baslangic', 'Başlangıç tarihi', bas, { zorunlu: true }),
        f.alan('bitis', 'Bitiş tarihi', bit, { zorunlu: true })),
      hizli,
      h('label', { class: 'onay-kutusu', for: 'arsiv-dosya' }, dosyaKutusu,
        h('span', null, h('strong', null, 'Fotoğraf ve faturaları da indir'),
          h('span', { class: 'soluk' }, ' · Dosya çoksa birkaç dakika sürebilir'))),
      h('div', { class: 'dugmeler' }, dugme, iptal),
      ilerleme);
    kap.append(h('div', { class: 'kart bolum' }, f.el), sonuc);

    const goster = (oran, yazi) => {
      cubuk.style.transform = 'scaleX(' + Math.max(0, Math.min(1, oran)) + ')';
      cubuk.parentElement.setAttribute('aria-valuenow', String(Math.round(oran * 100)));
      metin.textContent = yazi;
    };
    let iptalEdildi = false;
    iptal.onclick = () => { iptalEdildi = true; goster(0, 'İptal ediliyor…'); };

    f.el.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (dugme.disabled) return;
      f.temizle();
      if (!f.zorunlulariKontrolEt()) return;
      if (bit.value < bas.value) { f.hata('bitis', 'Bitiş tarihi başlangıçtan önce olamaz.'); return; }
      iptalEdildi = false;
      sonuc.replaceChildren();
      dugme.disabled = true;
      dugme.setAttribute('aria-busy', 'true');
      iptal.hidden = false;
      ilerleme.hidden = false;
      goster(0.03, 'Kayıtlar Google\'dan alınıyor…');
      try {
        const d = await API().cagir('arsivVerisi', { baslangic: bas.value, bitis: bit.value });
        const dosyalar = dosyaKutusu.checked ? d.dosyalar : [];
        const dosyaVerisi = {};
        const hatalilar = [];
        let biten = 0;
        const toplam = dosyalar.length;
        goster(0.08, toplam ? 'Dosyalar indiriliyor: 0 / ' + toplam : 'Klasörler hazırlanıyor…');
        // Aynı anda 3 dosya (Google her dosyayı 1–2 sn'de veriyor)
        let sira = 0;
        const isci = async () => {
          while (sira < dosyalar.length && !iptalEdildi) {
            const dz = dosyalar[sira++];
            try {
              const v = await API().cagir('dosyaGetir', { baglanti: dz.baglanti });
              dosyaVerisi[dz.baglanti] = { veri: b64Bayt(v.base64), mime: v.mime, ad: v.ad };
            } catch (h2) {
              if (h2 && h2.kod === 'OTURUM_YOK') { iptalEdildi = true; return; }
              hatalilar.push({ f: dz, mesaj: (h2 && h2.mesaj) || 'İndirilemedi' });
            }
            biten++;
            goster(0.08 + 0.84 * (biten / toplam), 'Dosyalar indiriliyor: ' + biten + ' / ' + toplam);
          }
        };
        await Promise.all([isci(), isci(), isci()]);
        if (iptalEdildi) throw { kod: 'IPTAL' };

        goster(0.95, 'Klasörler hazırlanıyor…');
        await new Promise((r) => setTimeout(r, 30));
        const zip = window.KT_ZIP.olustur(arsivDosyalari(Object.assign({}, d, { dosyalar }), dosyaVerisi, hatalilar));
        const dosyaAdi = 'Kademe-Takip-Arsiv_' + d.baslangic + '_' + d.bitis + '.zip';
        const url = URL.createObjectURL(zip);
        const a = h('a', { href: url, download: dosyaAdi });
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        goster(1, 'Hazır.');

        const ieSayisi = (d.tablolar.find((t) => t.ad === 'IsEmirleri') || { satirlar: [] }).satirlar.length;
        const foto = dosyalar.filter((x) => x.tur === 'foto').length;
        const fatura = dosyalar.filter((x) => x.tur === 'fatura').length;
        sonuc.replaceChildren(...[h('div', { class: 'basari-kutu', role: 'status' },
          S('tamam', 20),
          h('div', null,
            h('strong', null, dosyaAdi + ' indirildi (' + boyutMetni(zip.size) + ').'),
            h('div', null, ieSayisi + ' iş emri, ' + foto + ' fotoğraf, ' + fatura + ' fatura dosyası.'),
            h('div', null, 'Bilgisayarınızda "İndirilenler" klasöründe. Dosyaya sağ tıklayıp "Tümünü ayıkla" deyin; düzenli klasörler açılır.'))),
          hatalilar.length ? h('div', { class: 'uyari-kutu' }, S('uyari', 20),
            h('span', null, hatalilar.length + ' dosya indirilemedi (Drive\'da silinmiş olabilir). Listesi arşivdeki "BENİ OKU.txt" dosyasında.')) : null].filter(Boolean));
        bildir('Arşiv indirildi.');
      } catch (h2) {
        if (h2 && h2.kod === 'IPTAL') {
          sonuc.replaceChildren(h('div', { class: 'uyari-kutu' }, 'İndirme iptal edildi. Hiçbir dosya kaydedilmedi.'));
        } else if (h2 && h2.kod === 'DOGRULAMA' && h2.mesaj === 'Geçersiz işlem.') {
          sonuc.replaceChildren(h('div', { class: 'hata-kutu', role: 'alert' },
            'Google tarafındaki kod bu özelliği henüz bilmiyor. APPS_SCRIPT_TEK_DOSYA.gs dosyasını Apps Script\'e yapıştırıp "Dağıt → Dağıtımları yönet → Yeni sürüm" ile güncelleyin.'));
        } else if (!h2 || h2.kod !== 'OTURUM_YOK') {
          f.hataGoster(h2);
        }
      } finally {
        dugme.disabled = false;
        dugme.removeAttribute('aria-busy');
        iptal.hidden = true;
        ilerleme.hidden = true;
      }
    });
  }

  /* ---------------- Araçlar ---------------- */
  function araclar(kap) {
    baslik(kap, 'Araçlar');
    const arama = h('input', { type: 'search', placeholder: 'Kod, plaka veya tür ara…', 'aria-label': 'Araç ara' });
    const durum = secimKutusu(Object.keys(ARAC_DURUM).map((k) => ({ deger: k, etiket: ARAC_DURUM[k] })), '', 'Tüm durumlar');
    durum.setAttribute('aria-label', 'Durum süzgeci');
    kap.append(
      h('div', { class: 'dugmeler' }, h('a', { class: 'btn btn-birincil', href: '#/arac/yeni' }, S('arti', 20), 'Araç ekle')),
      h('div', { class: 'arac-cubugu' }, h('div', { class: 'ara-kutu' }, S('ara', 18), arama), durum));
    const sonuc = h('div');
    kap.appendChild(sonuc);
    const norm = (s) => String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/\s+/g, '');
    const tumAraclar = veri().araclar || [];
    const st = suzulenTablo([
      { baslik: 'Plaka', deger: (a) => plaka(a.plaka) },
      { baslik: 'Kod', deger: (a) => h('a', { href: '#/arac/' + encodeURIComponent(a.aracId) }, a.aracId) },
      { baslik: 'Tür', deger: (a) => a.tur },
      { baslik: 'Sayaç', deger: (a) => [a.guncelKm !== null ? B.km(a.guncelKm) : '', a.guncelSaat !== null ? B.saat(a.guncelSaat) : ''].filter(Boolean).join(' · ') || '—', sinif: 'sayi' },
      { baslik: 'Durum', deger: (a) => aracDurumRozet(a.durum) }
    ], tumAraclar, (a) => { location.hash = '#/arac/' + encodeURIComponent(a.aracId); }, 'Araç bulunamadı.');
    sonuc.appendChild(st.kok);
    function ciz() {
      const q = norm(arama.value);
      st.suz((a) => (!durum.value || a.durum === durum.value) && (!q || norm(aracEtiketi(a)).includes(q)));
    }
    arama.addEventListener('input', ciz);
    durum.addEventListener('change', ciz);
    ciz();
  }

  /* ---------------- Araç Ekle ---------------- */
  function aracYeni(kap) {
    baslik(kap, 'Araç Ekle', '#/araclar');
    const d = veri();
    const f = new Form();
    const aracId = metinGirisi({ autocapitalize: 'characters', maxlength: 12, placeholder: 'Ör. TM-01' });
    aracId.addEventListener('input', () => { aracId.value = aracId.value.toUpperCase(); });
    const plaka = metinGirisi({ autocapitalize: 'characters', placeholder: 'Ör. 67 AB 101' });
    const tur = secimKutusu((d.listeler && d.listeler.AracTuru) || [], '', 'Seçin');
    const sayacTuru = secimKutusu(Object.keys(SAYAC_TURU).map((k) => ({ deger: k, etiket: SAYAC_TURU[k] })), '', 'Seçin');
    const kmAlan = f.alan('guncelKm', 'Güncel km', sayiGirisi(true));
    const saatAlan = f.alan('guncelSaat', 'Güncel saat', sayiGirisi(false));
    kmAlan.hidden = true;
    saatAlan.hidden = true;
    sayacTuru.addEventListener('change', () => {
      kmAlan.hidden = !(sayacTuru.value === 'KM' || sayacTuru.value === 'IKISI');
      saatAlan.hidden = !(sayacTuru.value === 'SAAT' || sayacTuru.value === 'IKISI');
    });
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Aracı kaydet');
    f.el.append(
      f.alan('aracId', 'Araç kodu', aracId, { zorunlu: true, aciklama: '2–12 karakter: harf, rakam ve tire' }),
      f.alan('plaka', 'Plaka', plaka, { zorunlu: true }),
      f.alan('tur', 'Tür', tur, { zorunlu: true }),
      f.alan('sayacTuru', 'Sayaç türü', sayacTuru, { zorunlu: true }),
      kmAlan, saatAlan,
      h('details', { class: 'diger' }, h('summary', null, 'Diğer bilgiler'),
        f.alan('markaModel', 'Marka-model', metinGirisi()),
        f.alan('modelYili', 'Model yılı', sayiGirisi(true, { maxlength: 4 })),
        f.alan('sasiNo', 'Şasi no', metinGirisi({ autocapitalize: 'characters' })),
        f.alan('alisTarihi', 'Alış tarihi', tarihGirisi('')),
        f.alan('alisBedeli', 'Alış bedeli (TL)', sayiGirisi(false)),
        f.alan('not', 'Not', metinKutusu())),
      dugme);
    f.gonderim(dugme, async () => {
      const v = {
        aracId: f.deger('aracId'), plaka: f.deger('plaka'), tur: f.deger('tur'), sayacTuru: f.deger('sayacTuru'),
        markaModel: f.deger('markaModel'), modelYili: f.sayi('modelYili'), sasiNo: f.deger('sasiNo'),
        alisTarihi: f.deger('alisTarihi'), alisBedeli: f.sayi('alisBedeli'), not: f.deger('not')
      };
      if (!kmAlan.hidden) v.guncelKm = f.sayi('guncelKm');
      if (!saatAlan.hidden) v.guncelSaat = f.sayi('guncelSaat');
      const s = await API().cagir('aracEkle', v, { istekId: f.istekId });
      bildir(s.aracId + ' kaydedildi.');
      // Yeni sunucu kaydı "_degisen" ile döndürür ve api.js listeye ekler; eski sunucuda burada eklenir.
      if (!s._degisen) (veri().araclar || []).push({
        aracId: s.aracId, plaka: v.plaka.toUpperCase().replace(/\s+/g, ' '), tur: v.tur, sayacTuru: v.sayacTuru,
        guncelKm: v.guncelKm === undefined ? null : v.guncelKm, guncelSaat: v.guncelSaat === undefined ? null : v.guncelSaat,
        sayacTarihi: (v.guncelKm || v.guncelSaat) ? B.bugun() : '', durum: 'Aktif'
      });
      APP().verileriYenile();
      location.hash = '#/arac/' + encodeURIComponent(s.aracId);
    });
    kap.appendChild(f.el);
  }

  /* ---------------- Araç Detayı ---------------- */
  async function aracDetay(kap, aracId) {
    baslik(kap, 'Araç ' + aracId, '#/araclar');
    const d = await yukle(kap, () => API().cagir('aracDetay', { aracId }));
    if (!d || !kap.isConnected) return;
    const a = d.arac;
    const h1 = kap.querySelector('h1');
    if (h1) h1.replaceChildren(h('span', { class: 'arac-satir', style: 'gap:12px' }, plaka(a.plaka, true), aracId));
    const oy = ofisMi();
    const bos = (v) => (v === '' || v === null || v === undefined ? '—' : v);

    kap.appendChild(h('div', { class: 'kart' },
      h('div', { class: 'dugmeler', style: 'margin-top:0' }, aracDurumRozet(a.durum)),
      h('dl', { class: 'bilgi-listesi' },
        h('dt', null, 'Plaka'), h('dd', null, a.plaka),
        h('dt', null, 'Tür'), h('dd', null, a.tur),
        h('dt', null, 'Marka-model'), h('dd', null, bos(a.markaModel)),
        h('dt', null, 'Model yılı'), h('dd', null, bos(a.modelYili)),
        h('dt', null, 'Şasi no'), h('dd', null, bos(a.sasiNo)),
        h('dt', null, 'Sayaç türü'), h('dd', null, SAYAC_TURU[a.sayacTuru] || a.sayacTuru),
        h('dt', null, 'Güncel km'), h('dd', null, a.guncelKm === '' ? '—' : B.km(a.guncelKm)),
        h('dt', null, 'Güncel saat'), h('dd', null, a.guncelSaat === '' ? '—' : B.saat(a.guncelSaat)),
        h('dt', null, 'Sayaç tarihi'), h('dd', null, bos(B.tarih(a.sayacTarihi))),
        h('dt', null, 'Alış tarihi'), h('dd', null, bos(B.tarih(a.alisTarihi))),
        oy ? [h('dt', null, 'Alış bedeli'), h('dd', null, a.alisBedeli === '' ? '—' : B.para(a.alisBedeli))] : null,
        h('dt', null, 'Not'), h('dd', null, bos(a.not)))));

    if (oy) kap.appendChild(aracDuzenleFormu(a));

    kap.appendChild(h('h2', null, 'Açık iş emirleri'));
    const ieSutunlari = [
      { baslik: 'No', deger: (r) => h('a', { href: '#/isemri/' + encodeURIComponent(r.isEmriNo) }, r.isEmriNo) },
      { baslik: 'Açılış', deger: (r) => B.tarih(r.acilisTarihi) },
      { baslik: 'Şikâyet', deger: (r) => r.sikayet },
      { baslik: 'Durum', deger: (r) => ieDurumRozet(r.durum) }
    ];
    const git = (r) => { location.hash = '#/isemri/' + encodeURIComponent(r.isEmriNo); };
    kap.appendChild(d.acikIsEmirleri.length ? tablo(ieSutunlari, d.acikIsEmirleri, git) : bosMesaj('Açık iş emri yok.'));

    kap.appendChild(h('h2', null, 'Son kapanan iş emirleri'));
    const sonSutunlar = ieSutunlari.slice();
    if (oy) sonSutunlar.push({ baslik: 'Toplam', deger: (r) => B.para(r.genelToplam), sinif: 'sayi' });
    kap.appendChild(d.sonIsEmirleri.length ? tablo(sonSutunlar, d.sonIsEmirleri, git) : bosMesaj('Kapanmış iş emri yok.'));

    kap.appendChild(h('h2', null, 'Son sayaç kayıtları'));
    kap.appendChild(d.sonSayaclar.length ? tablo([
      { baslik: 'Tarih', deger: (r) => B.tarihSaat(r.tarih) },
      { baslik: 'Km', deger: (r) => (r.km === '' ? '—' : B.km(r.km)), sinif: 'sayi' },
      { baslik: 'Saat', deger: (r) => (r.saat === '' ? '—' : B.saat(r.saat)), sinif: 'sayi' },
      { baslik: 'Kaynak', deger: (r) => KAYNAK[r.kaynak] || r.kaynak },
      { baslik: 'Kullanıcı', deger: (r) => r.kullanici }
    ], d.sonSayaclar) : bosMesaj('Sayaç kaydı yok.'));
  }

  function aracDuzenleFormu(a) {
    const d = veri();
    const f = new Form();
    const durumDegisebilir = a.durum === 'Aktif' || a.durum === 'Pasif';
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Değişiklikleri kaydet');
    f.el.append(
      f.alan('plaka', 'Plaka', metinGirisi({ value: a.plaka }), { zorunlu: true }),
      f.alan('tur', 'Tür', secimKutusu((d.listeler && d.listeler.AracTuru) || [], a.tur), { zorunlu: true }),
      f.alan('sayacTuru', 'Sayaç türü', secimKutusu(Object.keys(SAYAC_TURU).map((k) => ({ deger: k, etiket: SAYAC_TURU[k] })), a.sayacTuru), { zorunlu: true }),
      f.alan('markaModel', 'Marka-model', metinGirisi({ value: a.markaModel || '' })),
      f.alan('modelYili', 'Model yılı', sayiGirisi(true, { value: a.modelYili === '' ? '' : String(a.modelYili), maxlength: 4 })),
      f.alan('sasiNo', 'Şasi no', metinGirisi({ value: a.sasiNo || '' })),
      f.alan('alisTarihi', 'Alış tarihi', tarihGirisi(a.alisTarihi || '')),
      f.alan('alisBedeli', 'Alış bedeli (TL)', sayiGirisi(false, { value: a.alisBedeli === '' || a.alisBedeli === undefined ? '' : B.sayi(a.alisBedeli) })),
      f.alan('not', 'Not', metinKutusu({ value: a.not || '' })),
      durumDegisebilir
        ? f.alan('durum', 'Durum', secimKutusu([{ deger: 'Aktif', etiket: 'Aktif' }, { deger: 'Pasif', etiket: 'Pasif (kullanım dışı)' }], a.durum))
        : h('p', { class: 'soluk' }, 'Durum yalnızca Aktif ve Pasif arasında değiştirilebilir (açık iş emri yokken).'),
      dugme);
    f.gonderim(dugme, async () => {
      const v = {
        aracId: a.aracId, plaka: f.deger('plaka'), tur: f.deger('tur'), sayacTuru: f.deger('sayacTuru'),
        markaModel: f.deger('markaModel'), modelYili: f.sayi('modelYili'), sasiNo: f.deger('sasiNo'),
        alisTarihi: f.deger('alisTarihi'), alisBedeli: f.sayi('alisBedeli'), not: f.deger('not')
      };
      if (durumDegisebilir) {
        v.durum = f.deger('durum');
        if (v.durum === 'Pasif' && a.durum !== 'Pasif' &&
          !(await onayIste(a.aracId + ' pasif yapılacak. Pasif araca sayaç, yakıt ve iş emri girilemez. Devam edilsin mi?', 'Pasif yap', 'Vazgeç', true))) return;
      }
      await API().cagir('aracGuncelle', v, { istekId: f.istekId });
      bildir('Araç bilgileri kaydedildi.');
      APP().verileriYenile();
      APP().yenidenCiz();
    });
    return h('details', { class: 'diger' }, h('summary', null, 'Düzenle'), f.el);
  }

  /* ---------------- Stok ---------------- */
  async function stok(kap) {
    baslik(kap, 'Stok');
    kap.appendChild(h('div', { class: 'dugmeler' },
      h('a', { class: 'btn btn-birincil', href: '#/parca/alis' }, S('paket', 20), 'Parça alışı'),
      h('a', { class: 'btn', href: '#/parca/yeni' }, S('arti', 20), 'Parça ekle')));
    const arama = h('input', { type: 'search', placeholder: 'Parça kodu veya adı ara…', 'aria-label': 'Parça ara' });
    kap.appendChild(h('div', { class: 'arac-cubugu' }, h('div', { class: 'ara-kutu' }, S('ara', 18), arama)));
    const sonuc = h('div');
    kap.appendChild(sonuc);
    const liste = await yukle(kap, () => API().cagir('stokListe', {}));
    if (!liste || !kap.isConnected) return;
    const norm = (s) => String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
    const toplam = liste.reduce((t, p) => t + (Number(p.stokDegeri) || 0), 0);
    const st = suzulenTablo([
      { baslik: 'Kod', deger: (p) => p.parcaKodu },
      { baslik: 'Ad', deger: (p) => p.parcaAdi },
      { baslik: 'Stok', deger: (p) => B.sayi(p.stok), sinif: 'sayi' },
      { baslik: 'Birim', deger: (p) => p.birim },
      { baslik: 'Ort. maliyet', deger: (p) => B.para(p.ortMaliyet), sinif: 'sayi' },
      { baslik: 'Stok değeri', deger: (p) => B.para(p.stokDegeri), sinif: 'sayi' },
      { baslik: 'Durum', deger: (p) => (p.kritik ? rozet('Kritik', 'hata') : rozet('Yeterli', 'basari')) }
    ], liste, null, 'Parça bulunamadı.');
    sonuc.append(st.kok, h('p', null, h('strong', null, 'Toplam stok değeri: '), B.para(toplam)));
    function ciz() {
      const q = norm(arama.value.trim());
      st.suz((p) => !q || norm(p.parcaKodu + ' ' + p.parcaAdi).includes(q));
    }
    arama.addEventListener('input', ciz);
    ciz();
  }

  /* ---------------- Parça Alışı ---------------- */
  function parcaAlis(kap) {
    baslik(kap, 'Parça Alışı');
    const f = new Form();
    const sonucKutu = h('div', { class: 'basari-kutu', hidden: true, role: 'status' });
    const parca = aramaliSecim(parcaSecenekleri(), null, 'Parça kodu veya adı yazın…');
    const firma = aramaliSecim(firmaSecenekleri(), null, 'Firma adı yazın…');
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Alışı kaydet');
    f.el.append(
      sonucKutu,
      f.alan('parcaKodu', 'Parça', parca, { zorunlu: true }),
      h('div', { class: 'iki-sutun' },
        f.alan('miktar', 'Miktar', sayiGirisi(false), { zorunlu: true }),
        f.alan('birimFiyat', 'Birim fiyat (KDV hariç, TL)', sayiGirisi(false), { zorunlu: true })),
      f.alan('firmaId', 'Firma', firma, { zorunlu: true }),
      f.alan('faturaNo', 'Fatura no', metinGirisi()),
      dugme);
    f.gonderim(dugme, async () => {
      sonucKutu.hidden = true;
      const p = parca.secili();
      const s = await API().cagir('parcaAlis', {
        parcaKodu: parca.deger(), miktar: f.sayi('miktar'), birimFiyat: f.sayi('birimFiyat'),
        firmaId: firma.deger(), faturaNo: f.deger('faturaNo')
      }, { istekId: f.istekId });
      const birim = p ? p.nesne.birim : '';
      sonucKutu.textContent = 'Kaydedildi (' + s.hareketId + '). Yeni stok: ' + B.sayi(s.yeniStok) + ' ' + birim +
        ' · Yeni ortalama maliyet: ' + B.para(s.yeniOrtMaliyet);
      f.alanlar.miktar.input.value = '';
      f.alanlar.birimFiyat.input.value = '';
      f.alanlar.faturaNo.input.value = '';
      if (p) { p.nesne.stok = s.yeniStok; if ('ortMaliyet' in p.nesne) p.nesne.ortMaliyet = s.yeniOrtMaliyet; }
      sonucKutu.hidden = false;
      bildir('Parça alışı kaydedildi.');
      APP().verileriYenile();
    });
    kap.appendChild(f.el);
  }

  /* ---------------- Toplu Parça Alışı (proje sahibinin isteği) ---------------- */
  // Bir faturanın bütün kalemleri tek ekranda; kartı olmayan parçanın kartı satırdan açılır.
  // Tasarım: tasarim/2026-11-30-toplu-parca-alisi-tasarim.md · Servis: topluParcaAlis
  const TOPLU_EN_FAZLA = 50;

  function topluParcaAlis(kap) {
    const T = window.KT_TOPLU;
    const d = veri();
    baslik(kap, 'Toplu Parça Alışı', undefined, 'Bir faturanın bütün kalemlerini tek seferde stoğa işleyin.');

    const norm = (s) => String(s || '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/\s+/g, ' ').trim();
    const secenekler = parcaSecenekleri().filter((s) => s.nesne.aktif !== 'Hayir');
    const birimler = (d.listeler && d.listeler.Birim) || [];
    const varsayilanBirim = birimler.includes('Adet') ? 'Adet' : (birimler[0] || '');

    /** Yazı mevcut bir kartın koduna, adına ya da liste etiketine tam karşılık geliyorsa o kart. */
    function eslestir(metin) {
      const m = norm(metin);
      if (!m) return null;
      return secenekler.find((s) => norm(s.deger) === m || norm(s.nesne.parcaAdi) === m || norm(s.etiket) === m) || null;
    }

    const f = new Form({ class: 'form toplu-form' });
    const firma = aramaliSecim(firmaSecenekleri(), null, 'Firma adı yazın…');
    const satirKap = h('div', { class: 'toplu-satirlar' });
    const ozet = h('div', { class: 'toplu-ozet', 'aria-live': 'polite' });
    const ekleDugme = h('button', { type: 'button', class: 'btn btn-kucuk', onclick: () => { const y = satirEkle(); if (y) y.parca.input.focus(); } },
      S('arti', 18), 'Satır ekle');
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Stoğa işle');
    const sonucKutu = h('div', { class: 'basari-kutu toplu-sonuc-kutu', hidden: true, role: 'status' });
    const satirlar = [];
    let kimlik = null; // {id, govde}: T.kimlikSec ile yönetilir

    function durum(s) {
      const sec = s.parca.secili();
      return { parca: sec ? sec.deger : s.parca.metin(), miktar: T.sayiOku(s.miktar.value), birimFiyat: T.sayiOku(s.fiyat.value) };
    }

    function toplamGuncelle() {
      const ds = satirlar.map(durum);
      const n = ds.filter((x) => T.satirDurumu(x) === 'tamam').length;
      ozet.replaceChildren(h('span', null, n + ' kalem'), h('span', null, 'Toplam (KDV hariç): ', h('strong', null, B.para(T.toplam(ds)) || '0,00 TL')));
    }

    function guncelle(s) {
      const yeni = !s.parca.secili() && s.parca.metin() !== '';
      s.yeniAlan.hidden = !yeni;
      const x = durum(s);
      const tutarVar = typeof x.miktar === 'number' && isFinite(x.miktar) && typeof x.birimFiyat === 'number' && isFinite(x.birimFiyat);
      s.tutar.textContent = tutarVar ? B.para(T.round2(x.miktar * x.birimFiyat)) : '—';
      s.el.classList.remove('satir-hata');
      toplamGuncelle();
    }

    function sayiYaz(input, n) {
      input.value = T.sayiMetni(n); // hassasiyet korunur (B.sayi 2 ondalığa yuvarlar)
    }

    /** Excel'den yapıştırma: sekme/satır sonu içeren metin satırlara dağıtılır. */
    function yapistir(e, s) {
      const metin = (e.clipboardData || window.clipboardData).getData('text');
      if (!/[\t\n]/.test(metin)) return;
      e.preventDefault();
      const gelen = T.yapistirAyristir(metin);
      let i = satirlar.indexOf(s);
      for (const x of gelen) {
        const hedef = satirlar[i] || satirEkle();
        if (!hedef) break;
        hedef.parca.metinAyarla(x.parca);
        sayiYaz(hedef.miktar, x.miktar);
        sayiYaz(hedef.fiyat, x.birimFiyat);
        guncelle(hedef);
        i++;
      }
      bildir(gelen.length + ' satır yapıştırıldı. Kontrol edip "Stoğa işle"ye basın.');
    }

    function satirEkle() {
      if (satirlar.length >= TOPLU_EN_FAZLA) {
        bildir('Bir faturada en fazla ' + TOPLU_EN_FAZLA + ' kalem girilebilir.', 'uyari');
        return null;
      }
      const s = {};
      s.parca = aramaliSecim(secenekler, () => guncelle(s), 'Parça kodu, adı ya da yeni parça adı',
        { serbest: true, eslestir, yazinca: () => guncelle(s) });
      s.parca.input.setAttribute('aria-label', 'Parça');
      s.miktar = sayiGirisi(false, { placeholder: 'Miktar', 'aria-label': 'Miktar', class: 'toplu-miktar' });
      s.fiyat = sayiGirisi(false, { placeholder: 'Birim fiyat', 'aria-label': 'Birim fiyat (KDV hariç, TL)', class: 'toplu-fiyat' });
      s.tutar = h('div', { class: 'toplu-tutar', 'aria-label': 'Tutar' }, '—');
      s.birim = secimKutusu(birimler, varsayilanBirim);
      s.birim.setAttribute('aria-label', 'Yeni kartın birimi');
      s.kategori = metinGirisi({ placeholder: 'Kategori (isteğe bağlı)', 'aria-label': 'Yeni kartın kategorisi' });
      s.yeniAlan = h('div', { class: 'toplu-yeni', hidden: true },
        rozet('★ Yeni parça kartı açılacak', 'uyari'), s.birim, s.kategori);
      s.sil = h('button', { type: 'button', class: 'btn btn-hayalet btn-kucuk toplu-sil', 'aria-label': 'Satırı sil', onclick: () => satirSil(s) },
        S('kapat', 18));
      s.el = h('div', { class: 'toplu-satir' }, h('div', { class: 'toplu-parca' }, s.parca.kok, s.yeniAlan), s.miktar, s.fiyat, s.tutar, s.sil);
      [s.miktar, s.fiyat].forEach((i) => i.addEventListener('input', () => guncelle(s)));
      s.parca.input.addEventListener('paste', (e) => yapistir(e, s));
      s.fiyat.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && satirlar[satirlar.length - 1] === s) {
          const y = satirEkle();
          if (y) y.parca.input.focus();
        }
      });
      satirlar.push(s);
      satirKap.appendChild(s.el);
      toplamGuncelle();
      return s;
    }

    function satirSil(s) {
      if (satirlar.length === 1) { // son satır silinmez, temizlenir
        s.parca.metinAyarla('');
        s.miktar.value = '';
        s.fiyat.value = '';
        guncelle(s);
        return;
      }
      satirlar.splice(satirlar.indexOf(s), 1);
      s.el.remove();
      toplamGuncelle();
    }

    // Satırlarda Enter formu göndermesin (fiyat alanında yeni satır ekler).
    satirKap.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); });

    f.el.append(
      f.alan('firmaId', 'Firma', firma, { zorunlu: true }),
      h('p', { class: 'alan-aciklama toplu-firma-ek' }, 'Firma listede yoksa: ', h('a', { href: '#/firma/yeni' }, 'Firma ekle')),
      h('div', { class: 'iki-sutun' },
        f.alan('faturaNo', 'Fatura no', metinGirisi(), { zorunlu: true }),
        f.alan('faturaTarihi', 'Fatura tarihi', tarihGirisi(B.bugun()), { zorunlu: true })),
      h('div', { class: 'toplu-baslik', 'aria-hidden': 'true' },
        h('span', null, 'Parça'), h('span', null, 'Miktar'), h('span', null, 'Birim fiyat (KDV hariç)'), h('span', { class: 'sayi' }, 'Tutar'), h('span')),
      satirKap,
      h('div', { class: 'dugmeler' }, ekleDugme),
      h('p', { class: 'alan-aciklama' }, 'İpucu: Excel\'den Parça, Miktar, Birim fiyat sütunlarını kopyalayıp ilk Parça kutusuna yapıştırabilirsiniz.'),
      ozet,
      dugme);

    f.gonderim(dugme, async () => {
      satirlar.forEach((s) => s.el.classList.remove('satir-hata'));
      const gonderilen = [];
      const istekSatirlari = [];
      let sorunlu = null;
      satirlar.forEach((s) => {
        const x = durum(s);
        const dr = T.satirDurumu(x);
        if (dr === 'bos') return;
        if (dr !== 'tamam') {
          s.el.classList.add('satir-hata');
          if (!sorunlu) sorunlu = s;
          return;
        }
        const sec = s.parca.secili();
        gonderilen.push(s);
        istekSatirlari.push(sec
          ? { parcaKodu: sec.deger, miktar: x.miktar, birimFiyat: x.birimFiyat }
          : { yeniParca: { parcaAdi: s.parca.metin(), birim: s.birim.value, kategori: s.kategori.value.trim() }, miktar: x.miktar, birimFiyat: x.birimFiyat });
      });
      if (sorunlu) {
        f.hata(null, 'İşaretli satırlarda parça, miktar ve birim fiyat eksiksiz ve sıfırdan büyük olmalı.');
        sorunlu.parca.input.focus();
        throw { kod: 'ON_DOGRULAMA' };
      }
      if (!gonderilen.length) {
        f.hata(null, 'En az bir kalem girin.');
        throw { kod: 'ON_DOGRULAMA' };
      }
      const istek = T.istekHazirla({ firmaId: firma.deger(), faturaNo: f.deger('faturaNo'), faturaTarihi: f.deger('faturaTarihi') }, istekSatirlari);
      // Aynı gövde → aynı kimlik (zaman aşımından sonra tekrar güvenli); değiştiyse yeni kimlik.
      kimlik = T.kimlikSec(kimlik, istek, () => API().yeniId());
      let s;
      try {
        s = await API().cagir('topluParcaAlis', istek, { istekId: kimlik.id });
      } catch (hata) {
        const m = hata && /^satir:(\d+)$/.exec(hata.alan || '');
        const hs = m ? gonderilen[Number(m[1]) - 1] : null;
        if (hs) {
          f.hata(null, hata.mesaj);
          hs.el.classList.add('satir-hata');
          hs.parca.input.focus();
          throw { kod: 'ON_DOGRULAMA' };
        }
        throw hata;
      }

      kimlik = null; // başarı: bir sonraki kayıt yeni kimlik alır

      // Başarı: ekrandaki parça listesini hemen güncelle (tazesi arka planda gelir).
      // Adlar sunucunun döndürdüğü parça kodlarından bulunur (satır sırasına güvenilmez).
      const yerel = d.parcalar || (d.parcalar = []);
      const adlar = {};
      yerel.forEach((p) => { adlar[p.parcaKodu] = p.parcaAdi; });
      s.yeniParcalar.forEach((p) => {
        adlar[p.parcaKodu] = p.parcaAdi;
        const y = istekSatirlari.find((x) => x.yeniParca && x.yeniParca.parcaAdi === p.parcaAdi);
        if (!yerel.some((q) => q.parcaKodu === p.parcaKodu)) { // yeni sunucuda api.js zaten ekledi
          yerel.push({ parcaKodu: p.parcaKodu, parcaAdi: p.parcaAdi, birim: y ? y.yeniParca.birim : '', minStok: 0, stok: 0, ortMaliyet: 0, aktif: 'Evet' });
        }
      });
      s.hareketler.forEach((x) => { const p = yerel.find((q) => q.parcaKodu === x.parcaKodu); if (p) p.stok = x.yeniStok; });

      const yeniKodlar = s.yeniParcalar.map((p) => p.parcaKodu);
      sonucKutu.replaceChildren(
        h('p', null, S('tamam', 20), h('strong', null, ' ' + s.hareketler.length + ' kalem stoğa işlendi'),
          yeniKodlar.length ? ' · ' + yeniKodlar.length + ' yeni parça kartı açıldı (' + yeniKodlar.join(', ') + ')' : '',
          ' · Toplam (KDV hariç): ' + B.para(s.toplam)),
        h('ul', { class: 'toplu-sonuc' }, s.hareketler.map((x) =>
          h('li', null, x.parcaKodu + ' · ' + (adlar[x.parcaKodu] || '') + ' — yeni stok: ' + B.sayi(x.yeniStok)))),
        h('div', { class: 'dugmeler' },
          h('button', { type: 'button', class: 'btn btn-kucuk', onclick: () => { kap.replaceChildren(); topluParcaAlis(kap); } }, 'Yeni fatura gir'),
          h('a', { class: 'btn btn-kucuk', href: '#/stok' }, 'Stoğa git')));
      f.el.hidden = true;
      sonucKutu.hidden = false;
      sonucKutu.scrollIntoView({ block: 'nearest' });
      bildir(s.hareketler.length + ' kalem stoğa işlendi.');
      APP().verileriYenile();
    });

    kap.append(sonucKutu, f.el);
    for (let i = 0; i < 3; i++) satirEkle();
  }

  /* ---------------- Parça Ekle ---------------- */
  function parcaYeni(kap) {
    baslik(kap, 'Parça Ekle');
    const d = veri();
    const f = new Form();
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Parçayı kaydet');
    f.el.append(
      f.alan('parcaAdi', 'Parça adı', metinGirisi(), { zorunlu: true }),
      f.alan('birim', 'Birim', secimKutusu((d.listeler && d.listeler.Birim) || [], '', 'Seçin'), { zorunlu: true }),
      f.alan('minStok', 'Minimum stok', sayiGirisi(false, { value: '0' }), { zorunlu: true }),
      f.alan('kategori', 'Kategori', metinGirisi()),
      f.alan('uyumluAracTurleri', 'Uyumlu araç türleri', metinGirisi({ placeholder: 'Ör. Transmikser, Pompa' })),
      f.alan('rafYeri', 'Raf yeri', metinGirisi()),
      dugme);
    f.gonderim(dugme, async () => {
      const s = await API().cagir('parcaEkle', {
        parcaAdi: f.deger('parcaAdi'), birim: f.deger('birim'), minStok: f.sayi('minStok'),
        kategori: f.deger('kategori'), uyumluAracTurleri: f.deger('uyumluAracTurleri'), rafYeri: f.deger('rafYeri')
      }, { istekId: f.istekId });
      if (!s._degisen) (veri().parcalar || []).push({ parcaKodu: s.parcaKodu, parcaAdi: f.deger('parcaAdi'), birim: f.deger('birim'), minStok: f.sayi('minStok') || 0, stok: 0, ortMaliyet: 0 });
      bildir(s.parcaKodu + ' kodu ile kaydedildi.');
      APP().verileriYenile();
      location.hash = '#/stok';
    });
    kap.appendChild(f.el);
  }

  /* ---------------- Firma Ekle ---------------- */
  function firmaYeni(kap) {
    baslik(kap, 'Firma Ekle');
    const d = veri();
    const f = new Form();
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Firmayı kaydet');
    f.el.append(
      f.alan('firmaAdi', 'Firma adı', metinGirisi(), { zorunlu: true }),
      f.alan('tur', 'Tür', secimKutusu((d.listeler && d.listeler.FirmaTur) || [], '', 'Seçin'), { zorunlu: true }),
      f.alan('vergiNo', 'Vergi no', sayiGirisi(true, { maxlength: 11 }), { aciklama: '10 veya 11 hane (isteğe bağlı)' }),
      f.alan('telefon', 'Telefon', h('input', { type: 'tel', autocomplete: 'off' })),
      f.alan('adres', 'Adres', metinKutusu()),
      dugme);
    f.gonderim(dugme, async () => {
      const s = await API().cagir('firmaEkle', {
        firmaAdi: f.deger('firmaAdi'), tur: f.deger('tur'), vergiNo: f.deger('vergiNo'),
        telefon: f.deger('telefon'), adres: f.deger('adres')
      }, { istekId: f.istekId });
      if (!s._degisen) (veri().firmalar || []).push({ firmaId: s.firmaId, firmaAdi: f.deger('firmaAdi'), tur: f.deger('tur') });
      Object.values(f.alanlar).forEach((a) => { if (a.input.tagName !== 'SELECT') a.input.value = ''; });
      bildir(s.firmaId + ' kodu ile kaydedildi.');
      APP().verileriYenile();
    });
    kap.appendChild(f.el);
  }

  /* ---------------- Bekleyen Faturalar ---------------- */

  /** Dönmüş, faturası tamamlanmamış dış servis kaydı: fatura PDF'i görme/yükleme ve fatura bilgisi girme. */
  function bekleyenFaturaKarti(r) {
    const yenile = () => APP().yenidenCiz();
    const kart = h('div', { class: 'kart' },
      h('h3', { style: 'margin-top:0' },
        plaka(r.plaka), h('a', { href: '#/isemri/' + encodeURIComponent(r.isEmriNo) }, r.isEmriNo), h('span', { class: 'soluk', style: 'font-weight:400' }, r.firmaAdi || r.firmaId)),
      h('dl', { class: 'bilgi-listesi' },
        h('dt', null, 'Yapılan iş'), h('dd', null, r.yapilanIs),
        h('dt', null, 'Gönderim / dönüş'), h('dd', null, B.tarih(r.gonderimTarihi) + ' → ' + B.tarih(r.donusTarihi)),
        r.faturaNo ? [h('dt', null, 'Fatura no'), h('dd', null, r.faturaNo)] : null));

    // Fatura dosyası: varsa aç, yoksa / değiştirmek için yükle
    const dosyaAlani = h('div', { class: r.faturaDosyasi ? 'basari-kutu' : 'uyari-kutu' });
    if (r.faturaDosyasi) {
      dosyaAlani.append(
        S('belge', 20), h('strong', { style: 'flex:1 1 auto' }, 'Fatura yüklendi'),
        h('button', { type: 'button', class: 'btn btn-kucuk', onclick: () => dosyaAc(r.faturaDosyasi) }, 'Faturayı aç'));
    } else {
      dosyaAlani.append(h('strong', null, 'Fatura dosyası yüklenmedi.'));
    }
    kart.appendChild(dosyaAlani);

    const yf = new Form();
    const dosya = h('input', { type: 'file', accept: 'application/pdf,image/*' });
    const yDugme = h('button', { type: 'submit', class: 'btn' }, r.faturaDosyasi ? 'Yeni dosyayı yükle' : 'Faturayı yükle');
    yf.el.append(
      yf.alan('dosya', r.faturaDosyasi ? 'Faturayı değiştir (PDF veya fotoğraf)' : 'Fatura PDF\'i (veya fotoğrafı)', dosya,
        { zorunlu: true, aciklama: 'En çok 10 MB' }),
      yDugme);
    yf.alanlar.dosya.deger = () => (dosya.files[0] ? dosya.files[0].name : '');
    yf.gonderim(yDugme, async () => {
      const hazir = await dosyaHazirlaVeyaHata(yf, dosya.files[0]);
      await API().cagir('faturaDosyasiEkle', { kayitId: r.kayitId, dosya: { ad: hazir.ad, mime: hazir.mime, base64: hazir.base64 } }, { istekId: yf.istekId });
      bildir('Fatura dosyası yüklendi.');
      yenile();
    });
    kart.appendChild(r.faturaDosyasi ? h('details', { class: 'diger' }, h('summary', null, 'Faturayı değiştir'), yf.el) : yf.el);

    // Fatura bilgisi
    const v0 = veri();
    const f = new Form();
    const oranlar = ((v0.listeler && v0.listeler.KdvOrani) || [0, 0.01, 0.1, 0.2]).map((o) => ({ deger: Number(o), etiket: B.oran(o) }));
    const varsayilan = r.kdvOrani !== '' && r.kdvOrani !== undefined ? Number(r.kdvOrani) : (v0.parametreler ? v0.parametreler.varsayilanKdvOrani : 0.2);
    const dugme = h('button', { type: 'submit', class: 'btn btn-birincil' }, 'Fatura bilgisini kaydet');
    f.el.append(
      f.alan('faturaNo', 'Fatura no', metinGirisi({ value: r.faturaNo || '' }), { zorunlu: true }),
      f.alan('faturaTarihi', 'Fatura tarihi', tarihGirisi(r.faturaTarihi || B.bugun()), { zorunlu: true }),
      f.alan('kdvHaricTutar', 'KDV hariç tutar (TL)', sayiGirisi(false, { value: r.kdvHaricTutar !== '' && r.kdvHaricTutar !== undefined ? B.sayi(r.kdvHaricTutar) : '' }), { zorunlu: true }),
      f.alan('kdvOrani', 'KDV oranı', secimKutusu(oranlar, varsayilan), { zorunlu: true }),
      dugme);
    f.gonderim(dugme, async () => {
      const s = await API().cagir('faturaGir', {
        kayitId: r.kayitId, faturaNo: f.deger('faturaNo'), faturaTarihi: f.deger('faturaTarihi'),
        kdvHaricTutar: f.sayi('kdvHaricTutar'), kdvOrani: Number(f.deger('kdvOrani'))
      }, { istekId: f.istekId });
      bildir('Fatura kaydedildi. Genel toplam: ' + B.para(s.genelToplam));
      yenile();
    });
    kart.appendChild(h('details', { class: 'diger' }, h('summary', null, 'Fatura bilgisi gir'), f.el));
    return kart;
  }

  async function faturalar(kap) {
    baslik(kap, 'Bekleyen Faturalar');
    const d = await yukle(kap, () => API().cagir('bekleyenFaturalar', {}));
    if (!d || !kap.isConnected) return;
    const git = (r) => { location.hash = '#/isemri/' + encodeURIComponent(r.isEmriNo); };
    const temel = [
      { baslik: 'İş emri', deger: (r) => h('a', { href: '#/isemri/' + encodeURIComponent(r.isEmriNo) }, r.isEmriNo) },
      { baslik: 'Araç', deger: (r) => aracGosterim(r.aracId, r.plaka) },
      { baslik: 'Firma', deger: (r) => r.firmaAdi || r.firmaId },
      { baslik: 'Yapılan iş', deger: (r) => r.yapilanIs }
    ];
    kap.appendChild(h('h2', null, 'Fatura bekleyen (' + d.faturaBekleyen.length + ')'));
    if (d.faturaBekleyen.length) {
      kap.appendChild(h('p', { class: 'soluk' }, 'Dış servisten dönen araçlar. Fatura PDF\'ini yükleyin, ardından fatura bilgisini girin.'));
      d.faturaBekleyen.forEach((r) => kap.appendChild(bekleyenFaturaKarti(r)));
    } else {
      kap.appendChild(bosMesaj('Fatura bekleyen kayıt yok.'));
    }
    kap.appendChild(h('h2', null, 'Dışarıdaki araçlar (' + d.disarida.length + ')'));
    kap.appendChild(d.disarida.length
      ? tablo(temel.concat([
        { baslik: 'Gönderim', deger: (r) => B.tarih(r.gonderimTarihi) },
        { baslik: 'Gün', deger: (r) => (r.gun === null ? '—' : r.gun + ' gün'), sinif: 'sayi' }
      ]), d.disarida, git)
      : bosMesaj('Dış serviste araç yok.'));
  }

  window.KT_UI = { h, bildir, onayIste, rozet, listeAnimasyonu };
  window.KT_EKRAN = {
    giris, ana, sayac, yakit, isEmriYeni, isEmriListe, isEmriDetay,
    araclar, aracYeni, aracDetay, stok, parcaAlis, topluParcaAlis, parcaYeni, firmaYeni, faturalar, arsiv, servisRaporu, aylikRapor, raporlar
  };
})();
