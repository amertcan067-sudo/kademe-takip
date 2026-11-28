/**
 * Oturum.gs – PIN ile giriş, çıkış, oturum anahtarı (token), hatalı PIN sınırı, yetki.
 *
 * Token ScriptProperties'te 'tok_'+token anahtarıyla {k: kullaniciAdi, s: bitişZamanıMs} olarak tutulur.
 * Session.getActiveUser() KULLANILMAZ.
 */

var ROL_KISA = { KademeSorumlusu: 'K', Ofis: 'O', Yonetici: 'Y' };

var GIRIS_HATASI = 'Kullanıcı adı veya PIN hatalı.';
var OTURUM_MESAJI = 'Oturum süresi doldu. Lütfen tekrar giriş yapın.';

function giris(veri) {
  var kullaniciAdi = String(veri.kullaniciAdi || '').trim().toLowerCase();
  var pin = String(veri.pin === undefined || veri.pin === null ? '' : veri.pin).trim();
  if (!kullaniciAdi || !pin) throw ktHata_('DOGRULAMA', GIRIS_HATASI);

  var cache = CacheService.getScriptCache();
  var sayacAnahtari = 'pin_' + kullaniciAdi;
  var deneme = parseInt(cache.get(sayacAnahtari) || '0', 10);
  if (deneme >= 5) throw ktHata_('KILITLI', 'Çok sayıda hatalı deneme. 15 dakika sonra tekrar deneyin.');

  var bulunan = null;
  var satirlar = oku_('Kullanicilar', ['Eposta', 'AdSoyad', 'Rol', 'Aktif', 'PIN']);
  for (var i = 0; i < satirlar.length; i++) {
    if (String(satirlar[i].Eposta).trim().toLowerCase() === kullaniciAdi) { bulunan = satirlar[i]; break; }
  }

  var dogru = bulunan &&
    String(bulunan.Aktif).trim() === 'Evet' &&
    String(bulunan.PIN).trim() === pin &&
    ROL_KISA[String(bulunan.Rol).trim()];

  if (!dogru) {
    deneme++;
    cache.put(sayacAnahtari, String(deneme), 900); // 15 dk
    if (deneme >= 5) throw ktHata_('KILITLI', 'Çok sayıda hatalı deneme. 15 dakika sonra tekrar deneyin.');
    throw ktHata_('DOGRULAMA', GIRIS_HATASI);
  }
  cache.remove(sayacAnahtari);

  var gun = Number(parametre_('OturumGun', 30)) || 30;
  var bitis = Date.now() + gun * 24 * 60 * 60 * 1000;
  var token = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty('tok_' + token, JSON.stringify({ k: kullaniciAdi, s: bitis }));

  return {
    token: token,
    kullanici: {
      kullaniciAdi: kullaniciAdi,
      adSoyad: String(bulunan.AdSoyad).trim(),
      rol: String(bulunan.Rol).trim()
    },
    gecerlilik: tarihMetni_(new Date(bitis))
  };
}

function cikis(veri, kullanici, istek) {
  var token = String((istek && istek.token) || '');
  if (token) PropertiesService.getScriptProperties().deleteProperty('tok_' + token);
  return {};
}

/**
 * Her istekte: token var mı, süresi geçmemiş mi, kullanıcı hâlâ Aktif=Evet mi?
 * Rol her seferinde Kullanicilar'dan okunur (önbellek 60 sn).
 */
function oturumKontrol_(token) {
  if (!token || typeof token !== 'string' || token.length > 64) throw ktHata_('OTURUM_YOK', OTURUM_MESAJI);
  var props = PropertiesService.getScriptProperties();
  var ham = props.getProperty('tok_' + token);
  if (!ham) throw ktHata_('OTURUM_YOK', OTURUM_MESAJI);
  var t;
  try { t = JSON.parse(ham); } catch (e) { t = null; }
  if (!t || !t.k || !(t.s > Date.now())) {
    props.deleteProperty('tok_' + token);
    throw ktHata_('OTURUM_YOK', OTURUM_MESAJI);
  }
  var k = kullanicilar_()[t.k];
  if (!k || k.aktif !== 'Evet' || !ROL_KISA[k.rol]) throw ktHata_('OTURUM_YOK', OTURUM_MESAJI);
  return { kullaniciAdi: k.kullaniciAdi, adSoyad: k.adSoyad, rol: k.rol, rolKisa: ROL_KISA[k.rol] };
}

/** Rol kontrolü tek yerde (K16). roller: 'KOY', 'OY' gibi. */
function yetkiKontrol_(kullanici, roller) {
  if (!kullanici || roller.indexOf(kullanici.rolKisa) < 0) {
    throw ktHata_('YETKI_YOK', 'Bu işlem için yetkiniz yok.');
  }
}

/** Ofis veya Yönetici mi? (maliyet alanlarını göstermek için) */
function ofisMi_(kullanici) {
  return kullanici && (kullanici.rolKisa === 'O' || kullanici.rolKisa === 'Y');
}

/** Süresi dolmuş tok_ anahtarlarını siler (gunlukBakim çağırır). Döner: silinen sayısı. */
function tokenTemizle_() {
  var props = PropertiesService.getScriptProperties();
  var hepsi = props.getProperties();
  var simdi = Date.now();
  var silinen = 0;
  Object.keys(hepsi).forEach(function (k) {
    if (k.indexOf('tok_') !== 0) return;
    var t = null;
    try { t = JSON.parse(hepsi[k]); } catch (e) { t = null; }
    if (!t || !(t.s > simdi)) { props.deleteProperty(k); silinen++; }
  });
  return silinen;
}
