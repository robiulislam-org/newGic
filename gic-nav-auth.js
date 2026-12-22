/* Global Islamic Care — header login chooser + profile icon (all pages)
   - Not logged in: "লগইন" opens a small chooser: শিক্ষক / শিক্ষার্থী
   - Logged in (teacher token or student session): round profile icon with a short menu */
(function () {
  'use strict';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function firstChar(s) {
    s = String(s || '').trim(); if (!s) return '';
    try { if (window.Intl && Intl.Segmenter) { var it = new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(s)[Symbol.iterator]().next(); if (!it.done) return it.value.segment.toUpperCase(); } } catch (e) {}
    return s.charAt(0).toUpperCase();
  }

  function state() {
    var teacher = !!get('gic_teacher_token');
    var student = null;
    try { student = JSON.parse(get('gic_student_session') || 'null'); } catch (e) {}
    if (student && !student.email) student = null;
    return { teacher: teacher, teacherName: get('gic_teacher_name') || '', student: student };
  }

  var CSS = '' +
    '.gna-avatar{width:36px;height:36px;border-radius:50%;border:2px solid #c8972a;background:#0f2744;color:#fff;font-weight:800;font-size:15px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;line-height:1;font-family:inherit;box-shadow:0 2px 8px rgba(15,39,68,.18)}' +
    '.gna-avatar:focus-visible,.gna-opt:focus-visible,.gna-item:focus-visible{outline:3px solid #c8972a;outline-offset:2px}' +
    '.gna-wrap{position:relative;display:inline-flex;align-items:center}' +
    '.gna-menu{position:absolute;right:0;top:calc(100% + 10px);min-width:230px;background:#fff;border-radius:14px;box-shadow:0 14px 40px rgba(15,39,68,.18);border:1px solid #ece6d8;padding:8px;z-index:100000;display:none;text-align:left}' +
    '.gna-menu.open{display:block}' +
    '.gna-who{padding:10px 12px 12px;border-bottom:1px solid #f0ebe0;margin-bottom:6px}' +
    '.gna-who b{display:block;color:#0f2744;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:210px}' +
    '.gna-who span{color:#7a8597;font-size:12px}' +
    '.gna-menu .gna-item{display:flex!important;align-items:center;gap:10px;width:100%!important;padding:11px 12px!important;border-radius:10px;color:#0f2744!important;font-size:14px!important;font-weight:600;text-decoration:none!important;background:none!important;border:0!important;cursor:pointer;font-family:inherit;text-align:left!important;margin:0!important;box-shadow:none!important}' +
    '.gna-menu .gna-item:hover{background:#f7f3ea!important}' +
    '.gna-item svg{flex:0 0 18px;color:#c8972a}' +
    '.gna-menu .gna-item.out{color:#b42318!important}.gna-item.out svg{color:#b42318}' +
    '.gna-back{position:fixed;inset:0;background:rgba(10,22,40,.55);z-index:100000;display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .2s}' +
    '.gna-back.open{opacity:1}' +
    '.gna-sheet{background:#fff;width:100%;max-width:440px;border-radius:22px 22px 0 0;padding:22px 18px calc(22px + env(safe-area-inset-bottom));transform:translateY(24px);transition:transform .22s ease;font-family:inherit}' +
    '.gna-back.open .gna-sheet{transform:none}' +
    '@media(min-width:640px){.gna-back{align-items:center}.gna-sheet{border-radius:22px}}' +
    '.gna-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}' +
    '.gna-head h3{margin:0;color:#0f2744;font-size:19px;font-weight:800}' +
    '.gna-x{width:36px;height:36px;border-radius:50%;border:0;background:#f3efe6;color:#0f2744;font-size:20px;cursor:pointer;line-height:1}' +
    '.gna-sub{color:#6b7689;font-size:13.5px;margin:0 0 16px}' +
    '.gna-opt{display:flex;align-items:center;gap:14px;width:100%;padding:16px;border-radius:16px;border:1.5px solid #ece6d8;background:#fffdf8;margin-bottom:12px;cursor:pointer;text-decoration:none;text-align:left;font-family:inherit}' +
    '.gna-opt:hover{border-color:#c8972a;background:#fff8e8}' +
    '.gna-ic{width:46px;height:46px;border-radius:14px;background:#0f2744;color:#e4b94a;display:flex;align-items:center;justify-content:center;flex:0 0 46px}' +
    '.gna-opt b{display:block;color:#0f2744;font-size:16px;margin-bottom:2px}' +
    '.gna-opt span{color:#6b7689;font-size:13px}' +
    '.gna-arrow{margin-left:auto;color:#c8972a;font-size:20px}' +
    '.gna-foot{text-align:center;font-size:13px;color:#6b7689;margin-top:4px}' +
    '.gna-foot a{color:#0f2744;font-weight:700}';

  var IC = {
    teacher: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/></svg>',
    student: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>',
    user: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    book: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 016.5 17H20V2H6.5A2.5 2.5 0 004 4.5z"/></svg>',
    out: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>'
  };

  function addCss() {
    if (document.getElementById('gna-css')) return;
    var st = document.createElement('style'); st.id = 'gna-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  function isIndexCourses() { return typeof window.loginWithGoogle === 'function' || typeof window.openStudentAuth === 'function'; }

  function studentLogin() {
    closeSheet();
    if (typeof window.loginWithGoogle === 'function') {
      window.loginWithGoogle();
    } else if (typeof window.openStudentAuth === 'function') {
      if (typeof window.showPage === 'function') { try { window.showPage('free-courses'); } catch (e) {} }
      setTimeout(function () { window.openStudentAuth(); }, 60);
    } else {
      location.href = '/free-courses?login=1';
    }
  }

  var back = null, lastFocus = null;
  function openSheet() {
    addCss(); lastFocus = document.activeElement;
    if (!back) {
      back = document.createElement('div'); back.className = 'gna-back';
      back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-labelledby', 'gna-title');
      back.innerHTML = '<div class="gna-sheet">' +
        '<div class="gna-head"><h3 id="gna-title">লগইন করুন</h3><button type="button" class="gna-x" aria-label="বন্ধ করুন">×</button></div>' +
        '<p class="gna-sub">আপনি কে হিসেবে ঢুকতে চান?</p>' +
        '<a class="gna-opt" href="/teacher-login"><span class="gna-ic">' + IC.teacher + '</span><span><b>শিক্ষক</b></span><span class="gna-arrow" aria-hidden="true">›</span></a>' +
        '<button type="button" class="gna-opt" data-gna="student"><span class="gna-ic">' + IC.student + '</span><span><b>শিক্ষার্থী</b></span><span class="gna-arrow" aria-hidden="true">›</span></button>' +
        '<p class="gna-foot">শিক্ষক হতে চান? <a href="/?apply=teacher" data-gna="apply">আবেদন করুন</a></p>' +
        '</div>';
      document.body.appendChild(back);
      back.addEventListener('click', function (e) {
        if (e.target === back || e.target.closest('.gna-x')) return closeSheet();
        var s = e.target.closest('[data-gna]');
        if (!s) return;
        if (s.getAttribute('data-gna') === 'student') { e.preventDefault(); studentLogin(); }
        if (s.getAttribute('data-gna') === 'apply' && typeof window.openTeacherApplyModal === 'function') { e.preventDefault(); closeSheet(); window.openTeacherApplyModal(); }
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && back && back.style.display !== 'none') closeSheet(); });
    }
    back.style.display = 'flex';
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(function () { back.classList.add('open'); var f = back.querySelector('.gna-opt'); if (f) f.focus(); });
  }
  function closeSheet() {
    if (!back) return;
    back.classList.remove('open'); document.documentElement.style.overflow = '';
    setTimeout(function () { if (back) back.style.display = 'none'; }, 200);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }

  function logout(st) {
    if (st.student) {
      if (typeof window.logoutStudent === 'function') { try { window.logoutStudent(); } catch (e) {} }
      ['gic_student_session', 'gic_student_photo', 'gic_xp', 'gic_completed', 'gic_streak'].forEach(del);
      try { Object.keys(localStorage).forEach(function (k) { if (/^sb-.*-auth-token/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
    }
    if (st.teacher) { del('gic_teacher_token'); del('gic_teacher_name'); del('gic_teacher_courses'); }
    location.reload();
  }

  function buildAvatar(link, st) {
    addCss();
    var name = st.teacher ? (st.teacherName || 'শিক্ষক') : (st.student.name || st.student.email || '');
    var letter = firstChar(st.teacher && st.teacherName ? st.teacherName : (st.student ? (st.student.name || st.student.email) : 'শ')) || 'G';
    var photo = '';
    if (!st.teacher && st.student) { try { photo = get('gic_student_photo') || ''; } catch (e) {} if (!/^data:image\/(jpeg|webp);base64,/.test(photo)) photo = ''; }
    var wrap = document.createElement('span'); wrap.className = 'gna-wrap';
    var items = '';
    if (st.teacher) items += '<a class="gna-item" href="/teacher-login">' + IC.user + 'আমার শিক্ষক প্রোফাইল</a>';
    if (st.student) items += '<a class="gna-item" href="/free-courses?me=1" data-me="1">' + IC.user + 'আমার পাতা</a>';
    if (st.student) items += '<a class="gna-item" href="/free-courses">' + IC.book + 'আমার কোর্স</a>';
    items += '<button type="button" class="gna-item out" data-out="1">' + IC.out + 'লগআউট</button>';
    wrap.innerHTML = '<button type="button" class="gna-avatar" aria-haspopup="true" aria-expanded="false" aria-label="আমার অ্যাকাউন্ট"' + (photo ? ' style="background:#0f2744 center/cover no-repeat url(\'' + photo + '\');color:transparent"' : '') + '>' + esc(letter) + '</button>' +
      '<div class="gna-menu" role="menu"><div class="gna-who"><b>' + esc(name) + '</b><span>' + (st.teacher ? 'শিক্ষক অ্যাকাউন্ট' : 'শিক্ষার্থী অ্যাকাউন্ট') + '</span></div>' + items + '</div>';
    link.replaceWith(wrap);
    var btn = wrap.querySelector('.gna-avatar'), menu = wrap.querySelector('.gna-menu');
    btn.addEventListener('click', function (e) {
      e.stopPropagation(); var o = menu.classList.toggle('open'); btn.setAttribute('aria-expanded', o ? 'true' : 'false');
      menu.style.position = ''; menu.style.left = ''; menu.style.right = ''; menu.style.top = '';
      if (o) { var r = menu.getBoundingClientRect(); if (r.left < 8 || r.right > window.innerWidth - 8) { var b = btn.getBoundingClientRect(); menu.style.position = 'fixed'; menu.style.left = '12px'; menu.style.right = '12px'; menu.style.top = (b.bottom + 10) + 'px'; } }
    });
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) { menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
    menu.querySelector('[data-out]').addEventListener('click', function () { logout(st); });
    var me = menu.querySelector('[data-me]');
    if (me) me.addEventListener('click', function (e) { if (typeof window.gicOpenStudentProfile === 'function') { e.preventDefault(); menu.classList.remove('open'); window.gicOpenStudentProfile(); } });
  }

  function navLinks() {
    return Array.prototype.filter.call(document.querySelectorAll('a[href="/teacher-login"]'), function (a) {
      return a.textContent.trim() === 'লগইন';
    });
  }

  function init() {
    var links = navLinks();
    var st = state();
    links.forEach(function (a) {
      if (st.teacher || st.student) buildAvatar(a, st);
      else a.addEventListener('click', function (e) { e.preventDefault(); openSheet(); });
    });
    // logged in on this page (e.g. Google login on the courses page) → swap to the icon without reload
    if (!st.teacher && !st.student && links.length) {
      var tries = 0, t = setInterval(function () {
        var s2 = state(); tries++;
        if (s2.teacher || s2.student) { clearInterval(t); links.forEach(function (a) { if (a.isConnected) buildAvatar(a, s2); }); }
        if (tries > 200) clearInterval(t);
      }, 3000);
    }
    // /free-courses?login=1 → open the student login box on the courses page
    if (/[?&]login=1\b/.test(location.search) && !st.student && isIndexCourses()) {
      var afterMsg = '';
      try { var al = JSON.parse(localStorage.getItem('gic_after_login') || 'null'); afterMsg = (al && al.msg) || ''; } catch (e) {}
      setTimeout(function () { if (typeof window.openStudentAuth === 'function') window.openStudentAuth(afterMsg || undefined); }, 400);
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    }
  }

  window.gicOpenLoginChooser = openSheet;

  // শিক্ষার্থী লগইন না থাকলে আগে লগইন, তারপর next ঠিকানায় ফিরে আসা (একই সাইটের ভেতরের ঠিকানা)
  window.gicRequireStudent = function (next, msg) {
    if (state().student) return true;
    try {
      if (next && next.charAt(0) === '/' && next.charAt(1) !== '/') localStorage.setItem('gic_after_login', JSON.stringify({ url: next, t: Date.now(), msg: msg || '' }));
    } catch (e) {}
    if (typeof window.openStudentAuth === 'function') window.openStudentAuth(msg || true);
    else location.href = '/free-courses?login=1';
    return false;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
