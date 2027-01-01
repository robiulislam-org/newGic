// ══════════════════════════════════════════════════════════════════════
// GIC কোর্স অ্যাক্সেস — ফ্রি/পেইড, লঞ্চ অফার, অর্ডার, অ্যাক্সেস কোড
// courses-public.js-এর পরে আর free-courses.js-এর আগে লোড হয়।
// পেইড কোর্সের প্রথম পার্ট ফ্রি প্রিভিউ; বাকি পার্টের লেখা ডাটাবেস থেকে আসে,
// শুধু সঠিক অ্যাক্সেস কোড থাকলে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const SUPA_URL = 'https://abpweawndpnaftkcsdcp.supabase.co';
  const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFicHdlYXduZHBuYWZ0a2NzZGNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1Njc1ODMsImV4cCI6MjA5NTE0MzU4M30.B3rV8pp0HL9xYBhGDcJGJD3b1unjtNk1ChB_4_OgW9Y';
  const CODES_KEY = 'gic_course_codes';
  const WA = '8801733017521';
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const catalog = (typeof GIC_CATALOG !== 'undefined') ? GIC_CATALOG : { offerEnds: null, courses: {} };
  let info = { offer_ends: catalog.offerEnds, bkash: '', nagad: '', pay_note: '' };

  async function rpc(fn, args) {
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
      body: JSON.stringify(args || {})
    });
    if (!r.ok) throw new Error('rpc ' + fn + ' ' + r.status);
    return r.json();
  }

  // ── Google লগইন করা শিক্ষার্থীর অ্যাকাউন্টের কোড (উপহার / GIC শিক্ষার্থী) ──
  const EMAIL_CODES_KEY = 'gic_email_codes';
  function authToken() {
    try {
      const raw = localStorage.getItem('sb-abpweawndpnaftkcsdcp-auth-token');
      if (!raw) return null;
      const j = JSON.parse(raw); const t = j && (j.access_token || (j.currentSession && j.currentSession.access_token));
      const exp = j && (j.expires_at || (j.currentSession && j.currentSession.expires_at));
      if (!t) return null;
      if (exp && exp * 1000 < Date.now() - 5000) return null;
      return t;
    } catch (e) { return null; }
  }
  async function rpcAuth(fn, args) {
    const t = authToken(); if (!t) throw new Error('no-login');
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPA_KEY, Authorization: `Bearer ${t}` },
      body: JSON.stringify(args || {})
    });
    if (!r.ok) throw new Error('rpc ' + fn + ' ' + r.status);
    return r.json();
  }
  let myReq = null, syncing = false;
  window.gicMyRequest = () => myReq;
  window.gicHasAccess = (course) => hasAccess(course);
  window.gicIsPaid = (course) => isPaid(course);
  window.gicSyncMyCodes = async function () {
    if (syncing || !authToken()) return false;
    syncing = true;
    try {
      const r = await rpcAuth('gic_my_codes');
      if (!r || !r.success) return false;
      myReq = r.request || null;
      const codes = loadCodes();
      let prev = []; try { prev = JSON.parse(localStorage.getItem(EMAIL_CODES_KEY) || '[]'); } catch (e) {}
      const now = (r.codes || []).map(x => x.code);
      // বাতিল/মেয়াদ শেষ হওয়া উপহারের কোড সরাও
      Object.keys(codes).forEach(k => { if (prev.includes(codes[k]) && !now.includes(codes[k])) delete codes[k]; });
      let changed = false;
      (r.codes || []).forEach(x => { if (codes[x.course_id] !== x.code) { codes[x.course_id] = x.code; changed = true; } });
      localStorage.setItem(CODES_KEY, JSON.stringify(codes));
      localStorage.setItem(EMAIL_CODES_KEY, JSON.stringify(now));
      if (changed) {
        if (typeof renderMiniCourses === 'function') { try { renderMiniCourses(); } catch (e) {} }
        if (window.gicPaintBundle) window.gicPaintBundle();
      }
      return true;
    } catch (e) { return false; } finally { syncing = false; }
  };

  function loadCodes() { try { return JSON.parse(localStorage.getItem(CODES_KEY) || '{}'); } catch (e) { return {}; } }
  function saveCode(courseId, code) { try { const c = loadCodes(); c[courseId] = code; localStorage.setItem(CODES_KEY, JSON.stringify(c)); } catch (e) {} }
  // ── অনুমোদিত শিক্ষক: লগইন টোকেন দিয়েই সব প্রিমিয়াম কোর্স খোলা (সার্ভার যাচাই করে) ──
  const T_TOKEN_KEY = 'gic_teacher_token', T_OPEN_KEY = 'gic_teacher_courses';
  function teacherToken() { try { const t = localStorage.getItem(T_TOKEN_KEY); return /^[0-9a-f]{64}$/.test(t || '') ? t : null; } catch (e) { return null; } }
  function teacherOpen() { try { return !!teacherToken() && localStorage.getItem(T_OPEN_KEY) === '1'; } catch (e) { return false; } }
  function setTeacherOpen(v) { try { v ? localStorage.setItem(T_OPEN_KEY, '1') : localStorage.removeItem(T_OPEN_KEY); } catch (e) {} }
  window.gicTeacherLoggedIn = () => !!teacherToken();
  window.gicTeacherToken = () => teacherToken();
  window.gicTeacherCoursesOpen = () => teacherOpen();
  window.gicSyncTeacherAccess = async function () {
    const t = teacherToken();
    if (!t) { setTeacherOpen(false); return false; }
    try {
      const r = await rpc('gic_teacher_course_access', { p_token: t });
      const was = teacherOpen();
      setTeacherOpen(!!(r && r.open));
      if (r && r.expired) { try { localStorage.removeItem(T_TOKEN_KEY); localStorage.removeItem('gic_teacher_name'); } catch (e) {} }
      if (was !== teacherOpen()) {
        if (typeof renderMiniCourses === 'function') { try { renderMiniCourses(); } catch (e) {} }
        if (window.gicPaintBundle) window.gicPaintBundle();
      }
      paintTeacherNote();
      return teacherOpen();
    } catch (e) { return teacherOpen() || null; }
  };
  function paintTeacherNote() {
    const old = document.getElementById('gic-teacher-open-note');
    if (!teacherOpen()) { if (old) old.remove(); return; }
    if (old) return;
    const grid = document.getElementById('free-courses-grid');
    if (!grid || !grid.parentNode) return;
    const d = document.createElement('div');
    d.id = 'gic-teacher-open-note';
    d.style.cssText = 'margin:0 0 18px;padding:14px 18px;border-radius:14px;background:#eef5fc;border:1px solid #c9ddf1;color:#0f3d66;font-size:15px;line-height:1.7;';
    d.innerHTML = '<b style="color:#1a5f9e;">শিক্ষক হিসেবে আপনার জন্য সব কোর্স খোলা।</b> প্রিমিয়াম কোর্সসহ যেকোনো কোর্স প্রতিদিন পড়তে পারবেন।';
    grid.parentNode.insertBefore(d, grid);
  }
  document.addEventListener('DOMContentLoaded', () => { if (teacherToken()) window.gicSyncTeacherAccess(); });

  function codeFor(courseId) { const c = loadCodes(); return c[courseId] || c[0] || (teacherOpen() ? teacherToken() : null); }

  // ── দাম ─────────────────────────────────────────────────────────────
  const bundle = catalog.bundle || { id: 0, title: 'সব প্রিমিয়াম কোর্স (বান্ডেল)', price: 5000, offer: 500 };
  function meta(course) {
    if (course && course.id === 0) return { access: 'paid', price: bundle.price, offer: bundle.offer };
    return catalog.courses[course.id] || { access: 'free' };
  }
  const premiumCount = () => Object.values(catalog.courses).filter(m => m.access === 'paid').length;
  function isPaid(course) { return meta(course).access === 'paid'; }
  function offerActive() { return info.offer_ends && Date.now() <= new Date(info.offer_ends).getTime(); }
  function priceNow(course) { const m = meta(course); return offerActive() ? m.offer : m.price; }
  // আগের দাম কেটে দেখানো হয় শুধু যদি সত্যিই ছাড় থাকে
  function discounted(course) { const m = meta(course); return !!(offerActive() && m.price > m.offer); }
  // আলাদা আলাদা কিনলে মোট কত (বান্ডেলের সাথে তুলনার জন্য, সত্যিকারের দাম থেকে হিসাব)
  function singlesTotal() { return Object.entries(catalog.courses).filter(([, m]) => m.access === 'paid').reduce((a, [id]) => a + priceNow({ id: +id }), 0); }
  function hasAccess(course) { return !isPaid(course) || !!codeFor(course.id); }
  function ownCode(course) { const c = loadCodes(); return !!(c[course.id] || c[0]); }
  function offerEndText() {
    try { return new Date(info.offer_ends).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; }
  }
  function daysLeft() { return Math.max(0, Math.ceil((new Date(info.offer_ends).getTime() - Date.now()) / 86400000)); }

  // কার্ডের ব্যাজ ও দামের অংশ (free-courses.js ব্যবহার করে)
  window.gicCourseBadge = function (course) {
    if (!isPaid(course)) return { text: '✓ ফ্রি কোর্স', color: '#059669' };
    if (hasAccess(course)) return { text: ownCode(course) ? '✓ কেনা হয়েছে' : '✓ শিক্ষকদের জন্য খোলা', color: '#059669' };
    return { text: 'প্রিমিয়াম', color: '#1a5f9e' };
  };
  // কার্ডের ছোট দাম/ব্যাজ
  window.gicCoursePriceShort = function (course) {
    if (!isPaid(course)) return { label: 'ফ্রি', cls: 'free' };
    if (hasAccess(course)) return { label: ownCode(course) ? 'আপনার কোর্স' : 'শিক্ষকদের জন্য খোলা', cls: 'own', premium: !!meta(course).premium };
    const m = meta(course); const offer = discounted(course);
    return { label: '৳' + bn(priceNow(course)), old: offer ? '৳' + bn(m.price) : '', cls: 'paid', premium: !!m.premium };
  };
  window.gicCoursePriceHtml = function (course) {
    if (!isPaid(course)) {
      return `<span style="background:rgba(37,211,102,0.08);color:#1DA851;padding:4px 12px;border-radius:20px;font-size:11.5px;font-weight:700;border:1px solid rgba(37,211,102,0.18);">✓ সম্পূর্ণ ফ্রি · সার্টিফিকেটসহ</span>`;
    }
    if (hasAccess(course)) {
      return `<span style="background:rgba(37,211,102,0.08);color:#1DA851;padding:4px 12px;border-radius:20px;font-size:11.5px;font-weight:700;">${ownCode(course) ? '✓ আপনার কোর্স — সব পার্ট খোলা' : '✓ শিক্ষকদের জন্য খোলা — সব পার্ট পড়ুন'}</span>`;
    }
    const m = meta(course);
    const offer = discounted(course);
    return `<div style="text-align:center;">
      <div style="display:flex;align-items:baseline;justify-content:center;gap:8px;">
        <span style="font-size:22px;font-weight:800;color:var(--dark,#0a1628);">৳${bn(priceNow(course))}</span>
        ${offer ? `<span style="font-size:13px;color:#94a3b8;text-decoration:line-through;">৳${bn(m.price)}</span>` : ''}
      </div>
      ${offer ? `<div style="font-size:11px;color:#b45309;font-weight:700;margin-top:2px;">লঞ্চ অফার · ${esc(offerEndText())} পর্যন্ত</div>` : ''}
      <div style="font-size:11px;color:var(--text-muted,#64748b);margin-top:2px;">প্রথম পার্ট ফ্রি পড়ে দেখুন</div>
    </div>`;
  };

  // ── পেওয়াল (পার্ট লক থাকলে) ───────────────────────────────────────
  function paywallHtml(course, index) {
    const m = meta(course);
    const offer = discounted(course);
    const locked = course.chapters.slice(1).map((ch, i) => `<li style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px dashed #e2e8f0;"><span>🔒</span><span>${/^পার্ট/.test(ch.title) ? esc(ch.title) : `<b>পার্ট ${bn(i + 2)}:</b> ${esc(ch.title)}`}</span></li>`).join('');
    return `
    <div class="gic-paywall" style="border-radius:20px;overflow:hidden;border:1px solid rgba(26,95,158,0.2);box-shadow:0 12px 40px rgba(15,23,42,0.08);background:#fff;">
      <div style="background:linear-gradient(135deg,#0a2a5e,#1a5f9e);color:#fff;padding:26px 24px;">
        <div style="font-size:12px;letter-spacing:1px;opacity:.8;font-weight:700;">প্রিমিয়াম কোর্স</div>
        <div style="font-size:22px;font-weight:800;margin:6px 0 4px;line-height:1.4;">${esc(course.title)}</div>
        <div style="opacity:.75;font-size:12.5px;margin-bottom:4px;">তত্ত্বাবধানে: রবিউল ইসলাম</div>
        <div style="opacity:.85;font-size:14px;">প্রথম পার্ট পড়েছেন — বাকি ${bn(course.chapters.length - 1)}টি পার্ট খুলতে কোর্সটি নিন।</div>
      </div>
      <div style="padding:22px 24px;">
        <div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between;margin-bottom:16px;">
          <div>
            <div style="display:flex;align-items:baseline;gap:10px;">
              <span style="font-size:32px;font-weight:900;color:#0a2a5e;">৳${bn(priceNow(course))}</span>
              ${offer ? `<span style="font-size:16px;color:#94a3b8;text-decoration:line-through;">৳${bn(m.price)}</span>` : ''}
            </div>
            ${offer ? `<div style="color:#b45309;font-weight:700;font-size:13px;">🎉 লঞ্চ অফার — ${esc(offerEndText())} পর্যন্ত (আর ${bn(daysLeft())} দিন)। এরপর দাম ৳${bn(m.price)}।</div>` : ''}
          </div>
          <button onclick="gicOpenOrder(${course.id})" style="background:linear-gradient(135deg,#c8972a,#e5b95c);color:#0a1628;border:0;border-radius:14px;padding:14px 26px;font-weight:800;font-size:16px;cursor:pointer;">কোর্সটি নিন →</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:18px;font-size:13.5px;">
          <div style="background:#f8fafc;border-radius:12px;padding:10px 12px;">♾️ একবার কিনলে আজীবন পড়ুন</div>
          <div style="background:#f8fafc;border-radius:12px;padding:10px 12px;">🧠 প্রতিটি পার্টে কুইজ</div>
          <div style="background:#f8fafc;border-radius:12px;padding:10px 12px;">🏅 শেষে সার্টিফিকেট</div>
          <div style="background:#f8fafc;border-radius:12px;padding:10px 12px;">📱 মোবাইলে সহজে পড়ুন</div>
        </div>
        <div style="font-weight:800;color:#0a2a5e;margin-bottom:4px;">এই কোর্সে যা আছে</div>
        <ul style="list-style:none;padding:0;margin:0 0 18px;font-size:14px;color:#334155;">${locked}</ul>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button onclick="gicOpenCode(${course.id})" style="background:#fff;border:1.5px solid #cbd5e1;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer;">🔑 অ্যাক্সেস কোড আছে?</button>
          <button onclick="gicOpenStatus()" style="background:#fff;border:1.5px solid #cbd5e1;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer;">📦 অর্ডারের অবস্থা দেখুন</button>
        </div>
        <div style="margin-top:16px;padding:14px 16px;border-radius:14px;background:#f0fdf4;border:1px solid #bbf7d0;font-size:14px;color:#14532d;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
          <span style="flex:1;min-width:200px;line-height:1.6;"><b>Global Islamic Care-এর শিক্ষকের কাছে পড়েন?</b><br>সব প্রিমিয়াম কোর্স আপনার জন্য ফ্রি।</span>
          <button onclick="gicOpenStudentFree()" style="background:#166534;color:#fff;border:0;border-radius:10px;padding:9px 14px;font-weight:700;cursor:pointer;">ফ্রি অ্যাক্সেস নিন</button>
        </div>
        <div style="margin-top:16px;padding:12px 14px;border-radius:14px;background:#fffbeb;border:1px dashed #f59e0b;font-size:14px;color:#78350f;">
          💡 আরও কোর্স পড়তে চান? <b>সব ${bn(premiumCount())}টি প্রিমিয়াম কোর্স একসাথে ৳${bn(priceNow({ id: 0 }))}</b>${discounted({ id: 0 }) ? ` <span style="text-decoration:line-through;color:#a16207;">৳${bn(bundle.price)}</span>` : ''}
          <button onclick="gicOpenOrder(0)" style="margin-left:6px;background:#0a2a5e;color:#fff;border:0;border-radius:10px;padding:6px 12px;font-weight:700;cursor:pointer;">বান্ডেল নিন</button>
        </div>
      </div>
    </div>`;
  }

  // ── মডাল ───────────────────────────────────────────────────────────
  function modal(html) {
    let m = document.getElementById('gic-course-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'gic-course-modal';
      m.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';
      m.addEventListener('click', e => { if (e.target === m) gicCloseModal(); });
      document.body.appendChild(m);
    }
    m.innerHTML = `<div style="background:#fff;border-radius:20px;max-width:460px;width:100%;max-height:92vh;overflow:auto;padding:22px 22px 20px;position:relative;font-family:inherit;">
      <button onclick="gicCloseModal()" aria-label="বন্ধ" style="position:absolute;top:10px;right:12px;border:0;background:none;font-size:22px;cursor:pointer;color:#64748b;">✕</button>${html}</div>`;
    m.style.display = 'flex';
  }
  window.gicCloseModal = function () { const m = document.getElementById('gic-course-modal'); if (m) m.style.display = 'none'; };
  const inp = 'width:100%;padding:12px 14px;border:1.5px solid #cbd5e1;border-radius:12px;font:inherit;font-size:15px;margin-top:6px;';
  const lbl = 'display:block;font-weight:700;font-size:14px;margin-top:12px;color:#0f172a;';
  const btn = 'width:100%;margin-top:16px;background:linear-gradient(135deg,#c8972a,#e5b95c);color:#0a1628;border:0;border-radius:12px;padding:13px;font-weight:800;font-size:16px;cursor:pointer;';

  window.gicOpenOrder = function (courseId) {
    const course = courseId === 0 ? { id: 0, title: bundle.title } : miniCoursesData.find(c => c.id === courseId);
    const price = priceNow(course);
    const nums = [info.bkash && `<div>📱 বিকাশ (Send Money): <b style="font-size:17px;letter-spacing:.5px;">${esc(info.bkash)}</b></div>`,
                  info.nagad && `<div>📱 নগদ (Send Money): <b style="font-size:17px;letter-spacing:.5px;">${esc(info.nagad)}</b></div>`].filter(Boolean).join('');
    if (!nums) {
      const msg = encodeURIComponent(`আসসালামু আলাইকুম, আমি "${course.title}" কোর্সটি (৳${price}) নিতে চাই।`);
      modal(`<div style="font-weight:800;font-size:19px;color:#0a2a5e;margin-bottom:8px;">কোর্সটি নিন</div>
        <p style="color:#475569;font-size:15px;line-height:1.7;">পেমেন্টের তথ্যের জন্য আমাদের WhatsApp-এ যোগাযোগ করুন। পেমেন্টের পর আপনাকে অ্যাক্সেস কোড দেওয়া হবে।</p>
        <a href="https://wa.me/${WA}?text=${msg}" target="_blank" rel="noopener" style="${btn}display:block;text-align:center;text-decoration:none;">💬 WhatsApp-এ অর্ডার করুন</a>`);
      return;
    }
    modal(`<div style="font-weight:800;font-size:19px;color:#0a2a5e;">কোর্সটি নিন</div>
      <div style="color:#475569;font-size:14px;margin:4px 0 12px;">${esc(course.title)}</div>
      <div style="background:#eef5fc;border:1px solid #c9ddf1;border-radius:14px;padding:14px 16px;line-height:1.9;color:#0a2a5e;">
        <div><b>ধাপ ১:</b> নিচের নম্বরে <b>৳${bn(price)}</b> পাঠান</div>${nums}
        ${info.pay_note ? `<div style="font-size:13px;color:#1a5f9e;">${esc(info.pay_note)}</div>` : ''}
        <div style="margin-top:6px;"><b>ধাপ ২:</b> নিচের ফর্ম পূরণ করে জমা দিন</div>
      </div>
      <label style="${lbl}">আপনার নাম</label><input id="go-name" style="${inp}" maxlength="80">
      <label style="${lbl}">মোবাইল নম্বর <span style="font-weight:400;color:#64748b;font-size:12px;">(এই নম্বরে WhatsApp-এ কোড পাঠানো হবে)</span></label><input id="go-phone" style="${inp}" inputmode="tel" placeholder="01XXXXXXXXX">
      <label style="${lbl}">কোন মাধ্যমে পাঠিয়েছেন</label>
      <select id="go-method" style="${inp}">${info.bkash ? '<option value="bkash">বিকাশ</option>' : ''}${info.nagad ? '<option value="nagad">নগদ</option>' : ''}</select>
      <label style="${lbl}">ট্রানজেকশন আইডি (TrxID)</label><input id="go-trx" style="${inp}text-transform:uppercase;" placeholder="যেমন: 9JK2L4M8NP">
      <button id="go-btn" style="${btn}" onclick="gicSubmitOrder(${course.id})">অর্ডার জমা দিন</button>
      <div id="go-msg" style="margin-top:12px;font-size:14px;line-height:1.7;"></div>`);
  };

  window.gicSubmitOrder = async function (courseId) {
    const out = document.getElementById('go-msg'), b = document.getElementById('go-btn');
    const v = id => (document.getElementById(id).value || '').trim();
    b.disabled = true; b.textContent = '⏳ জমা হচ্ছে...';
    try {
      const r = await rpc('gic_submit_course_order', { p_course_id: courseId, p_name: v('go-name'), p_phone: v('go-phone'), p_method: v('go-method'), p_trx: v('go-trx') });
      out.style.color = r.success ? '#047857' : '#b91c1c';
      out.textContent = (r.success ? '✅ ' : '') + r.message;
      if (r.success) {
        try { localStorage.setItem('gic_last_order', JSON.stringify({ phone: v('go-phone'), trx: v('go-trx') })); } catch (e) {}
        b.style.display = 'none';
        if (r.auto && r.code) gicUnlockNow(courseId, r.code);
        else gicWaitForMatch(courseId, v('go-phone'), v('go-trx'));
      }
    } catch (e) {
      out.style.color = '#b91c1c'; out.textContent = '⚠️ সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন, অথবা WhatsApp-এ জানান।';
    } finally { if (b.style.display !== 'none') { b.disabled = false; b.textContent = 'অর্ডার জমা দিন'; } }
  };

  // পেমেন্টের SMS মিলে গেলে কোড নিজে থেকে বসিয়ে কোর্স খোলা
  function gicUnlockNow(courseId, code) {
    window.gicApplyCode(courseId, code).then(function (ok) {
      if (ok && courseId !== 0 && typeof openCourseViewer === 'function') openCourseViewer(courseId);
    });
  }
  // SMS একটু দেরিতে এলে: ১০ মিনিট পর্যন্ত মাঝে মাঝে দেখে, মিললেই কোর্স খোলে
  function gicWaitForMatch(courseId, phone, trx) {
    let n = 0;
    const tick = async function () {
      n++;
      const out = document.getElementById('go-msg');
      if (!out || !document.body.contains(out) || n > 40) return;
      try {
        const r = await rpc('gic_course_order_status', { p_phone: phone, p_trx: trx });
        if (r && r.found && r.status === 'approved' && r.code) {
          out.style.color = '#047857'; out.textContent = '✅ পেমেন্ট মিলে গেছে! কোর্স খুলে যাচ্ছে।';
          gicUnlockNow(r.course_id, r.code); return;
        }
        if (r && r.found && r.status === 'rejected') return;
      } catch (e) {}
      setTimeout(tick, n < 12 ? 10000 : 20000);
    };
    setTimeout(tick, 8000);
  }

  window.gicOpenCode = function (courseId) {
    modal(`<div style="font-weight:800;font-size:19px;color:#0a2a5e;">অ্যাক্সেস কোড দিন</div>
      <p style="color:#475569;font-size:14px;">কেনার পর পাওয়া কোডটি লিখুন (যেমন GIC-ABCDE-FGHJK)।</p>
      <input id="gc-code" style="${inp}text-transform:uppercase;letter-spacing:1px;" placeholder="GIC-XXXXX-XXXXX">
      <button id="gc-btn" style="${btn}" onclick="gicApplyCode(${courseId})">কোর্স খুলুন</button>
      <div id="gc-msg" style="margin-top:12px;font-size:14px;"></div>`);
  };

  window.gicApplyCode = async function (courseId, presetCode) {
    const code = (presetCode || document.getElementById('gc-code').value || '').trim().toUpperCase();
    const out = document.getElementById('gc-msg');
    try {
      const ok = await rpc('gic_verify_course_code', { p_course_id: courseId, p_code: code });
      if (!ok) { if (out) { out.style.color = '#b91c1c'; out.textContent = 'কোডটি এই কোর্সের জন্য সঠিক নয়।'; } return false; }
      saveCode(courseId, code);
      if (authToken()) rpcAuth('gic_attach_code', { p_code: code }).catch(() => {});
      gicCloseModal();
      if (typeof showToast === 'function') showToast('🎉 কোর্স খুলে গেছে! পড়া শুরু করুন।');
      if (typeof currentCourseId !== 'undefined' && currentCourseId === courseId && typeof showChapter === 'function') showChapter(currentChapterIndex);
      if (typeof renderMiniCourses === 'function') { try { renderMiniCourses(); } catch (e) {} }
      return true;
    } catch (e) { if (out) { out.style.color = '#b91c1c'; out.textContent = '⚠️ সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।'; } return false; }
  };

  window.gicOpenStatus = function () {
    let last = {}; try { last = JSON.parse(localStorage.getItem('gic_last_order') || '{}'); } catch (e) {}
    modal(`<div style="font-weight:800;font-size:19px;color:#0a2a5e;">অর্ডারের অবস্থা</div>
      <label style="${lbl}">মোবাইল নম্বর</label><input id="gs-phone" style="${inp}" value="${esc(last.phone || '')}" inputmode="tel">
      <label style="${lbl}">ট্রানজেকশন আইডি</label><input id="gs-trx" style="${inp}text-transform:uppercase;" value="${esc(last.trx || '')}">
      <button style="${btn}" onclick="gicCheckStatus()">দেখুন</button>
      <div id="gs-msg" style="margin-top:12px;font-size:14px;line-height:1.7;"></div>`);
  };

  window.gicCheckStatus = async function () {
    const out = document.getElementById('gs-msg');
    try {
      const r = await rpc('gic_course_order_status', { p_phone: document.getElementById('gs-phone').value, p_trx: document.getElementById('gs-trx').value });
      if (!r.found) { out.style.color = '#b91c1c'; out.textContent = 'এই নম্বর ও ট্রানজেকশন আইডিতে কোনো অর্ডার পাওয়া যায়নি।'; return; }
      if (r.status === 'pending') { out.style.color = '#b45309'; out.textContent = '⏳ আপনার পেমেন্ট মিলিয়ে দেখা হচ্ছে। পেমেন্টের SMS মিললে কয়েক মিনিটের মধ্যে নিজে থেকেই খুলে যায়, না মিললে আমরা হাতে মিলিয়ে দেখি।'; return; }
      if (r.status === 'rejected') { out.style.color = '#b91c1c'; out.textContent = '❌ অর্ডারটি অনুমোদন হয়নি।' + (r.note ? ' কারণ: ' + r.note : '') + ' প্রয়োজনে WhatsApp-এ যোগাযোগ করুন।'; return; }
      out.style.color = '#047857';
      out.innerHTML = `✅ অনুমোদিত! আপনার কোড: <b style="letter-spacing:1px;">${esc(r.code)}</b><br><button style="${btn}" onclick="gicApplyCode(${r.course_id}, '${esc(r.code)}').then(ok => ok && ${r.course_id} !== 0 && typeof openCourseViewer === 'function' && openCourseViewer(${r.course_id}))">কোর্স খুলুন</button>`;
    } catch (e) { out.style.color = '#b91c1c'; out.textContent = '⚠️ সংযোগে সমস্যা হয়েছে।'; }
  };

  // ── GIC শিক্ষার্থীদের জন্য ফ্রি অ্যাক্সেসের আবেদন ──
  window.gicOpenStudentFree = async function () {
    if (!authToken()) {
      modal(`<div style="font-weight:800;font-size:19px;color:#14532d;">GIC শিক্ষার্থীদের জন্য ফ্রি</div>
        <p style="color:#475569;font-size:15px;line-height:1.7;margin:8px 0 0;">আপনি যদি আমাদের কোনো শিক্ষকের কাছে পড়েন, সব প্রিমিয়াম কোর্স ফ্রিতে পাবেন। প্রথমে Google দিয়ে লগইন করুন, তারপর আপনার শিক্ষকের নাম বেছে আবেদন করুন।</p>
        <button style="${btn}" onclick="gicCloseModal(); if (typeof openStudentAuth === 'function') openStudentAuth(); else location.href='/free-courses?login=1';">Google দিয়ে লগইন করুন</button>`);
      return;
    }
    await window.gicSyncMyCodes();
    if (codeFor(0)) { modal(`<div style="font-weight:800;font-size:19px;color:#14532d;">সব কোর্স খোলা</div><p style="color:#475569;font-size:15px;line-height:1.7;">আপনার অ্যাকাউন্টে সব প্রিমিয়াম কোর্স খোলা আছে। পড়া শুরু করুন।</p><button style="${btn}" onclick="gicCloseModal()">ঠিক আছে</button>`); return; }
    if (myReq && (myReq.status === 'pending' || myReq.status === 'teacher_ok')) {
      modal(`<div style="font-weight:800;font-size:19px;color:#14532d;">আবেদন যাচাই চলছে</div>
        <p style="color:#475569;font-size:15px;line-height:1.7;">আপনার শিক্ষকের কাছ থেকে নিশ্চিত হয়ে অনুমোদন দেওয়া হবে। অনুমোদন হলে এই অ্যাকাউন্টে লগইন করলেই সব কোর্স খোলা পাবেন, ইনশাআল্লাহ।</p>
        <button style="${btn}" onclick="gicCloseModal()">ঠিক আছে</button>`);
      return;
    }
    modal(`<div style="font-weight:800;font-size:19px;color:#14532d;">আমি Global Islamic Care-এর শিক্ষার্থী</div>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:6px 0 0;">আপনার শিক্ষকের কাছ থেকে যাচাই করে সব প্রিমিয়াম কোর্স খুলে দেওয়া হবে।</p>
      ${myReq && (myReq.status === 'rejected' || myReq.status === 'teacher_no') ? '<p style="color:#b45309;font-size:13.5px;margin:8px 0 0;">আগের আবেদনটি মেলেনি। তথ্য ঠিক করে আবার পাঠাতে পারেন।</p>' : ''}
      <label style="${lbl}">আপনার শিক্ষক</label><select id="sf-teacher" style="${inp}"><option value="">লোড হচ্ছে…</option></select>
      <label style="${lbl}">আপনার নাম</label><input id="sf-name" style="${inp}" maxlength="80">
      <label style="${lbl}">যে WhatsApp নম্বরে শিক্ষকের কাছে পড়েন</label><input id="sf-wa" style="${inp}" inputmode="tel" placeholder="01XXXXXXXXX">
      <button id="sf-btn" style="${btn}" onclick="gicSubmitStudentFree()">আবেদন পাঠান</button>
      <div id="sf-msg" style="margin-top:12px;font-size:14px;line-height:1.7;"></div>`);
    try {
      const r = await fetch(`${SUPA_URL}/rest/v1/teachers?select=id,name&is_active=eq.true&order=name.asc`, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` } });
      const list = r.ok ? await r.json() : [];
      const sel = document.getElementById('sf-teacher');
      if (sel) sel.innerHTML = '<option value="">শিক্ষক বেছে নিন</option>' + list.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
    } catch (e) {}
  };
  window.gicSubmitStudentFree = async function () {
    const out = document.getElementById('sf-msg'), b = document.getElementById('sf-btn');
    const v = id => (document.getElementById(id).value || '').trim();
    if (!v('sf-teacher')) { out.style.color = '#b91c1c'; out.textContent = 'আপনার শিক্ষক বেছে নিন।'; return; }
    b.disabled = true; b.textContent = 'পাঠানো হচ্ছে…';
    try {
      const r = await rpcAuth('gic_request_student_access', { p_name: v('sf-name'), p_whatsapp: v('sf-wa'), p_teacher_id: +v('sf-teacher') });
      if (r.success) {
        myReq = { status: r.status };
        out.style.color = '#047857';
        out.textContent = r.status === 'approved' ? 'আপনার অ্যাক্সেস আগেই অনুমোদিত। কোর্সগুলো খুলে যাচ্ছে।' : 'জাযাকাল্লাহু খাইরান। আবেদন জমা হয়েছে। শিক্ষকের কাছ থেকে যাচাই হলে সব কোর্স খুলে যাবে।';
        b.style.display = 'none';
        if (r.status === 'approved') window.gicSyncMyCodes();
      } else { out.style.color = '#b91c1c'; out.textContent = r.message || 'আবার চেষ্টা করুন।'; }
    } catch (e) { out.style.color = '#b91c1c'; out.textContent = 'সংযোগে সমস্যা হয়েছে। আবার লগইন করে চেষ্টা করুন।'; }
    finally { if (b.style.display !== 'none') { b.disabled = false; b.textContent = 'আবেদন পাঠান'; } }
  };

  // ── পার্ট দেখানোর আগে অ্যাক্সেস যাচাই ─────────────────────────────────
  window.addEventListener('DOMContentLoaded', () => {
    // লগইন করা থাকলে অ্যাকাউন্টের কোড নিয়ে আসো (Google লগইনের পর টোকেন একটু পরে আসে)
    window.gicSyncMyCodes();
    { let n = 0; const iv = setInterval(() => { n++; if (authToken()) { window.gicSyncMyCodes(); clearInterval(iv); } if (n > 20) clearInterval(iv); }, 3000); }
    // সার্ভার থেকে অফারের তারিখ ও পেমেন্ট নম্বর
    rpc('gic_course_public_info').then(r => {
      if (r && typeof r === 'object') {
        info = Object.assign(info, r);
        if (r.prices) Object.entries(r.prices).forEach(([id, p]) => {
          if (catalog.courses[id] && catalog.courses[id].access === 'paid') { catalog.courses[id].price = p.regular; catalog.courses[id].offer = p.offer; }
          if (+id === 0) { bundle.price = p.regular; bundle.offer = p.offer; }
        });
        if (window.gicPaintBundle) window.gicPaintBundle();
        if (typeof renderMiniCourses === 'function') { try { renderMiniCourses(); } catch (e) {} }
      }
    }).catch(() => {});

    // কোর্স পেজে বান্ডেল অফার
    try {
      const grid = document.getElementById('free-courses-grid');
      if (grid && !document.getElementById('gic-bundle-banner')) {
        const b = document.createElement('div');
        b.id = 'gic-bundle-banner';
        b.style.cssText = 'margin:0 0 22px;border-radius:20px;padding:18px 20px;background:linear-gradient(135deg,#0a2a5e,#1a5f9e);color:#fff;display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;box-shadow:0 12px 32px rgba(10,42,94,.25);';
        const paint = () => {
          b.style.display = teacherOpen() ? 'none' : 'flex';
          b.innerHTML = `<div style="min-width:220px;flex:1;">
              <div style="font-size:12px;letter-spacing:1px;opacity:.8;font-weight:700;">সেরা মূল্য</div>
              <div style="font-size:19px;font-weight:800;margin:2px 0;">সব ${bn(premiumCount())}টি প্রিমিয়াম কোর্স একসাথে</div>
              <div style="opacity:.85;font-size:13.5px;">একবার কিনলে আজীবন · প্রতিটিতে কুইজ ও সার্টিফিকেট${discounted({ id: 0 }) ? ` · লঞ্চ অফার ${esc(offerEndText())} পর্যন্ত` : ''}</div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <div style="text-align:right;"><div style="font-size:26px;font-weight:900;color:#fde68a;">৳${bn(priceNow({ id: 0 }))}</div>${discounted({ id: 0 }) ? `<div style="font-size:13px;text-decoration:line-through;opacity:.7;">৳${bn(bundle.price)}</div>` : (singlesTotal() > priceNow({ id: 0 }) ? `<div style="font-size:12.5px;opacity:.8;">আলাদা কিনলে ৳${bn(singlesTotal())}</div>` : '')}</div>
              <button onclick="${codeFor(0) ? '' : 'gicOpenOrder(0)'}" style="background:linear-gradient(135deg,#c8972a,#f3d27a);color:#0a2a5e;border:0;border-radius:12px;padding:12px 18px;font-weight:800;font-size:15px;cursor:pointer;">${codeFor(0) ? '✓ আপনার বান্ডেল চালু' : 'বান্ডেল নিন →'}</button>
            </div>`;
        };
        paint();
        grid.parentNode.insertBefore(b, grid);
        window.gicPaintBundle = paint;
      }
    } catch (e) {}

    if (typeof showChapter !== 'function') return;
    const original = showChapter;
    const loading = new Set();
    let waitNo = 0;
    window.showChapter = async function (index) {
      const course = miniCoursesData.find(c => c.id === currentCourseId);
      const ch = course && course.chapters[index];
      if (!ch || !ch.locked) return original(index);

      let code = codeFor(course.id);
      // শিক্ষক লগইন করা, কিন্তু অনুমতির উত্তর এখনো আসেনি: দাম না দেখিয়ে আগে উত্তরটা আনা হয়
      if (!code && teacherToken()) {
        const at = ++waitNo, box = document.getElementById('cv-chapter-content');
        if (box) box.innerHTML = '<div style="text-align:center;padding:50px 0;color:#64748b;">⏳ পার্টটি লোড হচ্ছে...</div>';
        const ok = await window.gicSyncTeacherAccess();
        if (at !== waitNo || currentCourseId !== course.id) return;
        code = codeFor(course.id);
        if (!code && ok === null) {
          currentChapterIndex = index;
          if (box) box.innerHTML = '<div style="text-align:center;padding:50px 0;color:#b91c1c;">⚠️ পার্টটি লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।</div>';
          return;
        }
      }
      const contentEl = document.getElementById('cv-chapter-content');
      const titleEl = document.getElementById('cv-chapter-title');
      document.querySelectorAll('.cv-chapter-btn').forEach((b, i) => b.classList.toggle('active', i === index));
      if (titleEl) titleEl.innerText = ch.title;

      if (!code) {
        currentChapterIndex = index;
        if (contentEl) contentEl.innerHTML = paywallHtml(course, index);
        const quiz = document.getElementById('cv-quiz-section'); if (quiz) quiz.innerHTML = '';
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const key = course.id + '-' + index;
      if (loading.has(key)) return;
      loading.add(key);
      if (contentEl) contentEl.innerHTML = '<div style="text-align:center;padding:50px 0;color:#64748b;">⏳ পার্টটি লোড হচ্ছে...</div>';
      try {
        let data = await rpc('gic_course_chapter', { p_course_id: course.id, p_index: index, p_code: code });
        // এই ফোনে পুরোনো বা বাতিল কোড থাকলেও শিক্ষক নিজের লগইন দিয়ে পড়তে পারেন
        const tk = teacherToken();
        if (!data && tk && code !== tk) {
          data = await rpc('gic_course_chapter', { p_course_id: course.id, p_index: index, p_code: tk });
          if (data) { try { const c = loadCodes(); [course.id, 0].forEach(k => { if (c[k] === code) delete c[k]; }); localStorage.setItem(CODES_KEY, JSON.stringify(c)); } catch (e) {} setTeacherOpen(true); paintTeacherNote(); code = tk; }
        }
        if (!data) {
          // কোড বাতিল বা ভুল হলে আবার পেওয়াল
          if (code === teacherToken()) { setTeacherOpen(false); paintTeacherNote(); window.gicSyncTeacherAccess(); }
          else { try { const c = loadCodes(); delete c[course.id]; localStorage.setItem(CODES_KEY, JSON.stringify(c)); } catch (e) {} }
          if (contentEl) contentEl.innerHTML = paywallHtml(course, index);
          return;
        }
        course.chapters[index] = data;
        return original(index);
      } catch (e) {
        if (contentEl) contentEl.innerHTML = '<div style="text-align:center;padding:50px 0;color:#b91c1c;">⚠️ পার্টটি লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।</div>';
      } finally { loading.delete(key); }
    };
  });
})();
