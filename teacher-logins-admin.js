// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — শিক্ষক লগইন (পিন) ও প্রোফাইল এডিট অনুমোদন
// dashboard.html-এর `db` (Supabase client) ও `authPwd` (অ্যাডমিন পাসওয়ার্ড) ব্যবহার করে।
// ডাটাবেস ফাংশনগুলো teacher_login_setup.sql থেকে আসে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const LOGIN_URL = 'https://globalislamiccare.com/teacher-login';
  // শিক্ষককে পাঠানো লগইনের WhatsApp বার্তা। লেখা বদলাতে শুধু নিচের অংশটা বদলান।
  // {নাম}, {মোবাইল}, {পিন}, {প্রোফাইল} নিজে থেকে বসে যায়।
  const WELCOME_TEMPLATE = `আসসালামু আলাইকুম, {নাম}।
Global Islamic Care ওয়েবসাইটে আপনার লগইন তৈরি হয়েছে, আলহামদুলিল্লাহ। এখন থেকে নিজের প্রোফাইল নিজেই সাজাতে পারবেন।

লগইন: https://www.globalislamiccare.com/teacher-login
মোবাইল: {মোবাইল}
পিন: {পিন}

প্রথমবার ঢুকে নিজের নতুন পিন সেট করুন। পিনটা কাউকে জানাবেন না।

{প্রোফাইল ফি}

শিক্ষার্থী পড়ানোর ক্ষেত্রে: নতুন শিক্ষার্থীর শুধু প্রথম ক্লাসটা ফ্রি, এরপর থেকে আপনার ঠিক করা ফি শিক্ষার্থী আপনাকে দেবে।

আপনার প্রোফাইল: {প্রোফাইল}

দ্রুত শিক্ষার্থী পেতে:
✅ পরিষ্কার ছবি আর নিজের যোগ্যতা, অভিজ্ঞতা ও ফি ঠিকভাবে দিন
✅ ছোট একটা পরিচিতি ভিডিওর YouTube লিংক দিন
✅ নিজের প্রোফাইলের লিংক Facebook আর WhatsApp-এ শেয়ার করুন
✅ অভিভাবকের মেসেজের দ্রুত উত্তর দিন

প্রোফাইলে কিছু বদলে জমা দিলে আমরা দেখে অনুমোদন দেব, তারপর ওয়েবসাইটে দেখা যাবে, ইনশাআল্লাহ। কোনো সমস্যা হলে এখানেই জানাবেন।

জাযাকাল্লাহু খাইরান।
রবিউল ইসলাম
Global Islamic Care`;
  const UNVERIFIED_LINE = 'আপনার প্রোফাইল এখনো শিক্ষার্থীরা দেখছে না। লগইন করে নিজের পাতার উপরেই পরিচয়পত্র (NID-এর দুই পাশ বা পাসপোর্ট) দেওয়ার জায়গা পাবেন, থাকলে সনদও দিন। আমরা দেখে যাচাই করলেই প্রোফাইল চালু হবে, ইনশাআল্লাহ।';
  // প্রোফাইল ফির লাইন। প্রত্যেক শিক্ষকের নিজের তারিখ নিজে থেকে বসে:
  // {যোগদান} = যেদিন যোগ দিয়েছেন, {ফ্রি শেষ} = শেষ ফ্রি দিন, {ফি শুরু} = যেদিন থেকে মাসে ১০০ টাকা।
  // শিক্ষকের নিজের পাতার একই নিয়ম: fee_free_until, না থাকলে যোগদানের মাসের বাকি দিন + পুরো ৩ মাস ফ্রি
  // (যোগদানের মাসের ৪ মাস পরের ১ তারিখ থেকে ফি, বাংলাদেশ সময়)।
  const FEE_LINE_DATED = 'ওয়েবসাইটে আপনার প্রোফাইল রাখার ক্ষেত্রে: আপনি যোগ দিয়েছেন {যোগদান}। {ফ্রি শেষ} পর্যন্ত সম্পূর্ণ ফ্রি, {ফি শুরু} থেকে মাসে ১০০ টাকা মেইনটেইন ফি।';
  // তারিখ জানা না গেলে (খুব কম হবে) এই লাইন যাবে
  const FEE_LINE_PLAIN = 'ওয়েবসাইটে আপনার প্রোফাইল রাখার ক্ষেত্রে: যে মাসে যোগ দিয়েছেন সেই মাসের বাকি দিনগুলো ফ্রি, তারপর পুরো ৩ মাস ফ্রি। এরপর মাসে ১০০ টাকা মেইনটেইন ফি।';
  const FIELD_LABELS = {
    name: 'নাম', designation: 'পদবি', photo_url: 'ছবি', bio: 'নিজের সম্পর্কে', qualifications: 'যোগ্যতা',
    specializations: 'যা পড়ান', languages: 'ভাষা', monthly_fee: 'মাসিক ফি', hourly_rate: 'ঘণ্টা প্রতি ফি',
    experience_years: 'অভিজ্ঞতা (বছর)', available_days: 'দিন', demo_video_url: 'ভিডিও লিংক'
  };
  let teachers = [];
  let pinShown = {};
  let feeInfo = {};

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const notReady = 'ডাটাবেসে শিক্ষক লগইনের সেটআপ এখনো করা হয়নি। teacher_login_setup.sql ফাইলটি Supabase SQL Editor-এ একবার Run করুন।';

  async function call(fn, args) {
    const c = client();
    if (!c || !pwd()) throw new Error('আগে ড্যাশবোর্ডে লগইন করুন।');
    const { data, error } = await c.rpc(fn, Object.assign({ pass_code: pwd() }, args || {}));
    if (error) {
      if (/Could not find the function|does not exist|PGRST202/i.test(error.message || '') || error.code === 'PGRST202') throw new Error(notReady);
      throw new Error(error.message || 'সমস্যা হয়েছে');
    }
    return data;
  }

  function fmtDate(s) {
    if (!s) return '—';
    try { return new Date(s).toLocaleString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return s; }
  }

  function valueHtml(key, v) {
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '<span style="color:var(--text-muted)">— (খালি)</span>';
    if (key === 'photo_url') return `<img src="${esc(v)}" alt="" style="width:72px;height:72px;border-radius:50%;object-fit:cover;border:2px solid var(--gold)">`;
    if (Array.isArray(v)) return v.map((x) => `<span style="display:inline-block;background:rgba(200,151,42,.12);color:var(--gold-light);padding:2px 8px;border-radius:8px;margin:2px;font-size:12px">${esc(x)}</span>`).join('');
    if (key === 'demo_video_url') return `<a href="${esc(v)}" target="_blank" rel="noopener" style="color:var(--blue-light)">${esc(v)}</a>`;
    return `<span style="white-space:pre-wrap">${esc(v)}</span>`;
  }

  function setBadge(n) {
    const b = $('tl-badge');
    if (!b) return;
    b.textContent = n;
    b.style.display = n > 0 ? 'inline-block' : 'none';
  }

  // ── শিক্ষকদের লগইন তালিকা ──────────────────────────────────────────
  async function loadLogins() {
    const box = $('tl-logins');
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      const [list, fees] = await Promise.all([
        call('admin_teacher_logins'),
        call('admin_teacher_fees').catch(() => null)
      ]);
      teachers = list || [];
      if (fees && Array.isArray(fees.teachers)) {
        feeInfo = {};
        fees.teachers.forEach((x) => { feeInfo[x.id] = { created_at: x.created_at, fee_free_until: x.fee_free_until }; });
      }
      renderLogins();
    } catch (e) {
      box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`;
    }
  }

  function renderLogins() {
    const box = $('tl-logins');
    if (!teachers.length) { box.innerHTML = '<p style="color:var(--text-muted)">কোনো শিক্ষক পাওয়া যায়নি।</p>'; return; }
    const withLogin = teachers.filter((t) => t.has_login).length;
    $('tl-login-count').textContent = `${withLogin} / ${teachers.length} জনের লগইন চালু`;
    box.innerHTML = teachers.map((t) => {
      const phone = t.login_phone || t.suggested_phone || '';
      const pin = pinShown[t.id];
      const status = t.has_login
        ? (t.last_login_at ? `<span style="color:var(--green)">✅ লগইন চালু · শেষ লগইন ${esc(fmtDate(t.last_login_at))}</span>` : '<span style="color:var(--gold-light)">🔑 পিন দেওয়া হয়েছে · এখনো লগইন করেননি</span>')
        : '<span style="color:var(--text-muted)">⛔ লগইন নেই</span>';
      return `
        <div style="border:1px solid var(--card-border);border-radius:14px;padding:14px 16px;margin-bottom:10px;background:rgba(255,255,255,.02)">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
            <div>
              <div style="font-weight:700;font-size:15px">${esc(t.name)} ${t.is_active === false ? '<span style="font-size:11px;color:var(--orange)">(লুকানো)</span>' : ''} ${t.is_verified === false ? '<span style="font-size:11px;color:#fb7185">(যাচাই বাকি, শিক্ষার্থীরা দেখছে না)</span>' : ''}</div>
              <div style="font-size:12px;margin-top:2px">${status}${t.pending_edits > 0 ? ' · <span style="color:#f59e0b;font-weight:700">⏳ অনুমোদনের অপেক্ষায় এডিট আছে</span>' : ''}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <input id="tl-phone-${t.id}" value="${esc(phone)}" placeholder="01XXXXXXXXX" inputmode="tel" style="width:150px;padding:8px 10px;border-radius:9px;border:1px solid var(--card-border);background:#0b1424;color:var(--text);font-size:13px">
              <button class="btn btn-gold btn-sm" onclick="TL.setPin(${t.id})">${t.has_login ? '🔄 নতুন পিন' : '🔑 পিন তৈরি করুন'}</button>
              ${t.has_login ? `<button class="btn btn-red btn-sm" onclick="TL.removeLogin(${t.id})" title="লগইন বন্ধ করুন">✖</button>` : ''}
            </div>
          </div>
          ${pin ? `
          <div style="margin-top:12px;padding:12px 14px;border-radius:12px;background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.35)">
            <div style="font-size:13px">মোবাইল: <b>${esc(pin.phone)}</b> &nbsp; পিন: <b style="font-size:18px;letter-spacing:3px;color:var(--gold-light)">${esc(pin.pin)}</b></div>
            <div style="font-size:11px;color:var(--text-muted);margin:4px 0 8px">এই পিন শুধু এখনই দেখা যাচ্ছে। শিক্ষক প্রথম লগইনের পর নিজের পিন বানিয়ে নেবেন।</div>
            <a class="btn btn-green btn-sm" target="_blank" rel="noopener" href="${esc(waLink(t, pin))}">💬 WhatsApp-এ পাঠান</a>
            <button class="btn btn-blue btn-sm" onclick="TL.copyMsg(${t.id})">📋 মেসেজ কপি</button>
          </div>` : ''}
        </div>`;
    }).join('');
  }

  // ── তারিখ (বাংলায়) ──
  const BN_MON = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const bnNum = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const bnDate = (y, m, d) => `${bnNum(d)} ${BN_MON[m - 1]} ${bnNum(y)}`;
  const ymdParts = (str) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(str || '')); return m ? [+m[1], +m[2], +m[3]] : null; };
  function dhakaParts(ts) {
    const d = new Date(ts); if (isNaN(d)) return null;
    return ymdParts(d.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }));
  }
  // ফ্রি সময় শেষে প্রথম ফির দিন: যোগদানের মাসের ৪ মাস পরের ১ তারিখ (বাংলাদেশ সময়)
  function firstPaidParts(ts) {
    const j = dhakaParts(ts); if (!j) return null;
    let y = j[0], m = j[1] + 4; if (m > 12) { y += 1; m -= 12; }
    return [y, m, 1];
  }
  function feeDates(t) {
    const info = feeInfo[t.id] || {};
    let created = info.created_at || t.created_at || null;
    if (!created && !t.isNew) return null;
    if (!created) created = new Date().toISOString();
    const joined = dhakaParts(created);
    const free = ymdParts(info.fee_free_until || t.fee_free_until) || firstPaidParts(created);
    if (!joined || !free) return null;
    const prev = new Date(Date.UTC(free[0], free[1] - 1, free[2]) - 86400000);
    return {
      joined: bnDate(joined[0], joined[1], joined[2]),
      lastFree: bnDate(prev.getUTCFullYear(), prev.getUTCMonth() + 1, prev.getUTCDate()),
      feeStart: bnDate(free[0], free[1], free[2])
    };
  }

  function waText(t, pin) {
    const prof = t.slug ? `https://www.globalislamiccare.com/t/${t.slug}` : 'https://www.globalislamiccare.com/teachers';
    const fd = feeDates(t);
    const feeLine = fd
      ? FEE_LINE_DATED.replace(/\{যোগদান\}/g, fd.joined).replace(/\{ফ্রি শেষ\}/g, fd.lastFree).replace(/\{ফি শুরু\}/g, fd.feeStart)
      : FEE_LINE_PLAIN;
    // যাচাই না হওয়া শিক্ষক: প্রোফাইল লিংকের বদলে কী দিতে হবে (লিংক তখনো খোলে না)
    const tpl = t.is_verified === false
      ? WELCOME_TEMPLATE.replace('আপনার প্রোফাইল: {প্রোফাইল}', UNVERIFIED_LINE)
      : WELCOME_TEMPLATE;
    return tpl
      .replace(/\{প্রোফাইল ফি\}/g, feeLine)
      .replace(/\{নাম\}/g, t.name || '')
      .replace(/\{মোবাইল\}/g, pin.phone || '')
      .replace(/\{পিন\}/g, pin.pin || '')
      .replace(/\{প্রোফাইল\}/g, prof);
  }
  function waLink(t, pin) {
    let num = String(pin.phone || '').replace(/\D/g, '');
    if (/^01\d{9}$/.test(num)) num = '88' + num;
    return `https://wa.me/${num}?text=${encodeURIComponent(waText(t, pin))}`;
  }

  async function setPin(id) {
    const t = teachers.find((x) => x.id === id);
    const phone = ($('tl-phone-' + id)?.value || '').trim();
    if (!phone) { alert('আগে শিক্ষকের মোবাইল নম্বর লিখুন।'); return; }
    if (t.has_login && !confirm(`${t.name}-এর জন্য নতুন পিন তৈরি করবেন? আগের পিন আর কাজ করবে না।`)) return;
    try {
      const r = await call('admin_set_teacher_pin', { p_teacher_id: id, p_phone: phone });
      if (!r.success) { alert(r.message); return; }
      pinShown[id] = { phone: r.phone, pin: r.pin };
      t.has_login = true; t.login_phone = r.phone; t.last_login_at = null;
      renderLogins();
    } catch (e) { alert(e.message); }
  }

  async function removeLogin(id) {
    const t = teachers.find((x) => x.id === id);
    if (!confirm(`${t.name}-এর লগইন বন্ধ করবেন? (প্রোফাইল মুছবে না, শুধু লগইন বন্ধ হবে)`)) return;
    try { await call('admin_remove_teacher_login', { p_teacher_id: id }); delete pinShown[id]; await loadLogins(); } catch (e) { alert(e.message); }
  }

  async function copyMsg(id) {
    const t = teachers.find((x) => x.id === id);
    try { await navigator.clipboard.writeText(waText(t, pinShown[id])); alert('মেসেজ কপি হয়েছে।'); }
    catch (e) { prompt('মেসেজটি কপি করুন:', waText(t, pinShown[id])); }
  }

  // ── এডিট অনুমোদন ──────────────────────────────────────────────────
  async function loadEdits() {
    const box = $('tl-edits');
    const status = $('tl-edit-filter')?.value || 'pending';
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      const list = (await call('admin_list_teacher_edits', { p_status: status })) || [];
      if (status === 'pending') setBadge(list.length);
      if (!list.length) {
        box.innerHTML = `<p style="color:var(--text-muted)">${status === 'pending' ? '✅ অনুমোদনের অপেক্ষায় কোনো এডিট নেই।' : 'কিছু পাওয়া যায়নি।'}</p>`;
        return;
      }
      box.innerHTML = list.map(editCard).join('');
    } catch (e) {
      box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`;
    }
  }

  function editCard(e) {
    const rows = Object.keys(e.changes || {}).map((k) => `
      <tr>
        <td style="padding:8px;vertical-align:top;font-weight:600;white-space:nowrap">${esc(FIELD_LABELS[k] || k)}</td>
        <td style="padding:8px;vertical-align:top;opacity:.75">${valueHtml(k, (e.old_values || {})[k])}</td>
        <td style="padding:8px;vertical-align:top;background:rgba(16,185,129,.06)">${valueHtml(k, e.changes[k])}</td>
      </tr>`).join('');
    const statusTag = {
      pending: '<span style="color:#f59e0b">⏳ অপেক্ষমাণ</span>',
      approved: '<span style="color:var(--green)">✅ অনুমোদিত</span>',
      rejected: '<span style="color:var(--red)">❌ বাতিল</span>',
      cancelled: '<span style="color:var(--text-muted)">শিক্ষক নিজে বাতিল করেছেন</span>'
    }[e.status] || esc(e.status);
    return `
      <div style="border:1px solid var(--card-border);border-radius:14px;padding:14px 16px;margin-bottom:14px;background:rgba(255,255,255,.02)">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">
          <div><b style="font-size:15px">${esc(e.teacher_name)}</b>
            <a href="/teachers?id=${encodeURIComponent(e.slug || e.teacher_id)}" target="_blank" rel="noopener" style="font-size:12px;color:var(--blue-light);margin-left:6px">প্রোফাইল ↗</a>
            <div style="font-size:12px;color:var(--text-muted)">জমা: ${esc(fmtDate(e.created_at))} · ${statusTag}${e.admin_note ? ' · নোট: ' + esc(e.admin_note) : ''}</div>
          </div>
        </div>
        <div style="overflow-x:auto">
          <table style="width:100%;border-collapse:collapse;font-size:13px">
            <thead><tr style="text-align:left;color:var(--text-muted);font-size:12px">
              <th style="padding:6px 8px">বিষয়</th><th style="padding:6px 8px">আগে ছিল</th><th style="padding:6px 8px">নতুন</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        ${e.status === 'pending' ? `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <button class="btn btn-green" onclick="TL.review(${e.id}, true)">✅ অনুমোদন দিন</button>
          <button class="btn btn-red" onclick="TL.review(${e.id}, false)">❌ বাতিল করুন</button>
        </div>` : ''}
      </div>`;
  }

  async function review(id, approve) {
    let note = '';
    if (approve) {
      if (!confirm('এই পরিবর্তনগুলো অনুমোদন দিলে সাথে সাথে ওয়েবসাইটে লাইভ হবে। অনুমোদন দেবেন?')) return;
    } else {
      note = prompt('বাতিলের কারণ লিখুন (শিক্ষক দেখতে পাবেন):', '');
      if (note === null) return;
    }
    try {
      const r = await call('admin_review_teacher_edit', { p_edit_id: id, p_approve: approve, p_note: note });
      if (!r.success) alert(r.message);
      await Promise.all([loadEdits(), loadLogins()]);
      if (approve && typeof loadTeachersAdmin === 'function') { try { loadTeachersAdmin(); } catch (e) {} }
    } catch (e) { alert(e.message); }
  }

  async function load() { await Promise.all([loadEdits(), loadLogins()]); }

  async function refreshBadge() {
    try {
      const list = (await call('admin_list_teacher_edits', { p_status: 'pending' })) || [];
      setBadge(list.length);
    } catch (e) { /* সেটআপ না থাকলে চুপচাপ থাকবে */ }
  }

  async function changeAdminPwd() {
    const out = $('ap-msg');
    const oldP = $('ap-old').value, newP = $('ap-new').value, newP2 = $('ap-new2').value;
    const show = (t, ok) => { out.textContent = t; out.style.color = ok ? 'var(--green)' : 'var(--red)'; };
    if (newP !== newP2) return show('নতুন পাসওয়ার্ড দুইবার একই লিখুন।');
    const c = client();
    if (!c) return show('আগে ড্যাশবোর্ডে লগইন করুন।');
    try {
      const { data, error } = await c.rpc('change_admin_password', { old_pass_code: oldP, new_pass_code: newP });
      if (error) {
        if (error.code === 'PGRST202' || /Could not find the function/i.test(error.message || '')) return show('আগে gic_security_lockdown.sql ফাইলটি Supabase-এ Run করুন।');
        return show(error.message);
      }
      if (!data || !data.success) return show((data && data.message) || 'পরিবর্তন হয়নি।');
      try { authPwd = newP; } catch (e) {}
      try {
        sessionStorage.setItem('gic_admin_pwd', newP);
        if (localStorage.getItem('gic_admin_pwd_persist')) localStorage.setItem('gic_admin_pwd_persist', newP);
      } catch (e) {}
      $('ap-old').value = $('ap-new').value = $('ap-new2').value = '';
      show('✅ ' + data.message + ' এখন থেকে নতুন পাসওয়ার্ড দিয়ে ড্যাশবোর্ডে ঢুকবেন।', true);
    } catch (e) { show(e.message); }
  }

  window.TL = { welcomeText: waText, load, loadEdits, loadLogins, setPin, removeLogin, copyMsg, review, refreshBadge, changeAdminPwd };

  // অ্যাডমিন লগইনের পর অপেক্ষমাণ এডিটের সংখ্যা সাইডবারে দেখাই
  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if (pwd() && client()) { clearInterval(timer); refreshBadge(); }
    else if (tries > 120) clearInterval(timer);
  }, 2000);
})();
