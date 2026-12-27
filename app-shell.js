/* Global Islamic Care — ফোনে অ্যাপের মতো চেহারা
 * শুধু তখনই চালু হয়, যখন সাইটটি ফোনে "অ্যাপ" হিসেবে খোলা (হোম স্ক্রিনের আইকন থেকে)।
 * সাধারণ ব্রাউজারে কিছুই বদলায় না। পরীক্ষার জন্য: ?app=1 যোগ করে খুলুন।
 * ১) লোগোসহ ছোট শুরুর পাতা  ২) নিচে স্থায়ী মেনু (হোম, কোর্স, শিক্ষক, আমার শেখা, প্রোফাইল)
 * ৩) ভাসমান বাটন আর বড় ফুটার লুকানো, যাতে পরিষ্কার অ্যাপের মতো লাগে
 */
(function () {
  'use strict';
  var force = /[?&]app=1\b/.test(location.search);
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  if (!standalone && !force) return;
  var root = document.documentElement;
  root.classList.add('gic-app');

  var ICON = {
    home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h5v-6h3v6h5V10',
    courses: 'M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z',
    teachers: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-3.6 3.8-6 7.5-6s6.7 2.4 7.5 6',
    learn: 'M12 3 2.5 8 12 13l9.5-5zM6 10.2V15c0 1.7 2.7 3.5 6 3.5s6-1.8 6-3.5v-4.8',
    profile: 'M12 13a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3.5 21a8.5 8.5 0 0 1 17 0'
  };
  var TABS = [
    { k: 'home', t: 'হোম' }, { k: 'courses', t: 'কোর্স' }, { k: 'teachers', t: 'শিক্ষক' },
    { k: 'learn', t: 'আমার শেখা' }, { k: 'profile', t: 'প্রোফাইল' }
  ];

  var css =
    'html.gic-app{--gic-tab-h:70px}' +
    'html.gic-app body{padding-bottom:calc(var(--gic-tab-h) + env(safe-area-inset-bottom))!important;-webkit-tap-highlight-color:transparent;overscroll-behavior-y:none}' +
    'html.gic-app .wa-float,html.gic-app .mc-floating-cta,html.gic-app #backToTop,html.gic-app #gic-pwa-banner,html.gic-app footer{display:none!important}' +
    'html.gic-app #gic-reward-pill{bottom:calc(var(--gic-tab-h) + 14px + env(safe-area-inset-bottom))!important}' +
    'html.gic-app #mainNav{box-shadow:0 1px 0 rgba(15,39,68,.08)}' +
    '#gic-tabbar{position:fixed;left:0;right:0;top:auto!important;bottom:0;z-index:9995;display:grid;grid-template-columns:repeat(5,1fr);' +
    'height:calc(var(--gic-tab-h) + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom);' +
    'background:rgba(255,255,255,.97);border-top:1px solid #e3e9f1;box-shadow:0 -6px 20px rgba(10,22,40,.06);' +
    "font-family:'Noto Serif Bengali','Hind Siliguri',-apple-system,sans-serif;backdrop-filter:saturate(1.4) blur(10px)}" +
    '#gic-tabbar button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:0;background:none;' +
    'color:#64748b;font:inherit;font-size:11.5px;font-weight:700;cursor:pointer;padding:6px 2px;position:relative}' +
    '#gic-tabbar svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}' +
    '#gic-tabbar button.on{color:#0a2a5e}' +
    '#gic-tabbar button.on::before{content:"";position:absolute;top:0;left:28%;right:28%;height:3px;border-radius:0 0 4px 4px;background:#c8972a}' +
    '#gic-tabbar button:active{transform:scale(.94)}' +
    '#gic-splash{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;' +
    'background:radial-gradient(circle at 50% 40%,#13305a,#0a1628 70%);color:#fff;transition:opacity .28s ease}' +
    '#gic-splash img{width:96px;height:96px;border-radius:24px;box-shadow:0 12px 40px rgba(0,0,0,.35);animation:gicPop .35s ease-out}' +
    "#gic-splash b{font-size:20px;letter-spacing:.3px;font-family:'Noto Serif Bengali',sans-serif}" +
    '#gic-splash span{font-size:13px;color:#e4b94a}' +
    '@keyframes gicPop{from{transform:scale(.7);opacity:0}to{transform:none;opacity:1}}' +
    '#gic-app-sheet{position:fixed;inset:0;z-index:99996;background:rgba(2,6,23,.45);display:flex;align-items:flex-end}' +
    '#gic-app-sheet .box{width:100%;background:#fff;border-radius:20px 20px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));' +
    "font-family:'Noto Serif Bengali','Hind Siliguri',sans-serif;animation:gicUp .25s ease-out}" +
    '@keyframes gicUp{from{transform:translateY(100%)}to{transform:none}}' +
    '#gic-app-sheet h4{margin:0 0 12px;font-size:17px;color:#0f2744}' +
    '#gic-app-sheet button{display:block;width:100%;text-align:left;border:1px solid #e3e9f1;background:#f8fafc;border-radius:14px;padding:14px;margin:0 0 10px;font:inherit;font-weight:700;color:#0f2744;cursor:pointer}' +
    '#gic-app-sheet button small{display:block;font-weight:400;color:#64748b;font-size:12.5px;margin-top:2px}' +
    // চাপ দিলে সাথে সাথে সাড়া: একটু ছোট হয়ে আবার আগের মাপে ফেরে
    'html.gic-app{touch-action:manipulation}' +
    'html.gic-app button:not(:disabled):active,html.gic-app a[class]:active,html.gic-app [role=button]:active{transform:scale(.97);filter:brightness(.94)}' +
    // নিচের মেনু: বেছে নেওয়া ট্যাবের আইকনের পেছনে হালকা সোনালি পিল, লেখা একটু বড়
    '#gic-tabbar button{font-size:13px}' +
    '#gic-tabbar button svg{width:26px!important;height:26px!important;box-sizing:content-box;padding:3px 14px;border-radius:99px;transition:background .2s ease}' +
    '#gic-tabbar button.on svg{background:rgba(200,151,42,.18)}' +
    // পাতা বদল: একটু দ্রুত আর মসৃণ
    'html.gic-app .page.active{animation-duration:.24s!important}' +
    // লোড হওয়ার সময় ফাঁকা সাদা জায়গার বদলে ধূসর কার্ড
    '.gic-skel-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;text-align:left}' +
    '.gic-skel{border-radius:18px;background:#fff;border:1px solid #e8edf3;overflow:hidden}' +
    '.gic-skel i{display:block;background:linear-gradient(90deg,#edf1f6 25%,#f7f9fb 50%,#edf1f6 75%);background-size:200% 100%;animation:gicShim 1.2s linear infinite;border-radius:8px}' +
    '.gic-skel .ph{height:120px;border-radius:0}' +
    '.gic-skel .l1{height:14px;margin:12px 12px 8px;width:75%}' +
    '.gic-skel .l2{height:11px;margin:0 12px 8px;width:55%}' +
    '.gic-skel .l3{height:28px;margin:6px 12px 12px;border-radius:99px}' +
    '@keyframes gicShim{from{background-position:200% 0}to{background-position:-200% 0}}' +
    // অ্যাপে লেখা আর বাটন একটু বড়, যাতে ফোনে আরামে পড়া যায়
    'html.gic-app body{font-size:17px}' +
    'html.gic-app #cv-chapter-content{font-size:18px;line-height:1.9}' +
    'html.gic-app .gc3-t{font-size:17px!important;line-height:1.45}' +
    'html.gic-app .gc3-m{font-size:14px!important}' +
    'html.gic-app .gc3-l{font-size:15.5px!important}' +
    'html.gic-app .gc3-tag{font-size:13px!important}' +
    'html.gic-app .gc3-pr{font-size:17.5px!important}' +
    'html.gic-app .gc3-h h3{font-size:21px!important}' +
    'html.gic-app .gc3-h span{font-size:14px!important}' +
    'html.gic-app .gc3-step b{font-size:16.5px!important}' +
    'html.gic-app .gc3-step small{font-size:13px!important}' +
    'html.gic-app .gc3-step span{font-size:13.5px!important}' +
    'html.gic-app .gc3-all{font-size:15px!important;padding:8px 4px}' +
    'html.gic-app .pub-teacher-name{font-size:15.5px!important}' +
    'html.gic-app input,html.gic-app select,html.gic-app textarea{font-size:16px!important}' +
    'html.gic-app .btn,html.gic-app .social-btn{min-height:46px;font-size:15px!important}' +
    'html.gic-app #gic-app-sheet button{font-size:16px}' +
    // যাঁরা ফোনে অ্যানিমেশন কমিয়ে রেখেছেন, তাঁদের জন্য নড়াচড়া বন্ধ
    '@media (prefers-reduced-motion: reduce){html.gic-app *,html.gic-app *::before,html.gic-app *::after{animation:none!important;transition:none!important}' +
    'html.gic-app button:active,html.gic-app a[class]:active,html.gic-app [role=button]:active{transform:none!important}}';

  function addCss() { var s = document.createElement('style'); s.id = 'gic-app-css'; s.textContent = css; document.head.appendChild(s); }

  function splash() {
    try { if (sessionStorage.getItem('gic_app_splash')) return; sessionStorage.setItem('gic_app_splash', '1'); } catch (e) {}
    var d = document.createElement('div'); d.id = 'gic-splash'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<img src="/icons/icon-192.png" alt=""><b>Global Islamic Care</b><span>শেখা শুরু হোক বিসমিল্লাহ বলে</span>';
    document.body.appendChild(d);
    setTimeout(function () { d.style.opacity = '0'; setTimeout(function () { d.remove(); }, 300); }, 480);
  }

  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[k] + '"/></svg>'; }

  function activePage() {
    var a = document.querySelector('.page.active');
    return a ? a.id.replace(/^page-/, '') : 'home';
  }
  function mark() {
    var bar = document.getElementById('gic-tabbar'); if (!bar) return;
    var p = activePage();
    var k = p === 'home' ? 'home' : p === 'teachers' ? 'teachers' : p === 'course-viewer' ? 'learn' : p === 'free-courses' ? 'courses' : '';
    [].forEach.call(bar.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-k') === k); });
  }
  function go(id) { if (typeof window.showPage === 'function') { try { window.showPage(id); } catch (e) {} } setTimeout(mark, 60); }

  function closeSheet() { var s = document.getElementById('gic-app-sheet'); if (s) s.remove(); }
  function sheet(title, items) {
    closeSheet();
    var s = document.createElement('div'); s.id = 'gic-app-sheet';
    s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', title);
    var box = document.createElement('div'); box.className = 'box';
    var h = document.createElement('h4'); h.textContent = title; box.appendChild(h);
    items.forEach(function (it) {
      var b = document.createElement('button'); b.type = 'button';
      b.textContent = it.t; if (it.s) { var sm = document.createElement('small'); sm.textContent = it.s; b.appendChild(sm); }
      b.onclick = function () { closeSheet(); it.fn(); };
      box.appendChild(b);
    });
    s.appendChild(box);
    s.addEventListener('click', function (e) { if (e.target === s) closeSheet(); });
    document.body.appendChild(s);
  }
  function studentIn() { try { var x = JSON.parse(localStorage.getItem('gic_student_session') || 'null'); return !!(x && (x.email || x.student_id)); } catch (e) { return false; } }

  var ACT = {
    home: function () { go('home'); },
    courses: function () { if (typeof window.__gcStage !== 'undefined') window.__gcStage = null; go('free-courses'); },
    teachers: function () { go('teachers'); },
    learn: function () {
      var last = 0; try { last = parseInt(localStorage.getItem('gic_last_read') || '0', 10); } catch (e) {}
      go('free-courses');
      if (last && typeof window.openCourseViewer === 'function') { setTimeout(function () { window.openCourseViewer(last); mark(); }, 120); }
    },
    profile: function () {
      if (studentIn() && typeof window.gicOpenStudentProfile === 'function') { window.gicOpenStudentProfile(); return; }
      sheet('আপনার অ্যাকাউন্ট', [
        { t: 'শিক্ষার্থী হিসেবে ঢুকুন', s: 'কোর্স, পয়েন্ট আর সনদ এক জায়গায়', fn: function () { if (typeof window.openStudentAuth === 'function') window.openStudentAuth(); } },
        { t: 'শিক্ষক হিসেবে ঢুকুন', s: 'নিজের প্রোফাইল আর শিক্ষার্থীদের আবেদন', fn: function () { location.href = '/teacher-login'; } }
      ]);
    }
  };

  function tabbar() {
    if (document.getElementById('gic-tabbar')) return;
    var nav = document.createElement('div'); nav.id = 'gic-tabbar'; nav.setAttribute('role', 'navigation'); nav.setAttribute('aria-label', 'প্রধান মেনু');
    TABS.forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-k', t.k);
      b.innerHTML = svg(t.k) + '<span>' + t.t + '</span>';
      b.onclick = ACT[t.k];
      nav.appendChild(b);
    });
    document.body.appendChild(nav);
    mark();
    // পাতা বদলালে সঠিক বোতাম জ্বলে থাকে
    var obs = new MutationObserver(function () { mark(); });
    [].forEach.call(document.querySelectorAll('.page'), function (p) { obs.observe(p, { attributes: true, attributeFilter: ['class'] }); });
  }

  function skeleton() {
    var card = '<div class="gic-skel"><i class="ph"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i></div>';
    [].forEach.call(document.querySelectorAll('#public-teachers-loading, #public-teachers-loading-page'), function (el) {
      el.setAttribute('aria-label', 'শিক্ষকদের তথ্য লোড হচ্ছে');
      el.innerHTML = '<div class="gic-skel-grid">' + card + card + card + card + '</div>';
      el.style.padding = '4px 0 16px';
    });
  }
  function preconnect() {
    var l = document.createElement('link'); l.rel = 'preconnect'; l.href = 'https://abpweawndpnaftkcsdcp.supabase.co'; l.crossOrigin = '';
    document.head.appendChild(l);
  }


  // নতুন আপডেট: অ্যাপ পেছনে থেকে ফিরে এলে সাইট বদলেছে কিনা দেখে।
  // বদলালে কোর্স পড়া বা লেখা চলাকালীন নয়, অন্য সময় নিজে নতুন সংস্করণ খোলে; পড়ার মাঝে থাকলে ছোট একটা বোতাম দেখায়।
  var FILES = ['/', '/app-text.js', '/free-courses.js', '/gic-lesson.css'];
  var base = null, lastCheck = 0;
  function tags() {
    return Promise.all(FILES.map(function (u) {
      return fetch(u, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' })
        .then(function (r) { return r.ok ? (r.headers.get('etag') || '') : ''; })
        .catch(function () { return ''; });
    })).then(function (a) { return a.some(function (x) { return !x; }) ? null : a.join('|'); });
  }
  function busy() {
    var v = document.getElementById('page-course-viewer');
    var a = document.activeElement;
    return (v && v.classList.contains('active')) || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) ||
      !!document.querySelector('.gics-back,#gic-completion-modal,#gic-app-sheet');
  }
  function updateBar() {
    if (document.getElementById('gic-update-bar')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'gic-update-bar';
    b.textContent = 'নতুন আপডেট এসেছে · চাপ দিয়ে খুলুন';
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--gic-tab-h,70px) + 14px + env(safe-area-inset-bottom));z-index:99997;border:0;border-radius:30px;background:#0f2744;color:#fff;font:inherit;font-size:15px;font-weight:700;padding:12px 20px;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;white-space:nowrap';
    b.onclick = function () { location.reload(); };
    document.body.appendChild(b);
  }
  function check() {
    if (!window.fetch || Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    tags().then(function (t) {
      if (!t) return;
      if (base === null) { base = t; return; }
      if (t === base) return;
      var recent = 0; try { recent = +sessionStorage.getItem('gic_upd_at') || 0; } catch (e) {}
      if (busy() || Date.now() - recent < 30 * 60000) { base = t; updateBar(); return; }
      try { sessionStorage.setItem('gic_upd_at', String(Date.now())); } catch (e) {}
      location.reload();
    });
  }
  function watchUpdates() {
    setTimeout(function () { lastCheck = 0; check(); }, 3000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
    window.addEventListener('focus', check);
  }

  function boot() { addCss(); preconnect(); splash(); skeleton(); tabbar(); watchUpdates(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
