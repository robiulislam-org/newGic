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

  // ফোনে Chrome-এর "ডেস্কটপ সাইট" চালু থাকলে পুরো পাতা কম্পিউটারের মাপে ছোট হয়ে যায়।
  // তখন একবার সহজ ভাষায় বলে দেয় কীভাবে বন্ধ করবেন (✕ চাপলে ৩ দিন আর দেখায় না)।
  function desktopModeOnPhone() {
    var ua = navigator.userAgent || '';
    if (/Mobile|Android|iPhone|iPad|iPod/i.test(ua)) return false;
    var sw = Math.min(screen.width || 0, screen.height || 0);
    return (navigator.maxTouchPoints || 0) > 0 && sw > 0 && sw <= 600 && window.innerWidth >= sw * 1.6;
  }
  function desktopHint() {
    try { if (Number(localStorage.getItem('gic_dm_hint_until') || 0) > Date.now()) return; } catch (e) {}
    if (!desktopModeOnPhone() || document.getElementById('gic-dm-hint')) return;
    var d = document.createElement('div');
    d.id = 'gic-dm-hint'; d.setAttribute('role', 'alert');
    d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:100002;background:#0f2744;color:#fff;padding:22px 26px;font-family:inherit;font-size:34px;line-height:1.55;box-shadow:0 10px 30px rgba(0,0,0,.35)';
    d.innerHTML = '<b style="display:block;color:#f3d27a;font-size:38px;margin-bottom:6px">লেখা খুব ছোট দেখাচ্ছে?</b>' +
      'আপনার ফোনে Chrome-এর "ডেস্কটপ সাইট" চালু আছে। বন্ধ করতে: Chrome খুলে ⋮ মেনু → সেটিংস → সাইট সেটিংস → ডেস্কটপ সাইট → বন্ধ করুন। তারপর অ্যাপটি আবার খুলুন।' +
      '<button type="button" aria-label="বন্ধ করুন" style="display:block;margin:16px 0 0 auto;border:0;border-radius:40px;background:#c8972a;color:#0a1628;font:inherit;font-size:32px;font-weight:800;padding:14px 34px;cursor:pointer">ঠিক আছে</button>';
    d.querySelector('button').onclick = function () {
      try { localStorage.setItem('gic_dm_hint_until', String(Date.now() + 3 * 864e5)); } catch (e) {}
      d.parentNode && d.parentNode.removeChild(d);
    };
    document.body.appendChild(d);
  }
  window.addEventListener('load', function () { setTimeout(desktopHint, 800); });

  // অ্যাপ হিসেবে খোলা হলে দিনে একবার জানায় (?app=1 দিয়ে দেখানো টেস্ট মোড গোনা হয় না)
  if (isStandalone()) {
    var seen = null; try { seen = localStorage.getItem('gic_app_open_day'); } catch (e) {}
    if (seen !== dhakaDay()) window.addEventListener('load', function () { setTimeout(function () { if (window.__gicAppOpenSent) return; window.__gicAppOpenSent = 1; appPing('open'); }, 2500); });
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

  // ── কতজন অ্যাপ হিসেবে ইনস্টল করেছেন/খুলছেন — শুধু বেনামি ডিভাইস আইডি, আর কিছু না ──
  function appDevice() {
    try {
      var id = localStorage.getItem('gic_app_dev');
      if (!id || !/^d_[a-z0-9]{12,32}$/.test(id)) {
        var r = '';
        if (window.crypto && crypto.getRandomValues) {
          var a = new Uint8Array(12); crypto.getRandomValues(a);
          for (var i = 0; i < a.length; i++) r += (a[i] % 36).toString(36);
        } else { r = (Math.random().toString(36) + Math.random().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 16); }
        id = 'd_' + r;
        localStorage.setItem('gic_app_dev', id);
      }
      return id;
    } catch (e) { return null; }
  }
  function appPlatform() {
    var ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Windows|Macintosh|Linux|CrOS/i.test(ua)) return 'desktop';
    return 'other';
  }
  function dhakaDay() { return new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10); }
  function appPing(ev) {
    var dev = appDevice(); if (!dev) return;
    import('/gic-config.js').then(function (cfg) {
      return fetch(cfg.supabaseUrl + '/rest/v1/rpc/gic_app_ping', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey },
        body: JSON.stringify({ p_device: dev, p_event: ev, p_platform: appPlatform() })
      });
    }).then(function (r) {
      if (r && r.ok && ev === 'open') { try { localStorage.setItem('gic_app_open_day', dhakaDay()); } catch (e) {} }
    }).catch(function () {});
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (isHidden()) return;
    setTimeout(function () { whenClear(function () { showBanner('install'); }); }, 4000);
  });

  window.addEventListener('appinstalled', function () {
    appPing('install');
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
