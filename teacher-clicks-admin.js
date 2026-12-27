// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — "শিক্ষকের WhatsApp ক্লিক"
// কোন শিক্ষকের WhatsApp বাটনে কোন দিনে কতজন চাপ দিয়েছেন, কে চাপ দিয়েছেন,
// আর একই জন বারবার নাকি আলাদা মানুষ (অ্যাকাউন্ট, ডিভাইস ও আইপি মিলিয়ে)।
// ডেটা আসে admin_teacher_contact_clicks থেকে, শুধু অ্যাডমিন পাসওয়ার্ড দিয়ে। কিছু বদলানো হয় না।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const MON = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const DAY = 86400000;

  let raw = { teachers: [], clicks: [] }, loaded = false, loading = false, lastLoad = 0;
  let period = '7', withOwn = false;

  // ── বাংলাদেশ সময়ের দিন ──
  const dayOf = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const dayName = (d) => { const p = d.split('-').map(Number); return bn(p[2]) + ' ' + MON[p[1] - 1]; };
  const timeOf = (t) => new Date(t).toLocaleTimeString('bn-BD', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit' });
  function dayLabel(d) {
    const today = dayOf(Date.now());
    return d === today ? 'আজ, ' + dayName(d) : d === addDays(today, -1) ? 'গতকাল, ' + dayName(d) : dayName(d);
  }
  function device(ua) {
    ua = String(ua || ''); if (!ua) return 'ডিভাইস জানা যায়নি';
    const kind = /iPad|Tablet/i.test(ua) ? 'ট্যাবলেট' : /Mobi|Android|iPhone/i.test(ua) ? 'ফোন' : 'কম্পিউটার';
    const os = /iPhone|iPad/i.test(ua) ? 'iOS' : /Android/i.test(ua) ? 'Android' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : '';
    return kind + (os ? ' · ' + os : '');
  }

  // ── কে কে, তা ঠিক করা: আগে অ্যাকাউন্ট, না থাকলে ডিভাইসের চিহ্ন, তাও না থাকলে আইপি ──
  function prepare(data) {
    const clicks = (data.clicks || []).map((c) => Object.assign({}, c, { day: dayOf(c.at) }));
    const mailOf = new Map();                         // ডিভাইস → একটাই অ্যাকাউন্ট হলে সেই অ্যাকাউন্ট
    clicks.forEach((c) => { if (c.visitor && c.email) { if (!mailOf.has(c.visitor)) mailOf.set(c.visitor, new Set()); mailOf.get(c.visitor).add(c.email); } });
    clicks.forEach((c) => {
      const m = mailOf.get(c.visitor);
      c.who = c.email ? 'e:' + c.email : m && m.size === 1 ? 'e:' + [...m][0] : c.visitor ? 'v:' + c.visitor : c.ip ? 'i:' + c.ip : 'c:' + c.id;
    });
    const byIp = new Map(), byDev = new Map();
    const put = (map, k, w) => { if (!k) return; if (!map.has(k)) map.set(k, new Set()); map.get(k).add(w); };
    clicks.forEach((c) => { put(byIp, c.ip, c.who); put(byDev, c.visitor, c.who); });
    clicks.forEach((c) => {
      c.sharedDev = !!c.visitor && byDev.get(c.visitor).size > 1;
      c.sharedIp = !c.sharedDev && !!c.ip && byIp.get(c.ip).size > 1;
    });
    return { teachers: data.teachers || [], clicks };
  }

  const uniq = (list, f) => new Set(list.map(f)).size;
  function range(clicks) {
    const today = dayOf(Date.now());
    if (period === 'all') { const first = clicks.reduce((a, c) => (c.day < a ? c.day : a), today); return { from: first, to: today }; }
    return { from: addDays(today, -(Number(period) - 1)), to: today };
  }

  // একই জন নাকি আলাদা মানুষ, এক কথায়
  function verdict(list) {
    const n = uniq(list, (c) => c.who), per = new Map();
    list.forEach((c) => per.set(c.who, (per.get(c.who) || 0) + 1));
    const rep = [...per.values()].filter((x) => x > 1);
    const dev = list.some((c) => c.sharedDev);
    if (n === 1) return list.length > 1 ? { t: 'একজনই ' + bn(list.length) + ' বার চেপেছেন', c: 'warn' } : { t: 'একজন, একবার', c: '' };
    if (dev) return { t: 'একই ডিভাইসে একাধিক অ্যাকাউন্ট আছে, মিলিয়ে দেখুন', c: 'warn' };
    return rep.length ? { t: bn(n) + ' জন আলাদা মানুষ, ' + bn(rep.length) + ' জন একাধিকবার', c: 'good' } : { t: bn(n) + ' জনই আলাদা মানুষ', c: 'good' };
  }

  function css() {
    if ($('tw-css')) return;
    const st = document.createElement('style'); st.id = 'tw-css';
    st.textContent = `
      #tw-root{max-width:1000px}
      .tw-note{background:rgba(58,134,200,.12);border:1px solid rgba(58,134,200,.35);color:#cfe3f7;border-radius:14px;padding:12px 14px;font-size:14px;line-height:1.7;margin-bottom:16px}
      .tw-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}
      .tw-seg{display:inline-flex;flex-wrap:wrap;background:#0b1424;border:1px solid var(--card-border);border-radius:12px;padding:3px}
      .tw-seg button{min-height:40px;padding:6px 14px;border:0;border-radius:9px;background:none;color:var(--text-muted);font:inherit;font-weight:700;font-size:14px;cursor:pointer}
      .tw-seg button.on{background:var(--blue);color:#fff}
      .tw-btn{min-height:44px;padding:8px 16px;border-radius:12px;border:1px solid var(--card-border);background:#13213a;color:#fff;font:inherit;font-weight:700;font-size:14px;cursor:pointer}
      .tw-own{display:flex;gap:8px;align-items:center;min-height:44px;font-size:14px;color:var(--text-muted);cursor:pointer}
      .tw-own input{width:18px;height:18px}
      .tw-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:16px}
      .tw-tile{background:var(--card-bg);border:1px solid var(--card-border);border-radius:14px;padding:14px}
      .tw-tile b{display:block;font-size:26px;font-weight:900;color:#fff;line-height:1.15}
      .tw-tile span{font-size:13px;color:var(--text-muted)}
      .tw-card{background:var(--card-bg);border:1px solid var(--card-border);border-radius:16px;padding:16px;margin-bottom:12px}
      .tw-top{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start}
      .tw-top h3{margin:0;font-size:16.5px;color:#fff}
      .tw-num{font-size:14px;color:var(--text)} .tw-num b{font-size:20px;color:#fff}
      .tw-chip{display:inline-block;font-size:12.5px;font-weight:700;border-radius:20px;padding:3px 10px;margin:6px 6px 0 0;background:rgba(148,163,184,.15);color:#cbd5e1}
      .tw-chip.good{background:rgba(16,185,129,.15);color:#34d399}
      .tw-chip.warn{background:rgba(245,158,11,.16);color:#fbbf24}
      .tw-plot{margin-top:14px}
      .tw-cols{display:flex;align-items:flex-end;height:64px;border-bottom:1px solid rgba(255,255,255,.16)}
      .tw-col{flex:1 1 0;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px;padding:0 1px;border:0;background:none;font:inherit;cursor:pointer;color:#fff;font-size:12px;font-weight:700;line-height:1}
      .tw-col i{display:block;width:100%;max-width:22px;background:#3a86c8;border-radius:4px 4px 0 0}
      .tw-col:hover i,.tw-col:focus-visible i{background:#6cabe0}
      .tw-col:focus-visible{outline:2px solid #6cabe0;outline-offset:-2px;border-radius:6px}
      .tw-ax{display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-top:5px}
      .tw-read{font-size:13px;color:var(--text);margin-top:4px;min-height:20px}
      .tw-card details{margin-top:10px;border-top:1px solid var(--card-border);padding-top:4px}
      .tw-card summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700;font-size:14.5px;color:var(--blue-light)}
      .tw-day{margin:6px 0 4px;font-weight:800;color:var(--gold-light);font-size:14px}
      .tw-p{padding:10px 0;border-bottom:1px solid var(--card-border);font-size:14px;line-height:1.6}
      .tw-p:last-child{border-bottom:0}
      .tw-p b{color:#fff} .tw-p small{display:block;color:var(--text-muted);font-size:13px;overflow-wrap:anywhere}
      .tw-ip{font-family:monospace;color:var(--blue-light);overflow-wrap:anywhere}
      .tw-empty{color:var(--text-muted);text-align:center;padding:26px 10px;font-size:14.5px;line-height:1.7}
      .tw-zero{color:var(--text-muted);font-size:14px;line-height:1.8;margin-top:6px}
      @media(max-width:560px){.tw-tile{padding:12px 10px}.tw-tile b{font-size:22px}.tw-tile span{font-size:12.5px}}
    `;
    document.head.appendChild(st);
  }

  function mount() {
    if ($('tab-teacherclicks')) return;
    const ref = $('tab-teachers'); if (!ref) return;
    css();
    const nav = $('nav-teachers');
    if (nav) {
      const n = document.createElement('div');
      n.className = 'nav-item'; n.id = 'nav-teacherclicks';
      n.setAttribute('onclick', "switchTab('teacherclicks')");
      n.innerHTML = '<span class="nav-icon">📲</span> শিক্ষকের WhatsApp ক্লিক';
      nav.insertAdjacentElement('afterend', n);
    }
    const tab = document.createElement('div');
    tab.className = 'tab-page'; tab.id = 'tab-teacherclicks';
    tab.innerHTML = `<div id="tw-root">
      <div class="page-hdr" style="margin-bottom:14px"><div><h1>📲 শিক্ষকের WhatsApp ক্লিক</h1>
        <p>কোন শিক্ষকের WhatsApp-এ কোন দিন কতজন চাপ দিয়েছেন, আর তাঁরা কারা।</p></div></div>
      <div class="tw-note">চাপ দেওয়া মানে WhatsApp খুলেছে। মেসেজ পাঠিয়েছেন কিনা, সেটা এখান থেকে জানা যায় না।<br>একই জন কিনা, তা আগে অ্যাকাউন্ট আর ডিভাইস দিয়ে মেলানো হয়। আইপি শুধু পাশে দেখানো, কারণ মোবাইল ডেটায় অনেকের আইপি একই হতে পারে।</div>
      <div class="tw-bar">
        <div class="tw-seg" id="tw-seg" aria-label="কত দিনের হিসাব">
          <button type="button" data-p="1">আজ</button><button type="button" data-p="7" class="on">৭ দিন</button><button type="button" data-p="30">৩০ দিন</button><button type="button" data-p="all">শুরু থেকে</button>
        </div>
        <label class="tw-own"><input type="checkbox" id="tw-own"> আমার নিজের ক্লিকও ধরুন</label>
        <button type="button" class="tw-btn" id="tw-refresh">↻ রিফ্রেশ</button>
      </div>
      <div class="tw-tiles" id="tw-tiles"></div>
      <div id="tw-list"><div class="tw-empty">⏳ লোড হচ্ছে...</div></div>
    </div>`;
    ref.insertAdjacentElement('afterend', tab);

    $('tw-seg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      period = b.dataset.p;
      $('tw-seg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      if (loaded) render();
    }));
    $('tw-own').addEventListener('change', (e) => { withOwn = e.target.checked; if (loaded) render(); });
    $('tw-refresh').addEventListener('click', () => load(true));
    // কোনো দিনের দাগে চাপ বা মাউস দিলে নিচে সেই দিনের হিসাব
    const show = (e) => { const b = e.target.closest && e.target.closest('.tw-col'); if (b) b.closest('.tw-plot').querySelector('.tw-read').textContent = b.getAttribute('aria-label'); };
    ['click', 'mouseover', 'focusin'].forEach((ev) => $('tw-list').addEventListener(ev, show));

    const orig = window.switchTab;
    if (typeof orig === 'function') {
      window.switchTab = function (id) { const r = orig.apply(this, arguments); if (id === 'teacherclicks') load(false); return r; };
      if (orig.__sl) window.switchTab.__sl = true;
    }
  }

  async function load(force) {
    if (loading) return;
    if (loaded && !force && Date.now() - lastLoad < 60000) { render(); return; }
    loading = true;
    try {
      const c = client();
      if (!c || !pwd()) throw new Error('login');
      const { data, error } = await c.rpc('admin_teacher_contact_clicks', { pass_code: pwd() });
      if (error) throw error;
      raw = prepare(typeof data === 'string' ? JSON.parse(data) : data || {});
      loaded = true; lastLoad = Date.now();
      render();
    } catch (e) {
      console.error('teacher clicks', e);
      loaded = false; $('tw-tiles').innerHTML = '';
      $('tw-list').innerHTML = '<div class="tw-empty">ডেটা আনা যায়নি। রিফ্রেশ চাপুন, না হলে আবার লগইন করে দেখুন।</div>';
    } finally { loading = false; }
  }

  function plot(list, r) {
    let from = r.from;
    if (from === r.to) return '';
    if (from < addDays(r.to, -29)) from = addDays(r.to, -29);
    const days = []; for (let d = from; d <= r.to; d = addDays(d, 1)) days.push(d);
    const vals = days.map((d) => { const x = list.filter((c) => c.day === d); return { d, p: uniq(x, (c) => c.who), n: x.length }; });
    const max = Math.max(1, ...vals.map((v) => v.p));
    return `<div class="tw-plot"><div style="font-size:13px;color:var(--text-muted);margin-bottom:4px">প্রতিদিন কতজন${r.from < from ? ' (শেষ ৩০ দিন)' : ''}</div>
      <div class="tw-cols">${vals.map((v) => `<button type="button" class="tw-col" aria-label="${esc(dayLabel(v.d))}: ${v.p ? bn(v.p) + ' জন, ' + bn(v.n) + ' ক্লিক' : 'কেউ চাপেননি'}">${v.p ? bn(v.p) + `<i style="height:${Math.round(v.p / max * 44)}px"></i>` : ''}</button>`).join('')}</div>
      <div class="tw-ax"><span>${esc(dayName(from))}</span><span>আজ</span></div><div class="tw-read" aria-live="polite"></div></div>`;
  }

  // এক দিনে একজন: এক সারি
  function personRow(cs, all) {
    const c = cs.find((x) => x.email) || cs[0];
    const name = c.name || (c.email ? c.email : 'নাম জানা যায়নি');
    const tags = [];
    if (c.is_owner) tags.push('<span class="tw-chip">আপনার নিজের ডিভাইস</span>');
    if (c.is_self) tags.push('<span class="tw-chip warn">শিক্ষক নিজেই চেপেছেন</span>');
    else if (c.is_teacher) tags.push('<span class="tw-chip">শিক্ষক / আবেদনকারী</span>');
    if (cs.length > 1) tags.push(`<span class="tw-chip warn">এই দিনে ${bn(cs.length)} বার</span>`);
    const total = all.filter((x) => x.who === c.who && x.teacher_id === c.teacher_id).length;
    if (total > cs.length) tags.push(`<span class="tw-chip">এই শিক্ষকে মোট ${bn(total)} বার</span>`);
    const others = new Set(all.filter((x) => x.who === c.who && x.teacher_id !== c.teacher_id).map((x) => x.teacher_id)).size;
    if (others) tags.push(`<span class="tw-chip">আরও ${bn(others)} জন শিক্ষকেও চেপেছেন</span>`);
    if (cs.some((x) => x.sharedDev)) tags.push('<span class="tw-chip warn">একই ডিভাইসে আরেক অ্যাকাউন্ট, একই ব্যক্তি হতে পারেন</span>');
    else if (cs.some((x) => x.sharedIp)) tags.push('<span class="tw-chip">এই আইপি থেকে আরেকজনও চেপেছেন</span>');
    const ips = [...new Set(cs.map((x) => x.ip).filter(Boolean))];
    const times = cs.map((x) => timeOf(x.at)).reverse().join(', ');
    return `<div class="tw-p"><b>${esc(name)}</b>${c.name && c.email ? `<small>${esc(c.email)}</small>` : ''}
      <small>${esc(times)} · ${esc(device(c.ua))}${c.city ? ' · ' + esc(c.city) + ' (আনুমানিক)' : ''}</small>
      <small>আইপি: <span class="tw-ip">${ips.length ? ips.map(esc).join(', ') : '—'}</span></small>
      ${c.email && !cs.some((x) => x.verified) ? '<small>নামটা একই ডিভাইসের ওই সময়ের লগইন দেখে মেলানো</small>' : ''}${tags.join('')}</div>`;
  }

  function render() {
    const pool = raw.clicks.filter((c) => withOwn || !c.is_owner);
    const r = range(pool), today = dayOf(Date.now());
    const list = pool.filter((c) => c.day >= r.from && c.day <= r.to);
    const own = raw.clicks.filter((c) => c.is_owner && c.day >= (period === 'all' ? '0000' : r.from)).length;
    const td = pool.filter((c) => c.day === today);
    $('tw-tiles').innerHTML = [
      [bn(uniq(td, (c) => c.who)) + ' জন', 'আজ চেপেছেন'],
      [bn(uniq(list, (c) => c.who)) + ' জন', 'এই সময়ে আলাদা মানুষ'],
      [bn(list.length), 'এই সময়ে মোট ক্লিক']
    ].map(([b, s]) => `<div class="tw-tile"><b>${b}</b><span>${s}</span></div>`).join('');

    const groups = new Map();
    list.forEach((c) => { if (!groups.has(c.teacher_id)) groups.set(c.teacher_id, []); groups.get(c.teacher_id).push(c); });
    const cards = [...groups.entries()].map(([id, cs]) => ({ id, cs, n: uniq(cs, (c) => c.who) }))
      .sort((a, b) => b.n - a.n || b.cs.length - a.cs.length || String(b.cs[0].at).localeCompare(String(a.cs[0].at)));
    const open = new Set([...document.querySelectorAll('#tw-list details[open]')].map((d) => d.dataset.t));
    const html = cards.map(({ id, cs, n }) => {
      const v = verdict(cs), tch = uniq(cs.filter((c) => c.is_teacher), (c) => c.who);
      const days = [...new Set(cs.map((c) => c.day))].sort().reverse();
      const body = days.map((d) => {
        const dc = cs.filter((c) => c.day === d), ppl = [...new Set(dc.map((c) => c.who))];
        return `<div class="tw-day">${esc(dayLabel(d))}: ${bn(ppl.length)} জন, ${bn(dc.length)} ক্লিক</div>` + ppl.map((w) => personRow(dc.filter((c) => c.who === w), pool)).join('');
      }).join('');
      return `<div class="tw-card"><div class="tw-top"><div><h3>${esc(cs[0].teacher_name || 'শিক্ষক #' + id)}</h3>
          <span class="tw-chip ${v.c}">${esc(v.t)}</span>${tch ? `<span class="tw-chip">এর মধ্যে ${bn(tch)} জন শিক্ষক বা আবেদনকারী</span>` : ''}</div>
          <div class="tw-num"><b>${bn(n)}</b> জন · ${bn(cs.length)} ক্লিক</div></div>
        ${plot(cs, r)}
        <details data-t="${esc(id)}"${open.has(String(id)) ? ' open' : ''}><summary>কে কে চেপেছেন, দিন ধরে দেখুন</summary>${body}</details></div>`;
    }).join('');
    const zero = raw.teachers.filter((t) => !groups.has(t.id)).map((t) => esc(t.name));
    $('tw-list').innerHTML = (html || '<div class="tw-empty">এই সময়ে কোনো শিক্ষকের WhatsApp-এ কেউ চাপেননি।</div>')
      + (zero.length ? `<div class="tw-zero"><b style="color:var(--text)">এই সময়ে ক্লিক পড়েনি (${bn(zero.length)} জন শিক্ষক):</b> ${zero.join(', ')}</div>` : '')
      + (own && !withOwn ? `<div class="tw-zero">আপনার নিজের ডিভাইসের ${bn(own)}টি ক্লিক গোনায় ধরা হয়নি।</div>` : '');
  }

  window.TW = { load, _prepare: prepare };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
