// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — শিক্ষকের অনুরোধ (লুকানো/চালু/মুছে ফেলা/ফিরিয়ে আনা),
// মাসিক মেইনটেইন ফি ও "এ মাসে কয়জন নতুন শিক্ষার্থী"
// "শিক্ষক লগইন ও এডিট" ট্যাবের উপরে কার্ড যোগ করে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  // ফ্রি সময়ের নিয়ম: যে মাসে যোগ দিয়েছেন সেই মাসের বাকি দিন + পুরো ৩ মাস ফ্রি,
  // যোগদানের মাসের ৪ মাস পরের ১ তারিখ থেকে ফি (বাংলাদেশ সময়)। ডাটাবেসের teacher_dashboard-এর একই নিয়ম।
  function firstPaidDay(ts) {
    const p = new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).split('-').map(Number);
    let y = p[0], m = p[1] + 4; if (m > 12) { y += 1; m -= 12; }
    return new Date(y + '-' + String(m).padStart(2, '0') + '-01');
  }

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const monthName = (d) => { const x = new Date(d); return MONTHS[x.getMonth()] + ' ' + bn(x.getFullYear()); };
  const fmt = (s) => { try { return new Date(s).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return s; } };
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01';

  async function call(fn, args) {
    const c = client();
    if (!c || !pwd()) throw new Error('আগে ড্যাশবোর্ডে লগইন করুন।');
    const { data, error } = await c.rpc(fn, Object.assign({ pass_code: pwd() }, args || {}));
    if (error) throw new Error(error.message || 'সমস্যা হয়েছে');
    return data;
  }

  const card = (id, title, sub) => `<div class="card" style="margin-bottom:18px;"><h3 style="margin:0 0 6px;font-size:16px;">${title} <span id="${id}-badge" style="display:none;background:var(--red,#ef4444);color:#fff;border-radius:999px;padding:1px 8px;font-size:12px;margin-left:4px;"></span></h3><p style="font-size:12px;color:var(--text-muted);margin:0 0 12px;">${sub}</p><div id="${id}"></div></div>`;

  function mount() {
    const tab = $('tab-teacherlogins');
    if (!tab || $('tr-req')) return;
    const hdr = tab.querySelector('.page-hdr');
    const wrap = document.createElement('div');
    wrap.innerHTML =
      card('tr-req', 'শিক্ষকের অনুরোধ (লুকানো / চালু / মুছে ফেলা)', 'মুছে ফেলার অনুরোধে প্রোফাইল সাথে সাথে লুকিয়ে যায়। শিক্ষক ৩০ দিনের মধ্যে ফিরিয়ে আনতে পারেন। ৩০ দিন পার হলে এখানে লেখা আসবে, তখন আপনি সিদ্ধান্ত নেবেন।') +
      card('tr-fee', 'মাসিক মেইনটেইন ফি', 'শিক্ষক বিকাশ/নগদের TrxID দিলে এখানে আসবে। অ্যাপে মিলিয়ে অনুমোদন দিন। নগদ টাকা পেলে নিচ থেকে নিজে চিহ্ন দিন।') +
      card('tr-mon', 'এ মাসে GIC থেকে নতুন শিক্ষার্থী (শিক্ষকের জানানো)', 'শিক্ষক মাসে একবার জানান। সঠিক মনে হলে নিশ্চিত করুন, তখন শিক্ষকের পাতায় গোনা হবে।');
    hdr.parentNode.insertBefore(wrap, hdr.nextSibling);
  }

  const kindName = { hide: 'প্রোফাইল লুকাতে চান', unhide: 'প্রোফাইল আবার চালু করতে চান', delete: 'প্রোফাইল মুছে ফেলতে চান', restore: 'প্রোফাইল ফিরিয়ে আনতে চান' };
  let reqs = [];
  async function loadReq() {
    const box = $('tr-req'); if (!box) return;
    try {
      reqs = (await call('admin_teacher_requests')) || [];
      const open = reqs.filter((r) => r.status === 'pending');
      badge('tr-req', open.length);
      const old = reqs.filter((r) => r.kind === 'delete' && r.status === 'pending' && r.deleted_at && (Date.now() - new Date(r.deleted_at).getTime()) > 30 * 86400000);
      if (!reqs.length) { box.innerHTML = '<p style="color:var(--text-muted)">কোনো অনুরোধ নেই।</p>'; return; }
      box.innerHTML = reqs.slice(0, 40).map((r) => {
        const over = old.includes(r);
        return `<div style="border:1px solid var(--card-border);border-radius:14px;padding:12px 14px;margin-bottom:10px;background:rgba(255,255,255,.02)">
          <div style="font-weight:700;">${esc(r.teacher_name)} — ${esc(kindName[r.kind] || r.kind)}</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">${esc(fmt(r.created_at))}${r.reason ? ' · কারণ: ' + esc(r.reason) : ''}${r.status !== 'pending' ? ' · ' + (r.status === 'approved' ? 'অনুমোদিত' : 'বাতিল') : ''}</div>
          ${over ? '<div style="margin-top:6px;color:#f59e0b;font-size:13px;font-weight:700;">৩০ দিন পার হয়েছে। চাইলে "অনুমোদন" দিয়ে চূড়ান্ত করুন (প্রোফাইল লুকানোই থাকবে, কোনো তথ্য মোছা হবে না)।</div>' : ''}
          ${r.status === 'pending' ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <button class="btn btn-green btn-sm" onclick="TR.review(${r.id}, true)">অনুমোদন</button>
            <button class="btn btn-red btn-sm" onclick="TR.review(${r.id}, false)">${r.kind === 'delete' ? 'বাতিল (প্রোফাইল আবার চালু হবে)' : 'বাতিল'}</button></div>` : ''}
        </div>`;
      }).join('');
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }

  let feeData = { fees: [], teachers: [], monthly: [] };
  async function loadFees() {
    const box = $('tr-fee'), mon = $('tr-mon'); if (!box) return;
    try {
      feeData = (await call('admin_teacher_fees')) || feeData;
      const pending = feeData.fees.filter((f) => f.status === 'pending');
      badge('tr-fee', pending.length);
      const now = new Date();
      const thisMonth = ymd(now);
      const active = feeData.teachers.filter((t) => t.is_active && !t.deleted_at);
      // কার কত মাস বাকি
      const dueRows = active.map((t) => {
        const start = t.fee_free_until ? new Date(t.fee_free_until) : firstPaidDay(t.created_at);
        const months = [];
        for (let x = new Date(start.getFullYear(), start.getMonth(), 1); x <= now; x = new Date(x.getFullYear(), x.getMonth() + 1, 1)) months.push(ymd(x));
        const paid = feeData.fees.filter((f) => f.teacher_id === t.id && f.status !== 'rejected').map((f) => String(f.month).slice(0, 7));
        const due = months.filter((m) => !paid.includes(m.slice(0, 7)));
        return { t, due, free: start > now, start };
      });
      box.innerHTML =
        (pending.length ? '<div style="font-weight:700;margin-bottom:6px;">যাচাইয়ের অপেক্ষায়</div>' + pending.map((f) => `
          <div style="border:1px solid var(--card-border);border-radius:12px;padding:10px 12px;margin-bottom:8px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;">
            <div><b>${esc(f.teacher_name)}</b> · ${esc(monthName(f.month))} · ৳${esc(f.amount)}<br><span style="font-size:12.5px;color:var(--text-muted)">${f.method === 'nagad' ? 'নগদ' : 'বিকাশ'} · TrxID: <b style="color:var(--gold-light)">${esc(f.trx_id)}</b></span></div>
            <div style="display:flex;gap:8px;"><button class="btn btn-green btn-sm" onclick="TR.fee(${f.id}, true)">পেয়েছি</button><button class="btn btn-red btn-sm" onclick="TR.fee(${f.id}, false)">পাইনি</button></div>
          </div>`).join('') : '<p style="color:var(--text-muted);font-size:13px;">যাচাইয়ের অপেক্ষায় কোনো ফি নেই।</p>') +
        '<div style="font-weight:700;margin:14px 0 6px;">শিক্ষকভিত্তিক হিসাব</div>' +
        dueRows.map((x) => `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--card-border);padding:8px 0;font-size:13.5px;">
            <span>${esc(x.t.name)}</span>
            <span>${x.free ? `<span style="color:#818cf8">ফ্রি · ${esc(monthName(x.start))} থেকে ফি</span>` : x.due.length ? `<span style="color:#ef4444;font-weight:700">বাকি ${bn(x.due.length)} মাস</span> <button class="btn btn-gold btn-sm" style="margin-left:6px" onclick="TR.cash(${x.t.id}, '${x.due[0]}')">নগদ পেয়েছি (${esc(monthName(x.due[0]))})</button>` : '<span style="color:#10b981">সব পরিশোধিত</span>'}</span>
          </div>`).join('');

      if (mon) {
        const list = feeData.monthly || [];
        const unconf = list.filter((m) => !m.confirmed);
        badge('tr-mon', unconf.length);
        mon.innerHTML = list.length ? list.slice(0, 40).map((m) => `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--card-border);padding:8px 0;font-size:13.5px;">
            <span><b>${esc(m.teacher_name)}</b> · ${esc(monthName(m.month))}: <b>${bn(m.new_students)} জন</b></span>
            ${m.confirmed ? '<span style="color:#10b981">নিশ্চিত</span>' : `<button class="btn btn-green btn-sm" onclick="TR.confirm(${m.id})">নিশ্চিত করুন</button>`}
          </div>`).join('') : '<p style="color:var(--text-muted);font-size:13px;">এখনো কেউ জানাননি।</p>';
      }
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }


  // ── শিক্ষকদের প্রতি আগ্রহ (প্রোফাইল দেখা ও যোগাযোগে চাপ) — "শিক্ষক ব্যবস্থাপনা" ট্যাবে ──
  async function loadInterest() {
    const tab = $('tab-teachers'); if (!tab) return;
    let box = $('tr-int');
    if (!box) {
      const hdr = tab.querySelector('.page-hdr');
      const w = document.createElement('div');
      w.innerHTML = card('tr-int', 'শিক্ষকদের প্রতি আগ্রহ', 'কতজন প্রোফাইল দেখেছেন (একই মানুষ একবার গোনা) আর কতবার যোগাযোগে চাপ পড়েছে। কে কোন দিন চেপেছেন, তা মেনুর "শিক্ষকের WhatsApp ক্লিক"-এ দেখুন। হার কম হলে প্রোফাইলের ছবি, পরিচিতি ও ফি পরিষ্কার করার পরামর্শ দিন।');
      if (hdr) hdr.parentNode.insertBefore(w, hdr.nextSibling); else tab.prepend(w);
      box = $('tr-int');
    }
    try {
      const list = (await call('admin_teacher_interest')) || [];
      if (!list.length) { box.innerHTML = '<p style="color:var(--text-muted)">এখনো কোনো হিসাব নেই।</p>'; return; }
      box.innerHTML = `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:520px">
        <thead><tr style="text-align:left;color:var(--text-muted)"><th style="padding:8px 6px">শিক্ষক</th><th>দেখা (৭ দিন)</th><th>দেখা (৩০ দিন)</th><th>মোট দেখা</th><th>যোগাযোগ (৩০ দিন)</th><th>হার</th></tr></thead>
        <tbody>${list.map((t) => {
          const rate = t.views_30 ? Math.round(t.contacts_30 / t.views_30 * 100) : 0;
          const low = t.views_30 >= 10 && rate < 5;
          return `<tr style="border-top:1px solid var(--card-border)"><td style="padding:9px 6px;font-weight:700">${esc(t.name)}${low ? '<div style="font-weight:400;font-size:12px;color:#f59e0b">দেখছেন কিন্তু কম যোগাযোগ, প্রোফাইল ঠিক করার পরামর্শ দিন</div>' : ''}</td><td>${bn(t.views_7)}</td><td>${bn(t.views_30)}</td><td>${bn(t.views_all)}</td><td>${bn(t.contacts_30)}</td><td style="font-weight:700;color:${rate >= 10 ? '#10b981' : rate >= 5 ? 'var(--gold-light)' : 'var(--text-muted)'}">${bn(rate)}%</td></tr>`;
        }).join('')}</tbody></table></div>`;
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }


  // ── কোর্সের রিভিউ অনুমোদন — "রিভিউ ম্যানেজার" ট্যাবে ──
  async function loadCourseReviews() {
    const tab = $('tab-reviews'); if (!tab) return;
    let box = $('tr-crev');
    if (!box) {
      const hdr = tab.querySelector('.page-hdr');
      const w = document.createElement('div');
      w.innerHTML = card('tr-crev', 'কোর্সের রিভিউ', 'শুধু পুরো কোর্স শেষ করা শিক্ষার্থী রিভিউ দিতে পারেন। আপনি অনুমোদন দিলেই ওয়েবসাইটে দেখা যাবে।');
      if (hdr) hdr.parentNode.insertBefore(w, hdr.nextSibling); else tab.prepend(w);
      box = $('tr-crev');
    }
    try {
      const list = (await call('admin_course_reviews')) || [];
      badge('tr-crev', list.filter((r) => !r.approved).length);
      if (!list.length) { box.innerHTML = '<p style="color:var(--text-muted)">এখনো কোনো রিভিউ নেই।</p>'; return; }
      box.innerHTML = list.slice(0, 60).map((r) => `<div style="border:1px solid var(--card-border);border-radius:12px;padding:10px 12px;margin-bottom:8px;">
          <div style="font-weight:700">${esc(r.course_title)} · ${'★'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}</div>
          <div style="font-size:13.5px;margin:4px 0">${esc(r.message)}</div>
          <div style="font-size:12px;color:var(--text-muted)">${esc(r.name)}${r.student_email ? ' · ' + esc(r.student_email) : ''} · ${esc(fmt(r.created_at))} · ${r.approved ? '<span style="color:#10b981">ওয়েবসাইটে দেখা যাচ্ছে</span>' : '<span style="color:#f59e0b">অনুমোদনের অপেক্ষায়</span>'}</div>
          <div style="display:flex;gap:8px;margin-top:8px">${r.approved ? '' : `<button class="btn btn-green btn-sm" onclick="TR.crev(${r.id}, true)">অনুমোদন</button>`}<button class="btn btn-red btn-sm" onclick="TR.crev(${r.id}, false)">মুছে ফেলুন</button></div>
        </div>`).join('');
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }


  // ── শিক্ষকের সনদ: কোনটা প্রোফাইলে দেখাবে — "শিক্ষক ব্যবস্থাপনা" ট্যাবে ──
  let certTeachers = [];
  async function mountCerts() {
    const tab = $('tab-teachers'); if (!tab || $('tr-cert')) return;
    const anchor = $('tr-int') ? $('tr-int').closest('.card') : tab.querySelector('.page-hdr');
    const w = document.createElement('div');
    w.innerHTML = card('tr-cert', 'শিক্ষকের সনদ', 'কোন সনদ শিক্ষকের প্রোফাইলে অভিভাবকরা দেখবেন, তা এখান থেকে ঠিক করুন। অপরিষ্কার হলে "দেখাবেন না" রাখুন। সনদ মুছে যায় না, শুধু লুকানো থাকে। শিক্ষক নিজে "দেখাতে রাজি নই" বেছে নিলে কোনো সনদই প্রোফাইলে দেখাবে না।');
    anchor.parentNode.insertBefore(w, anchor.nextSibling);
    try { certTeachers = ((await call('admin_teacher_fees')) || {}).teachers || []; } catch (e) {}
    $('tr-cert').innerHTML = `<select id="tr-cert-t" class="filter-sel" style="min-width:240px" onchange="TR.loadCerts()"><option value="">শিক্ষক বেছে নিন</option>${certTeachers.filter((t) => !t.deleted_at).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><div id="tr-cert-list" style="margin-top:12px"></div>`;
  }
  async function loadCerts() {
    const id = parseInt($('tr-cert-t').value, 10); const box = $('tr-cert-list');
    if (!id) { box.innerHTML = ''; return; }
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      const list = (await call('admin_teacher_certificates', { p_teacher_id: id })) || [];
      if (!list.length) { box.innerHTML = '<p style="color:var(--text-muted);font-size:13px">এই শিক্ষকের কোনো সনদের ছবি নেই।</p>'; return; }
      box.innerHTML = '<div style="display:flex;gap:14px;flex-wrap:wrap">' + list.map((c) => `<div style="width:150px;text-align:center">
          <a href="${esc(c.image)}" target="_blank"><img src="${esc(c.image)}" alt="" style="width:150px;height:190px;object-fit:cover;border-radius:8px;border:1.5px solid ${c.visible ? '#10b981' : 'var(--card-border)'}"></a>
          ${c.status === 'pending' ? `<div style="font-size:12px;margin:6px 0;color:#f59e0b">⏳ অনুমোদনের অপেক্ষায় ("শিক্ষক লগইন ও এডিট" ট্যাবে)</div>`
            : c.status === 'rejected' ? `<div style="font-size:12px;margin:6px 0;color:var(--red)">বাতিল করা</div>`
            : `<div style="font-size:12px;margin:6px 0;color:${c.visible ? '#10b981' : 'var(--text-muted)'}">${c.visible ? 'প্রোফাইলে দেখান চালু' : 'দেখানো হচ্ছে না'}</div>
          <button class="btn btn-sm ${c.visible ? 'btn-red' : 'btn-green'}" onclick="TR.setCert(${c.id}, ${!c.visible})">${c.visible ? 'দেখাবেন না' : 'প্রোফাইলে দেখান'}</button>`}
        </div>`).join('') + '</div>';
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }


  // ── সব শিক্ষককে একসাথে মেসেজ — "শিক্ষক ব্যবস্থাপনা" ট্যাবে ──
  let bmList = [], bmQueue = [], bmSent = {};
  const bmWa = (n) => { let d = String(n || '').replace(/\D/g, ''); if (/^01\d{9}$/.test(d)) d = '88' + d; return d.length >= 10 ? d : ''; };
  async function mountBulk() {
    const tab = $('tab-teachers'); if (!tab || $('tr-bulk')) return;
    const hdr = tab.querySelector('.page-hdr');
    const w = document.createElement('div');
    w.innerHTML = card('tr-bulk', 'শিক্ষকদের মেসেজ পাঠান', 'টিক দিয়ে বাছাই করুন। মেসেজে {নাম} লিখলে প্রত্যেকের নাম নিজে বসবে। WhatsApp-এ একে একে খুলবে, আপনি শুধু "পাঠান" চাপবেন (নম্বর নিরাপদ থাকে)। Gmail-এ সবাই একটাই মেইলে যাবে, কেউ কারো ঠিকানা দেখবেন না।');
    if (hdr) hdr.parentNode.insertBefore(w, hdr.nextSibling); else tab.prepend(w);
    try { bmList = (await call('admin_teacher_contacts')) || []; } catch (e) { $('tr-bulk').textContent = e.message; return; }
    const inp = 'padding:10px 12px;border-radius:9px;border:1px solid var(--card-border);background:#0b1424;color:var(--text);width:100%;font:inherit;';
    $('tr-bulk').innerHTML = `
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px;font-size:13px">
        <button class="btn btn-sm btn-blue" onclick="TR.bmAll(true)">সবাই</button><button class="btn btn-sm" style="background:rgba(255,255,255,.06)" onclick="TR.bmAll(false)">কেউ না</button>
        <span id="tr-bm-count" style="align-self:center;color:var(--text-muted)"></span>
      </div>
      <div id="tr-bm-list" style="max-height:260px;overflow:auto;border:1px solid var(--card-border);border-radius:12px;padding:6px 10px;margin-bottom:12px"></div>
      <textarea id="tr-bm-msg" rows="5" style="${inp}line-height:1.7" placeholder="আসসালামু আলাইকুম {নাম},&#10;&#10;…"></textarea>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">
        <button class="btn btn-green" onclick="TR.bmStart()">WhatsApp-এ একে একে পাঠান</button>
        <button class="btn btn-gold" onclick="TR.bmGmail()">Gmail-এ সবাইকে</button>
      </div>
      <div id="tr-bm-run" style="margin-top:12px"></div>`;
    bmRender();
  }
  function bmRender() {
    const box = $('tr-bm-list'); if (!box) return;
    box.innerHTML = bmList.map((t) => `<label style="display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--card-border);font-size:13.5px;cursor:pointer">
        <input type="checkbox" class="tr-bm-c" value="${t.id}" ${t.__off ? '' : 'checked'} onchange="TR.bmToggle(${t.id}, this.checked)">
        <span style="flex:1">${esc(t.name)}<span style="color:var(--text-muted);font-size:12px"> · ${bmWa(t.whatsapp) ? 'WhatsApp আছে' : 'WhatsApp নেই'}${t.email ? ' · Gmail আছে' : ''}</span></span>
        ${bmSent[t.id] ? '<span style="color:#10b981;font-size:12px">পাঠানো হয়েছে</span>' : ''}
        <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,.06)" onclick="event.preventDefault();TR.bmCustom(${t.id})">${t.__custom ? 'আলাদা মেসেজ ✓' : 'আলাদা মেসেজ'}</button>
      </label>`).join('');
    const n = bmList.filter((t) => !t.__off).length;
    $('tr-bm-count').textContent = `${bn(n)} জন বাছাই করা`;
  }
  const bmText = (t) => (t.__custom || ($('tr-bm-msg').value || '')).replace(/\{নাম\}/g, t.name);


  // ── শিক্ষকের রিভিউ (অভিভাবকের লিংক থেকে) — "রিভিউ ম্যানেজার" ট্যাবে ──
  async function loadTeacherReviews() {
    const tab = $('tab-reviews'); if (!tab) return;
    let box = $('tr-trev');
    if (!box) {
      const hdr = tab.querySelector('.page-hdr');
      const w = document.createElement('div');
      w.innerHTML = card('tr-trev', 'শিক্ষকের রিভিউ (অভিভাবকের)', 'অভিভাবক একবার-ব্যবহারযোগ্য লিংক থেকে মতামত দেন। অনুমোদন দিলে শিক্ষকের প্রোফাইলে দেখাবে, আর তালিকায় শিক্ষক একটু উপরে আসবেন।');
      if (hdr) hdr.parentNode.insertBefore(w, hdr.nextSibling); else tab.prepend(w);
      box = $('tr-trev');
    }
    try {
      const list = (await call('admin_teacher_reviews')) || [];
      badge('tr-trev', list.filter((r) => !r.is_approved).length);
      box.innerHTML = list.length ? list.slice(0, 60).map((r) => `<div style="border:1px solid var(--card-border);border-radius:12px;padding:10px 12px;margin-bottom:8px;">
          <div style="font-weight:700">${esc(r.teacher_name || '')} · <span style="color:var(--gold-light)">${'★'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}</span></div>
          <div style="font-size:13.5px;margin:4px 0">${esc(r.message)}</div>
          <div style="font-size:12px;color:var(--text-muted)">${esc(r.reviewer_name)} · ${esc(fmt(r.created_at))} · ${r.is_approved ? '<span style="color:#10b981">প্রোফাইলে দেখাচ্ছে</span>' : '<span style="color:#f59e0b">অনুমোদনের অপেক্ষায়</span>'}</div>
          <div style="display:flex;gap:8px;margin-top:8px">${r.is_approved ? '' : `<button class="btn btn-green btn-sm" onclick="TR.trev(${r.id}, true)">অনুমোদন</button>`}<button class="btn btn-red btn-sm" onclick="TR.trev(${r.id}, false)">মুছে ফেলুন</button></div>
        </div>`).join('') : '<p style="color:var(--text-muted);font-size:13px">এখনো কোনো রিভিউ আসেনি। শিক্ষকরা নিজের পাতা থেকে অভিভাবককে লিংক পাঠাতে পারেন।</p>';
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }

  function badge(id, n) { const b = $(id + '-badge'); if (!b) return; b.textContent = n; b.style.display = n > 0 ? 'inline-block' : 'none'; }

  window.TR = {
    load() { mount(); loadReq(); loadFees(); loadInterest(); loadCourseReviews(); loadTeacherReviews(); setTimeout(mountCerts, 800); setTimeout(mountBulk, 900); },

    bmAll(on) { bmList.forEach((t) => { t.__off = !on; }); bmRender(); },
    bmToggle(id, on) { const t = bmList.find((x) => x.id === id); if (t) t.__off = !on; bmRender(); },
    bmCustom(id) { const t = bmList.find((x) => x.id === id); if (!t) return; const v = prompt(`${t.name}-এর জন্য আলাদা মেসেজ (খালি রাখলে সবার মেসেজটাই যাবে):`, t.__custom || ($('tr-bm-msg').value || '').replace(/\{নাম\}/g, t.name)); if (v === null) return; t.__custom = v.trim(); bmRender(); },
    bmStart() {
      if (!($('tr-bm-msg').value || '').trim() && !bmList.some((t) => !t.__off && t.__custom)) { alert('আগে মেসেজ লিখুন।'); return; }
      bmQueue = bmList.filter((t) => !t.__off && bmWa(t.whatsapp));
      if (!bmQueue.length) { alert('বাছাই করা কারো WhatsApp নম্বর নেই।'); return; }
      window.TR.bmNext();
    },
    bmNext() {
      const run = $('tr-bm-run');
      const t = bmQueue.shift();
      if (!t) { run.innerHTML = '<div style="color:#10b981;font-weight:700">সবার কাছে WhatsApp খোলা হয়েছে। প্রতিটিতে "পাঠান" চেপেছেন কিনা মিলিয়ে নিন।</div>'; bmRender(); return; }
      const u = 'https://wa.me/' + bmWa(t.whatsapp) + '?text=' + encodeURIComponent(bmText(t));
      window.open(u, '_blank'); bmSent[t.id] = true; bmRender();
      run.innerHTML = `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:13.5px"><span>${esc(t.name)}-এর WhatsApp খোলা হয়েছে। পাঠিয়ে ফিরে আসুন।</span>${bmQueue.length ? `<button class="btn btn-green btn-sm" onclick="TR.bmNext()">পরের জন: ${esc(bmQueue[0].name)} (বাকি ${bn(bmQueue.length)})</button>` : '<button class="btn btn-sm btn-blue" onclick="TR.bmNext()">শেষ</button>'}</div>`;
    },
    bmGmail() {
      const sel = bmList.filter((t) => !t.__off && t.email);
      if (!sel.length) { alert('বাছাই করা কারো Gmail নেই।'); return; }
      const body = ($('tr-bm-msg').value || '').replace(/\{নাম\}/g, 'শিক্ষক');
      if (!body.trim()) { alert('আগে মেসেজ লিখুন।'); return; }
      const u = 'https://mail.google.com/mail/?view=cm&fs=1&bcc=' + encodeURIComponent(sel.map((t) => t.email).join(',')) + '&su=' + encodeURIComponent('Global Islamic Care — শিক্ষকদের জন্য বার্তা') + '&body=' + encodeURIComponent(body);
      if (!window.open(u, '_blank')) prompt('এই লিংকটি খুলে মেইল পাঠান:', u);
    },
    async trev(id, ok) { if (!ok && !confirm('রিভিউটি মুছে ফেলবেন?')) return; try { await call('admin_approve_teacher_review', { p_id: id, p_approve: ok }); } catch (e) { alert(e.message); } loadTeacherReviews(); },
    loadCerts,
    async setCert(id, v) { try { await call('admin_set_certificate', { p_id: id, p_visible: v }); } catch (e) { alert(e.message); } loadCerts(); },
    async crev(id, ok) { if (!ok && !confirm('রিভিউটি মুছে ফেলবেন?')) return; try { await call('admin_approve_course_review', { p_id: id, p_approve: ok }); } catch (e) { alert(e.message); } loadCourseReviews(); },
    async review(id, ok) {
      const r = reqs.find((x) => x.id === id) || {};
      if (!confirm(ok ? `"${r.teacher_name}" — ${kindName[r.kind]}: অনুমোদন দেবেন?` : 'অনুরোধটি বাতিল করবেন?')) return;
      try { const x = await call('admin_review_teacher_request', { p_id: id, p_approve: ok, p_note: '' }); if (!x.success) alert(x.message); } catch (e) { alert(e.message); }
      loadReq();
    },
    async fee(id, ok) {
      const note = ok ? '' : prompt('কারণ (শিক্ষক দেখবেন):', 'পেমেন্ট পাওয়া যায়নি');
      if (note === null) return;
      try { await call('admin_review_teacher_fee', { p_id: id, p_approve: ok, p_note: note }); } catch (e) { alert(e.message); }
      loadFees();
    },
    async cash(tid, month) {
      if (!confirm(`${monthName(month)} মাসের ফি নগদে পেয়েছেন? চিহ্ন দেওয়া হবে।`)) return;
      try { await call('admin_mark_teacher_fee_cash', { p_teacher_id: tid, p_month: month, p_amount: 100 }); } catch (e) { alert(e.message); }
      loadFees();
    },
    async confirm(id) {
      try { await call('admin_confirm_teacher_month', { p_id: id, p_confirm: true }); } catch (e) { alert(e.message); }
      loadFees();
    }
  };

  // ট্যাবে ঢুকলে বা "রিফ্রেশ" চাপলে
  const origTL = () => window.TL && window.TL.load;
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (window.TL && window.TL.load && !window.TL.__trWrapped) {
      const o = window.TL.load; window.TL.load = async function () { const r = await o.apply(this, arguments); window.TR.load(); return r; }; window.TL.__trWrapped = true;
    }
    if (pwd() && client()) { clearInterval(t); window.TR.load(); }
    else if (tries > 120) clearInterval(t);
  }, 2000);
})();
