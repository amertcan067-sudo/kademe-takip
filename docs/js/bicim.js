// bicim.js – sayı, para, tarih biçimlendirme ve ayrıştırma (Türkçe, tr-TR)
(function (kok) {
  'use strict';

  const sayiBicim0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
  const sayiBicim2 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
  const paraBicim = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  /**
   * Kullanıcının yazdığı sayıyı çözer. '12.000,50' ve '12000.50' ikisi de 12000.5 olur.
   * Kural: son ayırıcı ondalık kabul edilir; ancak tek nokta + 3 hane binlik sayılır ('245.350' → 245350).
   * Boşsa null, çözülemezse NaN döner.
   */
  function sayiAyristir(metin) {
    if (metin === null || metin === undefined) return null;
    let s = String(metin).replace(/\s|TL|₺/gi, '');
    if (s === '') return null;
    let isaret = 1;
    if (s.startsWith('-')) { isaret = -1; s = s.slice(1); }
    if (!/^[\d.,]+$/.test(s)) return NaN;

    const noktalar = (s.match(/\./g) || []).length;
    const virguller = (s.match(/,/g) || []).length;
    let tam = s;
    let kesir = '';

    if (noktalar && virguller) {
      const sonNokta = s.lastIndexOf('.');
      const sonVirgul = s.lastIndexOf(',');
      const ondalik = sonNokta > sonVirgul ? '.' : ',';
      const binlik = ondalik === '.' ? ',' : '.';
      const i = s.lastIndexOf(ondalik);
      tam = s.slice(0, i);
      kesir = s.slice(i + 1);
      if (tam.includes(ondalik)) return NaN;
      if (!binlikGecerli(tam, binlik)) return NaN;
      tam = tam.split(binlik).join('');
    } else if (noktalar || virguller) {
      const ayirici = noktalar ? '.' : ',';
      const parcalar = s.split(ayirici);
      if (parcalar.length === 2) {
        if (ayirici === '.' && parcalar[1].length === 3 && parcalar[0].length > 0) {
          tam = parcalar.join(''); // tek nokta + 3 hane → binlik
        } else {
          tam = parcalar[0];
          kesir = parcalar[1];
        }
      } else {
        if (!binlikGecerli(s, ayirici)) return NaN; // 1.234.567
        tam = parcalar.join('');
      }
    }
    if (tam === '') tam = '0';
    if (!/^\d+$/.test(tam) || (kesir !== '' && !/^\d+$/.test(kesir))) return NaN;
    return isaret * Number(tam + (kesir ? '.' + kesir : ''));
  }

  function binlikGecerli(metin, ayirici) {
    const p = metin.split(ayirici);
    if (p.length === 1) return true;
    if (!/^\d{1,3}$/.test(p[0])) return false;
    return p.slice(1).every((x) => /^\d{3}$/.test(x));
  }

  function sayi(n, ondalik) {
    if (n === null || n === undefined || n === '' || !isFinite(Number(n))) return '';
    return (ondalik === 0 ? sayiBicim0 : sayiBicim2).format(Number(n));
  }

  function para(n) {
    if (n === null || n === undefined || n === '' || !isFinite(Number(n))) return '';
    return paraBicim.format(Number(n)) + ' TL';
  }

  function km(n) {
    const s = sayi(n, 0);
    return s ? s + ' km' : '';
  }

  function saat(n) {
    const s = sayi(n);
    return s ? s + ' saat' : '';
  }

  /** 'YYYY-MM-DD' veya 'YYYY-MM-DDTHH:mm' → 'gg.aa.yyyy' */
  function tarih(m) {
    const r = /^(\d{4})-(\d{2})-(\d{2})/.exec(m || '');
    return r ? r[3] + '.' + r[2] + '.' + r[1] : '';
  }

  /** 'YYYY-MM-DDTHH:mm' → 'gg.aa.yyyy SS:dd' */
  function tarihSaat(m) {
    const r = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(m || '');
    return r ? r[3] + '.' + r[2] + '.' + r[1] + ' ' + r[4] + ':' + r[5] : tarih(m);
  }

  /** Cihazın bugünkü tarihi 'YYYY-MM-DD' */
  function bugun() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /** KDV oranı 0.2 → '%20' */
  function oran(n) {
    return '%' + sayi(Number(n) * 100);
  }

  kok.KT_BICIM = { sayiAyristir, sayi, para, km, saat, tarih, tarihSaat, bugun, oran };
})(typeof window !== 'undefined' ? window : globalThis);
