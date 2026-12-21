/* Global Islamic Care — অ্যাপ (PWA)
 * ১) সার্ভিস ওয়ার্কার চালু করে (শুধু অফলাইন পাতার জন্য)
 * ২) Android/Chrome-এ নিচে ছোট "অ্যাপ ইনস্টল করুন" ব্যানার দেখায়
 * ৩) iPhone/iPad-এ "Share > Add to Home Screen" টিপ দেখায়
 * কেউ ✕ চাপলে ৭ দিন আর দেখায় না। অ্যাপ হিসেবে খোলা থাকলে কিছুই দেখায় না।
 */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    });
  }

  var HIDE_KEY = 'gic_pwa_banner_hidden_until';
  var HIDE_DAYS = 7;

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }
  function isHidden() {
    try { return Number(localStorage.getItem(HIDE_KEY) || 0) > Date.now(); } catch (e) { return false; }
  }
  function hideForAWhile() {
    try { localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 864e5)); } catch (e) {}
  }
  function isIOS() {
    var ua = navigator.userAgent || '';
    return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function isIOSSafari() {
    var ua = navigator.userAgent || '';
    return isIOS() && /safari/i.test(ua) && !/crios|fxios|edgios|fbav|fban|instagram|line\//i.test(ua);
  }

  if (isStandalone()) return;

  var deferredPrompt = null;
  var banner = null;

  function addStyles() {
    if (document.getElementById('gic-pwa-style')) return;
    var s = document.createElement('style');
    s.id = 'gic-pwa-style';
    s.textContent =
      '#gic-pwa-banner{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));' +
      'max-width:460px;margin:0 auto;z-index:99998;display:flex;align-items:center;gap:12px;' +
      'padding:12px 12px 12px 14px;border-radius:16px;background:rgba(10,22,40,.97);color:#F8FAFC;' +
      'border:1px solid rgba(200,151,42,.4);box-shadow:0 12px 32px rgba(0,0,0,.35);' +
      "font-family:'Noto Serif Bengali','Hind Siliguri',-apple-system,BlinkMacSystemFont,sans-serif;" +
      'font-size:14px;line-height:1.45;animation:gicPwaUp .35s ease-out}' +
      '@keyframes gicPwaUp{from{transform:translateY(120%);opacity:0}to{transform:none;opacity:1}}' +
      '#gic-pwa-banner img{width:42px;height:42px;border-radius:11px;flex:0 0 auto}' +
      '#gic-pwa-banner .gp-txt{flex:1 1 auto;min-width:0}' +
      '#gic-pwa-banner .gp-t{font-weight:800;color:#E4B94A;font-size:14.5px}' +
      '#gic-pwa-banner .gp-s{color:rgba(255,255,255,.78);font-size:12.5px}' +
      '#gic-pwa-banner .gp-go{flex:0 0 auto;border:0;border-radius:999px;padding:10px 16px;font:inherit;' +
      'font-weight:800;font-size:13.5px;background:linear-gradient(135deg,#E4B94A,#C8972A);color:#0A1628;cursor:pointer}' +
      '#gic-pwa-banner .gp-x{flex:0 0 auto;border:0;background:transparent;color:rgba(255,255,255,.6);' +
      'font-size:20px;line-height:1;padding:6px;cursor:pointer}';
    document.head.appendChild(s);
  }

  function removeBanner() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
  }

  function showBanner(mode) {
    if (banner || isHidden() || isStandalone()) return;
    addStyles();
    banner = document.createElement('div');
    banner.id = 'gic-pwa-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'অ্যাপ ইনস্টল করুন');
    var sub = mode === 'ios'
      ? 'নিচের Share বাটন চাপুন, তারপর "Add to Home Screen"'
      : 'ফোনের হোম স্ক্রিনে এক চাপে খুলুন';
    banner.innerHTML =
      '<img src="/icons/icon-192.png" alt="" width="42" height="42">' +
      '<div class="gp-txt"><div class="gp-t">Global Islamic Care অ্যাপ</div><div class="gp-s"></div></div>' +
      (mode === 'ios' ? '' : '<button type="button" class="gp-go">ইনস্টল করুন</button>') +
      '<button type="button" class="gp-x" aria-label="বন্ধ করুন">✕</button>';
    banner.querySelector('.gp-s').textContent = sub;

    banner.querySelector('.gp-x').addEventListener('click', function () {
      hideForAWhile();
      removeBanner();
    });
    var go = banner.querySelector('.gp-go');
    if (go) {
      go.addEventListener('click', function () {
        if (!deferredPrompt) { removeBanner(); return; }
        var p = deferredPrompt;
        deferredPrompt = null;
        p.prompt();
        p.userChoice.then(function (choice) {
          if (!choice || choice.outcome !== 'accepted') hideForAWhile();
          removeBanner();
        }).catch(removeBanner);
      });
    }
    document.body.appendChild(banner);
  }

  // কুকি ব্যানার খোলা থাকলে ওটা বন্ধ হওয়া পর্যন্ত অপেক্ষা, যাতে দুটো একসাথে না আসে
  function whenClear(fn) {
    var tries = 0;
    (function check() {
      if (!document.body) { setTimeout(check, 500); return; }
      if (document.getElementById('gic-cookie-banner') && tries < 240) { tries++; setTimeout(check, 1500); return; }
      fn();
    })();
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (isHidden()) return;
    setTimeout(function () { whenClear(function () { showBanner('install'); }); }, 4000);
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    removeBanner();
    hideForAWhile();
  });

  if (isIOSSafari() && !isHidden()) {
    window.addEventListener('load', function () {
      setTimeout(function () { whenClear(function () { showBanner('ios'); }); }, 6000);
    });
  }
})();
