// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — "শিক্ষার্থী কোথা থেকে দেখছে"
// লগইন করা শিক্ষার্থী ও শিক্ষকের ইমেইল ধরে: কোন শহর/বিভাগ থেকে, কোন ডিভাইসে,
// কোন আইপি থেকে, কবে শেষ দেখেছেন। ডেটা আসে analytics_events থেকে
// (অ্যাডমিন পাসওয়ার্ডসহ gic_admin_db দিয়ে), কিছুই বদলানো বা মোছা হয় না।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const lc = (s) => String(s || '').trim().toLowerCase();
  const DEV = { Mobile: 'ফোন', Desktop: 'কম্পিউটার', Tablet: 'ট্যাবলেট' };
  const SRC = { direct: 'সরাসরি', facebook: 'Facebook', google: 'Google', youtube: 'YouTube', whatsapp: 'WhatsApp', instagram: 'Instagram', linkedin: 'LinkedIn', tiktok: 'TikTok', other: 'অন্য সাইট' };
  const PAGE = { home: 'হোম', teachers: 'শিক্ষক খুঁজুন', 'free-courses': 'কোর্স', courses: 'কোর্স', 'course-viewer': 'কোর্স পড়া', about: 'আমাদের সম্পর্কে', contact: 'যোগাযোগ', reviews: 'রিভিউ', policy: 'নীতিমালা' };
  const unknown = (v) => !v || /^(unknown|null|undefined|-|—|\?)$/i.test(String(v).trim());

  let people = [], loaded = false, loading = false, filter = 'student', sortBy = 'recent', lastLoad = 0;

  // ── সময় (বাংলাদেশ সময়) ──
  function fmt(t) {
    if (!t) return '—';
    const d = new Date(t);
    if (isNaN(d)) return '—';
    return d.toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function dhakaDay(t) { return new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }); }
  function ago(t) {
    if (!t) return 'কখনো না';
    const today = dhakaDay(Date.now()), d = dhakaDay(t);
    const diff = Math.round((new Date(today) - new Date(d)) / 86400000);
    if (diff <= 0) {
      const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000));
      if (m < 2) return 'এইমাত্র';
      if (m < 60) return bn(m) + ' মিনিট আগে';
      return 'আজ, ' + new Date(t).toLocaleTimeString('bn-BD', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit' });
    }
    if (diff === 1) return 'গতকাল';
    if (diff < 30) return bn(diff) + ' দিন আগে';
    if (diff < 365) return bn(Math.round(diff / 30)) + ' মাস আগে';
    return bn(Math.round(diff / 365)) + ' বছর আগে';
  }
  function dur(sec) {
    sec = Math.round(sec || 0);
    if (sec < 60) return bn(sec) + ' সেকেন্ড';
    const m = Math.round(sec / 60);
    if (m < 60) return bn(m) + ' মিনিট';
    const h = Math.floor(m / 60), r = m % 60;
    return bn(h) + ' ঘণ্টা' + (r ? ' ' + bn(r) + ' মিনিট' : '');
  }

  function locOf(e) {
    const city = unknown(e.city) ? '' : String(e.city).trim();
    const div = unknown(e.division) ? '' : String(e.division).replace(/\s*Division$/i, '').trim();
    const country = unknown(e.country) ? '' : String(e.country).trim();
    const parts = [];
    if (city) parts.push(city);
    if (div && lc(div) !== lc(city)) parts.push(div + ' বিভাগ');
    if (country) parts.push(country);
    return parts.join(', ') || 'অবস্থান জানা যায়নি';
  }
  function devOf(e) {
    const t = DEV[e.device_type] || (unknown(e.device_type) ? '' : e.device_type);
    const extra = [e.os, e.browser].filter((x) => !unknown(x) && x !== 'Other').join(' · ');
    return [t, extra].filter(Boolean).join(' · ') || 'ডিভাইস জানা যায়নি';
  }
  function tally(map, key, t, extra) {
    const m = map.get(key) || { key, n: 0, first: t, last: t, extra };
    m.n++;
    if (t && (!m.last || t > m.last)) { m.last = t; if (extra) m.extra = extra; }
    if (t && (!m.first || t < m.first)) m.first = t;
    map.set(key, m);
  }
  const top = (map) => [...map.values()].sort((a, b) => b.n - a.n || String(b.last).localeCompare(String(a.last)));

  // ── ডেটা আনা ──
  async function fetchAll() {
    const c = client(), p = pwd();
    if (!c || !p) throw new Error('অ্যাডমিন লগইন পাওয়া যায়নি');
    const [ev, st, apps] = await Promise.all([
      c.from('analytics_events').select('*').ilike('student_email', '%@%').order('created_at', { ascending: false }).limit(5000),
      c.rpc('admin_students_v2', { pass_code: p }),
      c.from('teacher_applications').select('*').order('created_at', { ascending: false }).limit(2000)
    ]);
    if (ev.error) throw ev.error;
    return { events: ev.data || [], students: (st && !st.error && st.data) || [], apps: (apps && !apps.error && apps.data) || [] };
  }

  function build({ events, students, apps }) {
    const map = new Map();
    const get = (email) => {
      const k = lc(email);
      if (!map.has(k)) map.set(k, { email: k, name: '', type: 'other', sid: '', joined: null, ev: [], locs: new Map(), devs: new Map(), ips: new Map(), srcs: new Map(), views: 0, secs: 0, first: null, last: null });
      return map.get(k);
    };
    apps.forEach((a) => { if (a && a.email) { const p = get(a.email); if (p.type !== 'student') { p.type = 'teacher'; p.name = p.name || a.name || ''; p.tstatus = a.status || ''; } } });
    students.forEach((s) => { if (s && s.email) { const p = get(s.email); p.type = 'student'; p.name = s.name || p.name; p.sid = s.student_id || ''; p.joined = s.created_at || null; p.blocked = !!s.blocked; } });
    events.forEach((e) => {
      if (!e || !e.student_email) return;
      const p = get(e.student_email), t = e.created_at;
      p.ev.push(e);
      if (!p.first || t < p.first) p.first = t;
      if (!p.last || t > p.last) p.last = t;
      if (e.event_type === 'page_time') { p.secs += Number(e.time_on_page) || 0; return; }
      if (e.event_type === 'pageview') p.views++;
      tally(p.locs, locOf(e), t);
      tally(p.devs, devOf(e), t);
      if (!unknown(e.ip_address)) tally(p.ips, String(e.ip_address).trim(), t, locOf(e));
      tally(p.srcs, SRC[e.referrer_source] || (unknown(e.referrer_source) ? 'সরাসরি' : e.referrer_source), t);
    });
    people = [...map.values()].map((p) => {
      p.topLocs = top(p.locs); p.topDevs = top(p.devs); p.topIps = top(p.ips); p.topSrcs = top(p.srcs);
      if (!p.views) p.views = p.ev.filter((e) => e.event_type !== 'page_time').length;
      return p;
    });
  }

  // ── নকশা ──
  function css() {
    if ($('sl-css')) return;
    const st = document.createElement('style'); st.id = 'sl-css';
    st.textContent = `
      #sl-root{max-width:1100px}
      .sl-note{background:rgba(58,134,200,.12);border:1px solid rgba(58,134,200,.35);color:#cfe3f7;border-radius:14px;padding:12px 14px;font-size:14px;line-height:1.65;margin-bottom:16px}
      .sl-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}
      @media(max-width:720px){.sl-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
      .sl-tile{background:var(--card-bg);border:1px solid var(--card-border);border-radius:14px;padding:14px}
      .sl-tile b{display:block;font-size:28px;font-weight:900;color:#fff;line-height:1.1}
      .sl-tile span{font-size:13px;color:var(--text-muted)}
      .sl-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}
      .sl-bar input{flex:1 1 220px;min-height:44px;padding:10px 14px;border-radius:12px;border:1px solid var(--card-border);background:#0b1424;color:var(--text);font:inherit;font-size:15px}
      .sl-seg{display:inline-flex;background:#0b1424;border:1px solid var(--card-border);border-radius:12px;padding:3px}
      .sl-seg button{min-height:38px;padding:6px 14px;border:0;border-radius:9px;background:none;color:var(--text-muted);font:inherit;font-weight:700;font-size:14px;cursor:pointer}
      .sl-seg button.on{background:var(--blue);color:#fff}
      .sl-bar select{min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid var(--card-border);background:#0b1424;color:var(--text);font:inherit;font-size:14px}
      .sl-btn{min-height:44px;padding:8px 16px;border-radius:12px;border:1px solid var(--card-border);background:#13213a;color:#fff;font:inherit;font-weight:700;font-size:14px;cursor:pointer}
      .sl-list{display:flex;flex-direction:column;gap:10px}
      .sl-card{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1.4fr) minmax(0,1fr) auto;gap:14px;align-items:center;background:var(--card-bg);border:1px solid var(--card-border);border-radius:16px;padding:14px 16px}
      @media(max-width:860px){.sl-card{grid-template-columns:1fr;gap:8px}}
      .sl-who b{display:block;color:#fff;font-size:15.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .sl-who small{display:block;color:var(--text-muted);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .sl-chip{display:inline-block;font-size:11.5px;font-weight:800;border-radius:20px;padding:2px 9px;margin-top:5px}
      .sl-chip.student{background:rgba(16,185,129,.15);color:#34d399}
      .sl-chip.teacher{background:rgba(200,151,42,.18);color:var(--gold-light)}
      .sl-chip.other{background:rgba(148,163,184,.15);color:#cbd5e1}
      .sl-chip.blocked{background:rgba(244,63,94,.15);color:#fb7185;margin-left:4px}
      .sl-k{font-size:12px;color:var(--text-muted);margin-bottom:2px}
      .sl-v{font-size:14.5px;color:#fff;font-weight:700;line-height:1.45}
      .sl-v em{font-style:normal;color:var(--text-muted);font-weight:600;font-size:13px}
      .sl-empty{color:var(--text-muted);text-align:center;padding:30px 10px;font-size:14.5px}
      #sl-modal{position:fixed;inset:0;z-index:10050;background:rgba(3,8,16,.78);display:none;align-items:flex-start;justify-content:center;overflow-y:auto;padding:24px 12px}
      #sl-modal .sl-box{background:#0b1424;border:1px solid var(--card-border);border-radius:20px;width:100%;max-width:880px;padding:20px}
      .sl-mh{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin-bottom:14px}
      .sl-mh h2{margin:0;font-size:20px;color:#fff;word-break:break-all}
      .sl-x{min-width:44px;min-height:44px;border-radius:12px;border:1px solid var(--card-border);background:#13213a;color:#fff;font-size:22px;cursor:pointer}
      .sl-sec{margin-top:18px}
      .sl-sec h3{font-size:15.5px;color:#fff;margin:0 0 10px}
      .sl-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--card-border)}
      .sl-row:first-of-type{border-top:0}
      .sl-row .l{color:#fff;font-weight:700;font-size:14.5px;word-break:break-word}
      .sl-row .s{color:var(--text-muted);font-size:12.5px;margin-top:2px}
      .sl-row .n{color:var(--gold-light);font-weight:800;font-size:14px;text-align:right;white-space:nowrap}
      .sl-meter{height:6px;border-radius:6px;background:rgba(255,255,255,.06);margin-top:6px;overflow:hidden}
      .sl-meter i{display:block;height:100%;background:linear-gradient(90deg,#3a86c8,#10b981)}
      .sl-tbl{width:100%;border-collapse:collapse;font-size:13.5px}
      .sl-tbl th{color:var(--text-muted);font-weight:700;text-align:left;padding:8px 6px;border-bottom:1px solid var(--card-border)}
      .sl-tbl td{color:var(--text);padding:9px 6px;border-bottom:1px solid var(--card-border);vertical-align:top}
      .sl-tw{overflow-x:auto}
      .sl-mono{font-family:monospace;color:var(--blue-light)}
    `;
    document.head.appendChild(st);
  }

  function mount() {
    if ($('tab-studentloc')) return;
    css();
    const nav = $('nav-analytics');
    if (nav) {
      const n = document.createElement('div');
      n.className = 'nav-item'; n.id = 'nav-studentloc';
      n.setAttribute('onclick', "switchTab('studentloc')");
      n.innerHTML = '<span class="nav-icon">📍</span> শিক্ষার্থী কোথা থেকে দেখছে';
      nav.insertAdjacentElement('afterend', n);
    }
    const ref = $('tab-analytics');
    if (!ref) return;
    const tab = document.createElement('div');
    tab.className = 'tab-page'; tab.id = 'tab-studentloc';
    tab.innerHTML = `
      <div id="sl-root">
        <div class="page-hdr" style="margin-bottom:14px;"><div>
          <h1>📍 শিক্ষার্থী কোথা থেকে দেখছে</h1>
          <p>প্রত্যেক শিক্ষার্থীর ইমেইল ধরে: কোন এলাকা থেকে, কোন ডিভাইসে, কবে শেষ সাইটে এসেছেন।</p>
        </div></div>
        <div class="sl-note">অবস্থান আসে আইপি ঠিকানা থেকে, তাই এটা <b>আনুমানিক</b>। মোবাইল ডেটায় অনেক সময় আসল জায়গার বদলে কাছের বড় শহর (যেমন ঢাকা) দেখায়। শিক্ষার্থী লগইন করা অবস্থায় সাইট দেখলে তবেই ইমেইলের সাথে জোড়া লাগে।</div>
        <div class="sl-tiles" id="sl-tiles"></div>
        <div class="sl-bar">
          <input id="sl-q" type="search" placeholder="নাম, ইমেইল, শহর বা আইপি দিয়ে খুঁজুন" aria-label="খুঁজুন">
          <div class="sl-seg" role="tablist" aria-label="কাদের দেখাবে">
            <button type="button" data-f="student" class="on">শিক্ষার্থী</button>
            <button type="button" data-f="teacher">শিক্ষক</button>
            <button type="button" data-f="all">সবাই</button>
          </div>
          <select id="sl-sort" aria-label="সাজানো">
            <option value="recent">সর্বশেষ সক্রিয় আগে</option>
            <option value="views">বেশি ভিজিট আগে</option>
            <option value="places">বেশি জায়গা আগে</option>
          </select>
          <button type="button" class="sl-btn" id="sl-refresh">↻ রিফ্রেশ</button>
        </div>
        <div class="sl-list" id="sl-list"><div class="sl-empty">⏳ লোড হচ্ছে...</div></div>
      </div>`;
    ref.insertAdjacentElement('afterend', tab);

    const modal = document.createElement('div');
    modal.id = 'sl-modal'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = '<div class="sl-box" id="sl-box"></div>';
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    document.body.appendChild(modal);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

    $('sl-q').addEventListener('input', render);
    $('sl-sort').addEventListener('change', (e) => { sortBy = e.target.value; render(); });
    $('sl-refresh').addEventListener('click', () => load(true));
    tab.querySelectorAll('.sl-seg button').forEach((b) => b.addEventListener('click', () => {
      filter = b.dataset.f;
      tab.querySelectorAll('.sl-seg button').forEach((x) => x.classList.toggle('on', x === b));
      render();
    }));

    // switchTab-এ এই ট্যাব খুললে ডেটা আনো
    const orig = window.switchTab;
    if (typeof orig === 'function' && !orig.__sl) {
      const wrapped = function (id) { const r = orig.apply(this, arguments); if (id === 'studentloc') load(false); return r; };
      wrapped.__sl = true;
      window.switchTab = wrapped;
    }
    // পুরোনো "activity" বাটনগুলো এখন নতুন বিস্তারিত দেখায়
    window.openStudentActivityModal = (email) => openDetail(email);
  }

  async function load(force) {
    if (loading) return;
    if (loaded && !force && Date.now() - lastLoad < 120000) { render(); return; }
    loading = true;
    const list = $('sl-list');
    if (list && !loaded) list.innerHTML = '<div class="sl-empty">⏳ লোড হচ্ছে...</div>';
    try {
      build(await fetchAll());
      loaded = true; lastLoad = Date.now();
      render();
    } catch (e) {
      console.error('student locations', e);
      if (list) list.innerHTML = '<div class="sl-empty">❌ ডেটা আনা যায়নি। রিফ্রেশ চাপুন, না হলে আবার লগইন করে দেখুন।</div>';
    } finally { loading = false; }
  }

  function tiles() {
    const st = people.filter((p) => p.type === 'student');
    const tracked = st.filter((p) => p.ev.length);
    const wk = Date.now() - 7 * 86400000;
    const active7 = people.filter((p) => p.last && new Date(p.last) >= wk && p.type === 'student').length;
    const teachers = people.filter((p) => p.type === 'teacher' && p.ev.length).length;
    $('sl-tiles').innerHTML = [
      [bn(tracked.length) + ' / ' + bn(st.length), 'শিক্ষার্থীর ভিজিট রেকর্ড আছে'],
      [bn(active7), 'শিক্ষার্থী গত ৭ দিনে এসেছেন'],
      [bn(teachers), 'শিক্ষক বা আবেদনকারীর রেকর্ড'],
      [bn(people.reduce((a, p) => a + p.ev.length, 0)), 'মোট রেকর্ড (সর্বশেষ ৫০০০ পর্যন্ত)']
    ].map(([b, s]) => `<div class="sl-tile"><b>${b}</b><span>${s}</span></div>`).join('');
  }

  function render() {
    if (!$('sl-list')) return;
    tiles();
    const q = lc($('sl-q') && $('sl-q').value);
    let list = people.filter((p) => filter === 'all' || p.type === filter);
    if (q) list = list.filter((p) => (p.email + ' ' + lc(p.name) + ' ' + lc(p.sid) + ' ' + p.topLocs.map((l) => lc(l.key)).join(' ') + ' ' + p.topIps.map((i) => i.key).join(' ')).includes(q));
    const tm = (p) => (p.last ? new Date(p.last).getTime() : 0);
    list.sort((a, b) => {
      if (sortBy === 'views') return b.views - a.views || tm(b) - tm(a);
      if (sortBy === 'places') return b.topLocs.length - a.topLocs.length || tm(b) - tm(a);
      return tm(b) - tm(a) || (b.joined ? 1 : 0) - (a.joined ? 1 : 0);
    });
    if (!list.length) { $('sl-list').innerHTML = `<div class="sl-empty">${q ? 'এই খোঁজে কাউকে পাওয়া যায়নি।' : 'এখনো কোনো রেকর্ড নেই।'}</div>`; return; }
    $('sl-list').innerHTML = list.map((p) => {
      const chip = p.type === 'student' ? '<span class="sl-chip student">শিক্ষার্থী</span>' : p.type === 'teacher' ? '<span class="sl-chip teacher">শিক্ষক / আবেদনকারী</span>' : '<span class="sl-chip other">অন্যান্য</span>';
      const who = `<div class="sl-who"><b>${esc(p.name || p.email)}</b>${p.name ? `<small>${esc(p.email)}</small>` : ''}${p.sid ? `<small>${esc(p.sid)}</small>` : ''}${chip}${p.blocked ? '<span class="sl-chip blocked">ব্লক করা</span>' : ''}</div>`;
      if (!p.ev.length) {
        return `<div class="sl-card">${who}<div style="grid-column:span 2"><div class="sl-v"><em>এখনো কোনো ভিজিট রেকর্ড নেই${p.joined ? ' · যোগ দিয়েছেন ' + esc(fmt(p.joined)) : ''}</em></div></div><div></div></div>`;
      }
      const L = p.topLocs[0], tot = p.topLocs.reduce((a, x) => a + x.n, 0) || 1;
      const pct = Math.round((L.n / tot) * 100);
      const D = p.topDevs[0];
      return `<div class="sl-card">
        ${who}
        <div><div class="sl-k">বেশিরভাগ সময় দেখছেন</div><div class="sl-v">📍 ${esc(L.key)} <em>(${bn(pct)}%)</em></div>
          <div class="sl-k" style="margin-top:4px">${p.topLocs.length > 1 ? 'আরও ' + bn(p.topLocs.length - 1) + 'টি জায়গা থেকে' : 'একটাই জায়গা থেকে'} · ${esc(D ? D.key : '')}</div></div>
        <div><div class="sl-k">শেষ দেখেছেন</div><div class="sl-v">${esc(ago(p.last))}</div><div class="sl-k" style="margin-top:4px">${bn(p.views)}টি পেজ ভিউ</div></div>
        <div><button type="button" class="sl-btn" data-e="${esc(p.email)}">বিস্তারিত</button></div>
      </div>`;
    }).join('');
    $('sl-list').querySelectorAll('button[data-e]').forEach((b) => b.addEventListener('click', () => openDetail(b.dataset.e)));
  }

  function rows(items, total, sub) {
    if (!items.length) return '<div class="sl-empty" style="padding:12px">রেকর্ড নেই</div>';
    return items.slice(0, 12).map((x) => {
      const pct = Math.max(3, Math.round((x.n / (total || 1)) * 100));
      return `<div class="sl-row"><div><div class="l">${esc(x.key)}</div><div class="s">${sub(x)}</div><div class="sl-meter"><i style="width:${pct}%"></i></div></div><div class="n">${bn(x.n)} বার</div></div>`;
    }).join('');
  }

  async function openDetail(email) {
    css();
    const k = lc(email);
    const modal = $('sl-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    $('sl-box').innerHTML = '<div class="sl-empty">⏳ লোড হচ্ছে...</div>';
    if (!loaded) await load(true);
    const p = people.find((x) => x.email === k);
    if (!p || !p.ev.length) { $('sl-box').innerHTML = `<div class="sl-mh"><h2>${esc((p && p.name) || email)}</h2><button class="sl-x" type="button" aria-label="বন্ধ করুন" id="sl-close">×</button></div><div class="sl-empty">এই ইমেইলে কোনো ভিজিট রেকর্ড পাওয়া যায়নি।</div>`; $('sl-close').onclick = close; return; }
    const tot = (m) => m.reduce((a, x) => a + x.n, 0);
    const recent = p.ev.filter((e) => e.event_type !== 'page_time').slice(0, 60);
    $('sl-box').innerHTML = `
      <div class="sl-mh"><div>
        <h2>${esc(p.name || p.email)}</h2>
        <div class="sl-k" style="margin-top:4px">${p.name ? esc(p.email) + ' · ' : ''}${p.type === 'student' ? 'শিক্ষার্থী' + (p.sid ? ' ' + esc(p.sid) : '') : p.type === 'teacher' ? 'শিক্ষক / আবেদনকারী' : 'অন্যান্য'}</div>
      </div><button class="sl-x" type="button" aria-label="বন্ধ করুন" id="sl-close">×</button></div>
      <div class="sl-tiles">
        <div class="sl-tile"><b style="font-size:19px">${esc(ago(p.last))}</b><span>শেষ দেখা · ${esc(fmt(p.last))}</span></div>
        <div class="sl-tile"><b>${bn(p.views)}</b><span>পেজ ভিউ</span></div>
        <div class="sl-tile"><b>${bn(p.topLocs.length)}</b><span>আলাদা জায়গা</span></div>
        <div class="sl-tile"><b style="font-size:19px">${esc(dur(p.secs))}</b><span>সাইটে মোট সময়</span></div>
      </div>
      <div class="sl-k">প্রথম রেকর্ড: ${esc(fmt(p.first))}${p.joined ? ' · অ্যাকাউন্ট খুলেছেন: ' + esc(fmt(p.joined)) : ''}</div>
      <div class="sl-sec"><h3>📍 কোথা থেকে দেখেছেন</h3>${rows(p.topLocs, tot(p.topLocs), (x) => 'শেষ: ' + esc(fmt(x.last)) + ' · প্রথম: ' + esc(fmt(x.first)))}</div>
      <div class="sl-sec"><h3>📱 কোন ডিভাইসে</h3>${rows(p.topDevs, tot(p.topDevs), (x) => 'শেষ: ' + esc(fmt(x.last)))}</div>
      <div class="sl-sec"><h3>🌐 আইপি ঠিকানা</h3>${rows(p.topIps, tot(p.topIps), (x) => esc(x.extra || '') + ' · শেষ: ' + esc(fmt(x.last)))}</div>
      <div class="sl-sec"><h3>🚀 কোথা থেকে সাইটে এসেছেন</h3>${rows(p.topSrcs, tot(p.topSrcs), (x) => 'শেষ: ' + esc(fmt(x.last)))}</div>
      <div class="sl-sec"><h3>🕒 সাম্প্রতিক ভিজিট</h3><div class="sl-tw"><table class="sl-tbl">
        <thead><tr><th>সময়</th><th>পেজ</th><th>অবস্থান</th><th>ডিভাইস</th><th>আইপি</th></tr></thead>
        <tbody>${recent.map((e) => `<tr><td>${esc(fmt(e.created_at))}</td><td>${esc(PAGE[e.page] || e.page || '—')}</td><td>${esc(locOf(e))}</td><td>${esc(devOf(e))}</td><td class="sl-mono">${esc(unknown(e.ip_address) ? '—' : e.ip_address)}</td></tr>`).join('')}</tbody>
      </table></div><div class="sl-k" style="margin-top:8px">সর্বশেষ ${bn(recent.length)}টি দেখানো হচ্ছে।</div></div>`;
    $('sl-close').onclick = close;
  }
  function close() { const m = $('sl-modal'); if (m) m.style.display = 'none'; }

  window.SL = { load, openDetail, _build: build, _people: () => people };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
