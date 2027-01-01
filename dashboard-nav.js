// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — ড্যাশবোর্ডের মেনু, "আজকের কাজ" আর নিজে থেকে হালনাগাদ
// মেনুতে ৮টা ভাগ। প্রতিটা ভাগের ভেতরের পাতা উপরে বোতাম হয়ে থাকে। পুরোনো কার্ডগুলো আগের জায়গাতেই
// (একই ট্যাবে) আছে; এই ফাইল শুধু ঠিক করে কোন পাতায় কোনটা দেখাবে, আর কোন তথ্য কখন আসবে।
// নতুন কোনো কার্ড যোগ হলে আর এখানে নাম না থাকলে সেটা ট্যাবের "rest" পাতায় দেখায়, হারায় না।
// ══════════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bn = (n) => String(n ?? 0).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    today: svg('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2h9"/>'),
    apps: svg('<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M12 11v6M9 14h6"/>'),
    teachers: svg('<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>'),
    people: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.6 3.5-5.4 6.5-5.4s5.500 1.800 6.500 5.400M16 4.800a3.500 3.500 0 010 6.400M18 14.800c1.800.7 3 2.400 3.500 5.200"/>'),
    money: svg('<path d="M4 19.500A2.500 2.500 0 016.500 17H20V3H6.500A2.500 2.500 0 004 5.500z"/><path d="M20 17v4H6.500"/>'),
    reviews: svg('<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>'),
    stats: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    re: svg('<path d="M20 11a8 8 0 10-2.3 6.3"/><path d="M20 4v7h-7"/>'),
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>')
  };
  const call = (o, f) => () => { const m = window[o]; if (m && typeof m[f] === 'function') return m[f](); };
  const fn = (f) => () => (typeof window[f] === 'function' ? window[f]() : undefined);
  // প্রতি পাতা: [id, নাম, এক লাইনের কথা, ট্যাব, { sub: শিক্ষক ট্যাবের ভেতরের পাতা, cards: শুধু এই কার্ডগুলো, load: তথ্য আনা, n: কয়টা কাজ বাকি }]
  const HUBS = [
    { id: 'today', name: 'আজকের কাজ', views: [['today', 'আজকের কাজ', '', 'today', { load: () => overview(true) }]] },
    { id: 'apps', name: 'নতুন আবেদন', views: [['apps', 'শিক্ষক আবেদন', 'কাগজ দেখে অনুমোদন দিন। সবার উপরে সবচেয়ে নতুন আবেদন।', 'teachers', { sub: 'applications', load: fn('loadTeacherApplications'), n: ['apps_pending'] }]] },
    { id: 'teachers', name: 'শিক্ষক', views: [
      ['teachers', 'সব শিক্ষক', 'নাম লিখে খুঁজুন। বদলাতে "এডিট" চাপুন।', 'teachers', { sub: 'list', rest: 1, load: () => Promise.all([fn('loadTeachersAdmin')(), call('TVA', 'load')()]) }],
      ['verify', 'যাচাই ও সনদ', 'আইডি দেখে ভেরিফাইড টিক দিন। টিক দিলেই শিক্ষার্থীরা প্রোফাইল দেখে।', 'teachers', { sub: 'list', cards: ['tva-card', 'tr-cert'], load: () => { call('TVA', 'load')(); call('TR', 'mountCerts')(); }, n: ['verify_wait'] }],
      ['requests', 'অনুমোদনের অপেক্ষায়', 'শিক্ষকের পাঠানো বদল, নতুন সনদ আর অনুরোধ।', 'teacherlogins', { cards: ['tl-edits', 'tcr-card', 'tr-req'], rest: 1, load: () => { call('TL', 'loadEdits')(); call('TCR', 'load')(); call('TR', 'loadReq')(); }, n: ['teacher_edits', 'teacher_certs', 'teacher_reqs'] }],
      ['pins', 'লগইন পিন', 'শিক্ষকের লগইন পিন তৈরি করুন, WhatsApp-এ পাঠান।', 'teacherlogins', { cards: ['tl-logins'], load: call('TL', 'loadLogins') }],
      ['fees', 'মাসিক ফি', 'ফি মিলিয়ে নিন আর শিক্ষকের জানানো নতুন শিক্ষার্থীর সংখ্যা দেখুন।', 'teacherlogins', { cards: ['tr-fee', 'tr-mon'], load: call('TR', 'loadFees'), n: ['fees', 'monthly'] }],
      ['message', 'মেসেজ পাঠান', 'একসাথে কয়েকজন শিক্ষককে WhatsApp মেসেজ।', 'teachers', { sub: 'list', cards: ['tr-bulk'], load: call('TR', 'mountBulk') }]
    ] },
    { id: 'people', name: 'অভিভাবক ও শিক্ষার্থী', views: [
      ['leads', 'অভিভাবকের লিড', 'কোন অভিভাবক কোন শিক্ষককে চেয়েছেন। কথা হলে অবস্থা বদলে দিন।', 'teachers', { sub: 'bookings', load: fn('loadTeacherBookings'), n: ['bookings'] }],
      ['students', 'শিক্ষার্থীর তালিকা', 'Google দিয়ে লগইন করা শিক্ষার্থী।', 'courseorders', { cards: ['st-list'], load: call('CO', 'loadStudents') }],
      ['studentfree', 'ফ্রি কোর্সের আবেদন', 'GIC শিক্ষকের কাছে পড়া শিক্ষার্থীর ফ্রি কোর্সের আবেদন।', 'courseorders', { cards: ['sr-list'], load: call('CO', 'loadStudentReq'), n: ['student_reqs'] }]
    ] },
    { id: 'money', name: 'কোর্স ও টাকা', views: [
      ['orders', 'অর্ডার', 'বিকাশ বা নগদে টাকা মিলিয়ে অনুমোদন দিন।', 'courseorders', { cards: ['co-orders', 'ss-card'], rest: 1, load: () => { call('CO', 'loadOrders')(); call('PS', 'loadSales')(); }, n: ['orders'] }],
      ['gifts', 'উপহার ও কোড', 'কাউকে ফ্রিতে কোর্স দিতে চাইলে এখান থেকে।', 'courseorders', { cards: ['ga-list', 'co-grant-course'], load: () => { const r = call('CO', 'loadSettings')(); return Promise.resolve(r).then(call('CO', 'loadEmailAccess')); } }],
      ['rewards', 'পয়েন্টের পুরস্কার', 'ইলম পয়েন্ট জমিয়ে যাঁরা উপহার চেয়েছেন।', 'courseorders', { cards: ['gf-list'], load: call('CO', 'loadGifts'), n: ['gifts'] }],
      ['coursestats', 'কোর্সের হিসাব', 'কোন কোর্স কতজন পড়ছেন, কত বিক্রি।', 'courseorders', { cards: ['cs-list'], load: call('CO', 'loadCourseStats') }]
    ] },
    { id: 'reviews', name: 'রিভিউ ও মতামত', views: [
      ['rv-teacher', 'শিক্ষকের রিভিউ', 'অনুমোদন দিলে শিক্ষকের প্রোফাইলে দেখাবে।', 'reviews', { cards: ['tr-trev'], load: call('TR', 'loadTeacherReviews'), n: ['teacher_reviews'] }],
      ['rv-course', 'কোর্সের রিভিউ', 'অনুমোদন দিলে কোর্সের পাতায় দেখাবে।', 'reviews', { cards: ['tr-crev'], load: call('TR', 'loadCourseReviews'), n: ['course_reviews'] }],
      ['rv-gic', 'প্রতিষ্ঠানের রিভিউ', 'সাইটে আসা রিভিউ। দরকার হলে মুছে দিতে পারেন।', 'reviews', { rest: 1, load: fn('loadAdminReviews') }],
      ['feedback', 'শিক্ষকদের মতামত', 'কোর্স নিয়ে শিক্ষকদের পরামর্শ।', 'courseorders', { cards: ['cf-list'], load: call('CO', 'loadFeedback'), n: ['feedback'] }]
    ] },
    { id: 'stats', name: 'হিসাব', views: [
      ['visitors', 'ভিজিটর', 'কতজন এসেছেন, কোথা থেকে এসেছেন।', 'analytics', { cards: ['ta-card'], load: call('TA', 'load') }],
      ['waclicks', 'WhatsApp ক্লিক', 'কোন শিক্ষককে কে WhatsApp করেছেন।', 'teacherclicks', { load: () => (window.TW ? window.TW.load(false) : 0) }],
      ['interest', 'প্রোফাইল দেখা', 'কোন শিক্ষকের প্রোফাইল কতবার দেখা হয়েছে।', 'teachers', { sub: 'list', cards: ['tr-int'], load: call('TR', 'loadInterest') }],
      ['areas', 'শিক্ষার্থীর এলাকা', 'কে কোথা থেকে দেখছেন।', 'studentloc', { load: () => (window.SL ? window.SL.load(false) : 0) }],
      ['app', 'অ্যাপ', 'কতজন ফোনে অ্যাপ হিসেবে রেখেছেন।', 'analytics', { cards: ['ai-card'], load: () => (window.GIC_APP_INSTALLS ? window.GIC_APP_INSTALLS.load() : 0) }],
      ['details', 'আরও বিস্তারিত', 'পুরো ভিজিটর তালিকা, চার্ট আর আজকের ঘটনা।', 'analytics', { rest: 1, load: fn('loadVisitorLog') }]
    ] },
    { id: 'settings', name: 'সেটিং', views: [
      ['payment', 'পেমেন্ট ও অফার', 'বিকাশ আর নগদ নম্বর, অফারের শেষ দিন।', 'courseorders', { cards: ['co-set-msg'], load: call('CO', 'loadSettings') }],
      ['sms', 'SMS যাচাই', 'টাকা আসার SMS মিলিয়ে কোর্স নিজে থেকে খোলা।', 'courseorders', { cards: ['ps-card'], load: call('PS', 'load') }],
      ['upload', 'কোর্স আপলোড', 'কোর্সের লেখার ফাইল এখানে দিন।', 'courseorders', { cards: ['co-content-file'] }],
      ['backup', 'ব্যাকআপ', 'সব তথ্য এক ফাইলে আপনার কম্পিউটারে নামান।', 'teacherlogins', { cards: ['bk-card'], load: () => (window.GBK ? window.GBK.mount() : 0) }],
      ['password', 'পাসওয়ার্ড', 'ড্যাশবোর্ডে ঢোকার পাসওয়ার্ড বদলান।', 'teacherlogins', { cards: ['ap-old'] }]
    ] }
  ];
  const VIEWS = {};
  HUBS.forEach((h) => h.views.forEach((v) => { VIEWS[v[0]] = Object.assign({ id: v[0], name: v[1], sub1: v[2], tab: v[3], hub: h }, v[4]); }));
  // একই জিনিসের পুরোনো দ্বিতীয় কপি: "কোর্সের রিভিউ" এখন এক জায়গায়, তাই এটা আলাদা দেখানো হয় না
  const TWIN = ['cc-list'];
  let cur = null, ov = null, ovAt = 0, seenMax = 0, busy = false, started = false;

  // ── কোন পাতায় কোন কার্ড ──
  const contOf = (v) => (v.tab === 'teachers' && v.sub ? [$('tab-teachers'), $('tc-view-' + v.sub)] : [$('tab-' + v.tab)]).filter(Boolean);
  function blockOf(id, conts) {
    let e = $(id); if (!e) return null;
    while (e.parentElement && !conts.includes(e.parentElement)) e = e.parentElement;
    if (!e.parentElement) return null;
    // কয়েকটা কার্ড একটা খোলসে থাকলে খোলসের ভেতরের কার্ডটা
    const inner = e.classList.contains('card') || e.id === id ? null : $(id).closest('.card');
    return inner && inner !== e && e.contains(inner) ? inner : e;
  }
  function claimed(tab) { const s = new Set(TWIN); Object.values(VIEWS).forEach((v) => { if (v.tab === tab && !v.rest) (v.cards || []).forEach((c) => s.add(c)); }); return s; }
  function arrange() {
    const v = cur && VIEWS[cur]; if (!v) return;
    const conts = contOf(v), all = [];
    conts.forEach((c) => [...c.children].forEach((b) => {
      if (b.matches('.page-hdr,script,style,.tc-modal-overlay,[id^="tc-view-"],#rv-delete-modal,#tc-app-detail-modal')) return;
      const inner = b.classList.contains('card') || b.id ? [] : [...b.children].filter((x) => x.classList.contains('card'));
      if (inner.length) { b.classList.remove('gd-hide'); inner.forEach((x) => all.push(x)); } else all.push(b);
    }));
    let show;
    if (v.rest) { const hide = new Set([...claimed(v.tab)].map((id) => blockOf(id, conts)).filter(Boolean)); show = (b) => !hide.has(b); }
    else if (v.cards) { const keep = new Set(v.cards.map((id) => blockOf(id, conts)).filter(Boolean)); show = (b) => keep.has(b); }
    else show = () => true;
    // শিক্ষক ট্যাবের উপরের দিকে বসানো কার্ডগুলো (যেমন মেসেজ, প্রোফাইল দেখা) শুধু নিজের পাতায়
    const outer = v.tab === 'teachers' && conts.length > 1 && !v.cards && !v.rest ? conts[0] : null;
    const isOuter = (b) => outer && !conts[1].contains(b);
    all.forEach((b) => b.classList.toggle('gd-hide', isOuter(b) ? true : !show(b)));
  }

  // ── মেনু আর উপরের বোতাম ──
  const count = (v) => (v.n || []).reduce((a, k) => a + (ov ? Number(ov[k]) || 0 : 0), 0);
  function buildNav() {
    const side = $('sidebar'); if (!side || $('gd-nav')) return;
    const nav = document.createElement('div'); nav.id = 'gd-nav'; nav.setAttribute('role', 'navigation'); nav.setAttribute('aria-label', 'মেনু');
    nav.innerHTML = HUBS.map((h) => `<button type="button" class="gd-nv" data-hub="${h.id}">${IC[h.id]}<span>${h.name}</span><b data-hubn="${h.id}"></b></button>`).join('');
    side.insertBefore(nav, side.querySelector('.sidebar-bottom'));
    nav.addEventListener('click', (e) => { const b = e.target.closest('[data-hub]'); if (!b) return; const h = HUBS.find((x) => x.id === b.dataset.hub); const first = h.views.find((v) => count(VIEWS[v[0]]) > 0) || h.views[0]; go(first[0]); try { gdMenu(false); } catch (x) {} });
    const head = document.createElement('header'); head.id = 'gd-head';
    const main = $('main-content'); main.insertBefore(head, main.querySelector('.tab-page'));
    head.addEventListener('click', (e) => {
      const g = e.target.closest('[data-go]'); if (g) return go(g.dataset.go);
      if (e.target.closest('[data-re]')) refresh(e.target.closest('[data-re]'));
    });
  }
  function paintNav() {
    const v = cur && VIEWS[cur]; if (!v) return;
    document.querySelectorAll('#gd-nav [data-hub]').forEach((b) => { const on = b.dataset.hub === v.hub.id; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    HUBS.forEach((h) => { const n = h.id === 'today' ? total() : h.views.reduce((a, x) => a + count(VIEWS[x[0]]), 0); const b = document.querySelector(`[data-hubn="${h.id}"]`); if (b) { b.textContent = n ? bn(n) : ''; b.style.display = n ? '' : 'none'; } });
    const t = $('gd-mtitle'); if (t) t.textContent = v.hub.name;
    document.querySelectorAll('#gd-head [data-go]').forEach((b) => { const n = count(VIEWS[b.dataset.go]); const e = b.querySelector('b'); if (e) { e.textContent = n ? bn(n) : ''; e.style.display = n ? '' : 'none'; } });
  }
  function paintHead() {
    const v = VIEWS[cur], h = v.hub, head = $('gd-head'); if (!head) return;
    const extra = { teachers: `<button type="button" class="gd-btn" onclick="openAddTeacherModal()">শিক্ষক যোগ করুন</button>`, apps: `<a class="gd-btn" href="/?apply=teacher" target="_blank" rel="noopener">আবেদন ফর্ম</a>`, details: `<button type="button" class="gd-btn" onclick="exportVisitorCSV()">CSV নামান</button>` }[v.id] || '';
    head.innerHTML = (h.views.length > 1 ? `<div class="gd-chips" role="tablist" aria-label="${h.name}">${h.views.map((x) => `<button type="button" role="tab" aria-selected="${x[0] === v.id}" class="gd-chip${x[0] === v.id ? ' on' : ''}" data-go="${x[0]}">${x[1]}<b></b></button>`).join('')}</div>` : '') +
      `<div class="gd-h"><div><h1>${v.id === 'today' ? 'আজকের কাজ' : v.name}</h1><p id="gd-sub">${v.id === 'today' ? esc(new Date().toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) : v.sub1}</p></div><div class="gd-acts">${extra}<button type="button" class="gd-btn gd-re" data-re aria-label="নতুন করে আনুন" title="নতুন করে আনুন">${IC.re}<span>নতুন করে আনুন</span></button></div></div>`;
    const on = head.querySelector('.gd-chip.on'); if (on && on.scrollIntoView) { const box = on.parentElement; box.scrollLeft = on.offsetLeft - 20; }
  }

  // ── পাতা খোলা ──
  function go(id, opt) {
    const v = VIEWS[id] || VIEWS.today; cur = v.id;
    document.querySelectorAll('.tab-page').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + v.tab));
    if (v.tab === 'teachers') ['list', 'applications', 'bookings', 'reviews'].forEach((s) => { const e = $('tc-view-' + s); if (e) e.style.display = s === (v.sub || 'list') ? 'block' : 'none'; });
    paintHead(); arrange(); paintNav();
    if (v.id === 'today') paintToday();
    if (!opt || !opt.quiet) { try { history.replaceState(null, '', location.pathname + location.search + (v.id === 'today' ? '' : '#' + v.id)); } catch (e) {} window.scrollTo(0, 0); }
    if (v.load && !(opt && opt.noload)) { try { Promise.resolve(v.load()).catch(() => {}).then(arrange); } catch (e) { console.warn(e); } }
    setTimeout(arrange, 60);
  }
  async function refresh(btn) {
    if (btn) { btn.disabled = true; btn.classList.add('spin'); }
    const v = VIEWS[cur];
    try { await Promise.all([overview(true), v.id === 'today' ? 0 : v.load && v.load()]); } catch (e) {}
    arrange(); if (btn) { btn.disabled = false; btn.classList.remove('spin'); }
  }

  // ── এক ডাকে সব সংখ্যা ──
  async function overview(force) {
    if (busy || !pwd() || !client()) return ov;
    if (!force && Date.now() - ovAt < 20000) return ov;
    busy = true;
    try {
      const { data, error } = await client().rpc('admin_overview', { pass_code: pwd() });
      if (error) throw error;
      ov = typeof data === 'string' ? JSON.parse(data) : data; ovAt = Date.now();
      const max = Number(ov.apps_max_id) || 0;
      if (seenMax && max > seenMax) { try { toast('নতুন শিক্ষক আবেদন এসেছে', 'ok'); } catch (e) {} if (cur === 'apps') VIEWS.apps.load(); }
      seenMax = Math.max(seenMax, max);
      const e = $('gd-err'); if (e) e.style.display = 'none';
    } catch (e) {
      const box = $('gd-err'); if (box) { box.style.display = 'block'; box.querySelector('span').textContent = ov ? 'নতুন তথ্য আনা যাচ্ছে না, আগেরটা দেখাচ্ছি। ইন্টারনেট দেখে আবার চেষ্টা করুন।' : 'তথ্য আনা যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।'; }
    } finally { busy = false; }
    paintNav(); if (cur === 'today') paintToday();
    return ov;
  }
  let soonT = 0;
  const soon = () => { clearTimeout(soonT); soonT = setTimeout(() => overview(true), 700); };

  // ── আজকের কাজ ──
  const TODO = [
    ['verify', ['verify_wait'], 'আইডি জমা, যাচাই বাকি', 'কাগজ দেখে ভেরিফাইড টিক দিন'],
    ['orders', ['orders'], 'কোর্স অর্ডার', 'টাকা মিলিয়ে অনুমোদন দিন'],
    ['leads', ['bookings'], 'অভিভাবকের নতুন লিড', 'যোগাযোগ করে অবস্থা বদলান'],
    ['requests', ['teacher_edits', 'teacher_certs', 'teacher_reqs'], 'শিক্ষকের পাঠানো বদল', 'প্রোফাইল, সনদ বা অনুরোধ দেখে দিন'],
    ['studentfree', ['student_reqs'], 'ফ্রি কোর্সের আবেদন', 'শিক্ষক নিশ্চিত করলে অনুমোদন দিন'],
    ['fees', ['fees', 'monthly'], 'শিক্ষকের মাসিক ফি', 'TrxID মিলিয়ে নিন'],
    ['rewards', ['gifts'], 'পয়েন্টের পুরস্কার', 'উপহারের আবেদন দেখুন'],
    ['rv-teacher', ['teacher_reviews'], 'শিক্ষকের রিভিউ', 'পড়ে অনুমোদন দিন'],
    ['rv-course', ['course_reviews'], 'কোর্সের রিভিউ', 'পড়ে অনুমোদন দিন'],
    ['feedback', ['feedback'], 'শিক্ষকদের মতামত', 'কোর্স নিয়ে পরামর্শ']
  ];
  const sum = (k) => k.reduce((a, x) => a + (ov ? Number(ov[x]) || 0 : 0), 0);
  const total = () => (ov ? (Number(ov.apps_pending) || 0) + TODO.reduce((a, t) => a + sum(t[1]), 0) : 0);
  function ago(t) {
    const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000));
    if (m < 2) return 'এইমাত্র'; if (m < 60) return bn(m) + ' মিনিট আগে';
    if (m < 1440) return bn(Math.round(m / 60)) + ' ঘণ্টা আগে';
    const d = Math.round(m / 1440); return d < 30 ? bn(d) + ' দিন আগে' : new Date(t).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function paintToday() {
    const box = $('gd-todo'); if (!box) return;
    const live = (($('sb-live') || {}).textContent || '0').trim() || '0';
    ['gd-live', 'gd-mlive'].forEach((i) => { if ($(i)) $(i).textContent = bn(live); });
    if (!ov) { if (!box.dataset.w) { box.dataset.w = 1; box.innerHTML = '<div class="gd-sk"></div><div class="gd-sk"></div><div class="gd-sk"></div>'; } return; }
    if ($('gd-today')) $('gd-today').textContent = bn(ov.visitors_today);
    if ($('gd-teach')) $('gd-teach').textContent = bn(ov.teachers);
    const apps = ov.apps_new || [], p = Number(ov.apps_pending) || 0;
    $('gd-apps').innerHTML = `<div class="gd-sec"><h2>নতুন শিক্ষক আবেদন${p ? ` <b>${bn(p)}</b>` : ''}</h2><button type="button" class="gd-link" data-go="apps">সব আবেদন (${bn(ov.apps_total)})</button></div>` +
      (p ? apps.slice(0, 5).map((a) => `<button type="button" class="gd-app" data-app="${Number(a.id)}"><i>${esc(String(a.name || '?').trim().slice(0, 1))}</i><span><strong>${esc(a.name)}</strong><small>${esc(a.designation || 'শিক্ষক')}${a.phone ? ' · ' + esc(a.phone) : ''}</small></span><em>${ago(a.created_at)}</em></button>`).join('') + (p > 5 ? `<button type="button" class="gd-link" data-go="apps" style="margin-top:8px">আরও ${bn(p - 5)}টি দেখুন</button>` : '')
        : '<p class="gd-none">এখন কোনো নতুন আবেদন নেই। এলে এখানেই সবার আগে দেখাবে, পাতা নতুন করে খুলতে হবে না।</p>');
    const items = TODO.map((t) => [t, sum(t[1])]).filter((x) => x[1] > 0);
    box.innerHTML = items.map(([t, n]) => `<button type="button" class="gd-t on" data-go="${t[0]}"><div class="n">${bn(n)}</div><span>${t[2]}<small>${t[3]}</small></span></button>`).join('');
    $('gd-todo-h').style.display = items.length ? '' : 'none';
    $('gd-clear').style.display = total() ? 'none' : 'block';
    const at = $('gd-at'); if (at) at.textContent = 'সর্বশেষ আনা হয়েছে ' + new Date(ovAt).toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
  }

  // ── নাম বা নম্বর দিয়ে খোঁজা ──
  const en = (s) => String(s || '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).toLowerCase().trim();
  let findReady = null;
  function find() {
    const q = en($('gd-find').value), out = $('gd-found'); if (!out) return;
    if (q.length < 2) { out.innerHTML = ''; return; }
    if (!findReady) { out.innerHTML = '<p class="gd-none">খুঁজছি...</p>'; findReady = Promise.resolve(window.preloadTeacherDirectory && preloadTeacherDirectory()); findReady.then(find, () => { findReady = null; }); return; }
    const ok = (x) => en([x.name, x.phone, x.whatsapp, x.whatsapp_number, x.email, x.slug, x.designation].join(' ')).includes(q);
    const T = (typeof allAdminTeachers !== 'undefined' ? allAdminTeachers : []).filter(ok).slice(0, 6), linked = new Set(T.map((t) => String(t.id)));
    const A = (typeof allAdminApplications !== 'undefined' ? allAdminApplications : []).filter((a) => ok(a) && !linked.has(String(a.approved_teacher_id))).slice(0, 6);
    out.innerHTML = T.map((t) => `<button type="button" class="gd-app" data-teacher="${esc(t.id)}"><i>${esc(String(t.name || '?').slice(0, 1))}</i><span><strong>${esc(t.name)}</strong><small>শিক্ষক · ${esc(t.designation || '')}</small></span><em>এডিট</em></button>`).join('') +
      A.map((a) => `<button type="button" class="gd-app" data-app="${Number(a.id)}"><i>${esc(String(a.name || '?').slice(0, 1))}</i><span><strong>${esc(a.name)}</strong><small>আবেদন · ${esc(a.phone || '')}</small></span><em>${a.status === 'pending' ? 'নতুন' : a.status === 'approved' ? 'অনুমোদিত' : 'বাতিল'}</em></button>`).join('') || '<p class="gd-none">এই নামে বা নম্বরে কাউকে পাইনি।</p>';
  }

  async function openApp(id) { go('apps'); try { await openAppDetailModal(id); } catch (e) {} }

  function start() {
    if (started) return; started = true;
    buildNav();
    const today = $('tab-today');
    today.addEventListener('click', (e) => {
      const g = e.target.closest('[data-go]'), a = e.target.closest('[data-app]'), t = e.target.closest('[data-teacher]');
      if (a) return openApp(a.dataset.app); if (t) { go('teachers', { noload: (typeof allAdminTeachers !== 'undefined' && allAdminTeachers.length > 0) }); return openEditTeacherModal(t.dataset.teacher); } if (g) return go(g.dataset.go);
      if (e.target.closest('[data-retry]')) return overview(true);
    });
    $('gd-find').addEventListener('input', () => { clearTimeout(find.t); find.t = setTimeout(find, 180); });
    // পরে যোগ হওয়া কার্ডও ঠিক পাতায় বসে
    const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(arrange, 30); });
    ['tab-teachers', 'tc-view-list', 'tab-teacherlogins', 'tab-reviews', 'tab-courseorders', 'tab-analytics'].forEach((i) => { const e = $(i); if (e) mo.observe(e, { childList: true }); });
    const sb = $('sb-live'); if (sb) new MutationObserver(() => { if (cur === 'today') paintToday(); else if ($('gd-mlive')) $('gd-mlive').textContent = bn(sb.textContent.trim() || '0'); }).observe(sb, { childList: true, characterData: true, subtree: true });
    go(location.hash.slice(1) || 'today');
    if (cur !== 'today') overview(true);
    // নিজে থেকে হালনাগাদ: পাতা চোখের সামনে থাকলে ৪৫ সেকেন্ড পরপর, আর ফিরে এলেই
    setInterval(() => { if (!document.hidden) overview(false); }, 45000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) overview(false); });
    window.addEventListener('online', () => overview(true));
    window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS[h] && h !== cur) go(h); });
  }

  // পুরোনো নামের ডাকগুলোও চলে
  const TABMAP = { today: 'today', analytics: 'visitors', teachers: 'teachers', courseorders: 'orders', teacherlogins: 'requests', reviews: 'rv-teacher', studentloc: 'areas', teacherclicks: 'waclicks' };
  window.GD = { go, start, soon, overview, refresh, arrange, ago, current: () => cur, views: VIEWS, hubs: HUBS, byTab: (id) => go(TABMAP[id] || 'today') };
  if (window.__gdStart) start();
})();
