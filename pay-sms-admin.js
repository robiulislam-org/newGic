// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — bKash/Nagad পেমেন্ট নিজে থেকে যাচাই (SMS ফরোয়ার্ডার দিয়ে)
// ফোনের "SMS to URL Forwarder" অ্যাপ টাকা আসার SMS পাঠায়; মিলে গেলে কোর্স নিজে থেকে খোলে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const bn = (n) => String(n ?? 0).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const fmt = (s) => { try { return new Date(s).toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return s || ''; } };
  const M = { bkash: 'বিকাশ', nagad: 'নগদ' };

  async function call(fn) {
    const { data, error } = await client().rpc(fn, { pass_code: pwd() });
    if (error) throw new Error(/Could not find the function/i.test(error.message || '') ? 'এই অংশের ডাটাবেস সেটআপ এখনো হয়নি।' : error.message);
    return data;
  }

  function mount() {
    if ($('ps-card')) return true;
    const anchor = $('co-set-msg'); if (!anchor) return false;
    const after = anchor.closest('.card'); if (!after) return false;
    const c = document.createElement('div');
    c.className = 'card'; c.id = 'ps-card'; c.style.marginBottom = '18px';
    c.innerHTML = `
      <h3 style="margin:0 0 6px;font-size:16px;">🤖 পেমেন্ট নিজে থেকে যাচাই (bKash/Nagad SMS)</h3>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 10px;line-height:1.7;">আপনার ফোনে টাকা আসার SMS এলে ফোনের অ্যাপ সেটা এখানে পাঠায়। শিক্ষার্থীর দেওয়া ট্রানজেকশন আইডি আর টাকার পরিমাণ মিলে গেলে কোর্স নিজে থেকে খুলে যায়। না মিললে অর্ডার আগের মতো "যাচাইয়ের অপেক্ষায়" থাকে।</p>
      <div id="ps-status" style="font-size:13.5px;margin-bottom:10px;">—</div>
      <button class="btn btn-gold" onclick="PS.newToken()">🔑 নতুন সংযোগ-টোকেন বানান</button>
      <div id="ps-setup" style="display:none;margin-top:12px;"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:16px 0 8px;">
        <h4 style="margin:0;font-size:14px;">নিজে থেকে খোলা অর্ডার, দিন অনুযায়ী</h4>
        <input type="date" id="ps-day" onchange="PS.loadDay()" style="padding:6px 10px;border-radius:8px;border:1px solid var(--card-border);background:#0b1424;color:var(--text);">
      </div>
      <p style="font-size:12px;color:var(--text-muted);margin:0 0 6px;">bKash/Nagad অ্যাপের লেনদেনের সাথে মিলিয়ে টিক দিন। টিক শুধু এই কম্পিউটারে মনে থাকে।</p>
      <div id="ps-day-list" style="font-size:13px;margin-bottom:6px;"></div>
      <h4 style="margin:16px 0 8px;font-size:14px;">শেষ ৩০টি টাকা আসার SMS</h4>
      <div id="ps-list" style="font-size:13px;"></div>`;
    after.parentNode.insertBefore(c, after.nextSibling);
    return true;
  }

  async function load() {
    if (!mount()) return;
    try {
      const d = await call('admin_pay_sms_list');
      $('ps-status').innerHTML = d.has_token
        ? `✅ সংযোগ চালু · টোকেন বানানো ${esc(fmt(d.token_created))}` + (d.last_sms ? ` · ফোন থেকে শেষ SMS এসেছে ${esc(fmt(d.last_sms))}` : ' · ফোন থেকে এখনো কোনো SMS আসেনি')
        : '⚪ এখনো সংযোগ করা হয়নি। নিচের বোতাম চেপে টোকেন বানান, তারপর ফোনের অ্যাপে বসান।';
      const rows = d.rows || [];
      $('ps-list').innerHTML = rows.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;">
        <tr style="color:var(--text-muted);text-align:left"><th style="padding:6px">সময়</th><th>মাধ্যম</th><th>TrxID</th><th>টাকা</th><th>অবস্থা</th></tr>
        ${rows.map((r) => `<tr style="border-top:1px solid var(--card-border)"><td style="padding:6px">${esc(fmt(r.received_at))}</td><td>${esc(M[r.method] || r.method)}</td><td style="font-family:monospace">${esc(r.trx_id)}</td><td>৳${bn(Math.round(r.amount))}</td><td>${r.used_order ? '✅ অর্ডার #' + bn(r.used_order) + ' খুলেছে' : '<span style="color:#f59e0b">কোনো অর্ডার এখনো মেলেনি</span>'}</td></tr>`).join('')}
      </table></div>` : '<span style="color:var(--text-muted)">এখনো কিছু আসেনি।</span>';
    } catch (e) { $('ps-status').textContent = 'তথ্য আনা যায়নি: ' + e.message; }
    loadDay();
  }

  const dhakaToday = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
  const ticks = () => { try { return JSON.parse(localStorage.getItem('gic_ps_ticks') || '{}'); } catch (e) { return {}; } };
  async function loadDay() {
    const inp = $('ps-day'); if (!inp) return;
    if (!inp.value) inp.value = dhakaToday();
    const box = $('ps-day-list');
    try {
      const { data, error } = await client().rpc('admin_pay_auto_list', { pass_code: pwd(), p_day: inp.value });
      if (error) throw new Error(error.message);
      const rows = (data && data.rows) || [], tk = ticks();
      const sum = rows.reduce((a, r) => a + Number(r.amount || 0), 0);
      box.innerHTML = rows.length ? `<div style="margin-bottom:6px;color:var(--text)">${bn(rows.length)}টি অর্ডার · মোট ৳${bn(Math.round(sum))}</div><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;">
        <tr style="color:var(--text-muted);text-align:left"><th style="padding:6px">মিলেছে?</th><th>সময়</th><th>মাধ্যম</th><th>TrxID</th><th>টাকা</th><th>কোর্স</th></tr>
        ${rows.map((r) => `<tr style="border-top:1px solid var(--card-border)"><td style="padding:6px"><input type="checkbox" ${tk[r.trx_id] ? 'checked' : ''} onchange="PS.tick('${esc(r.trx_id)}', this.checked)" style="width:18px;height:18px"></td><td>${esc(fmt(r.used_at))}</td><td>${esc(M[r.method] || r.method)}</td><td style="font-family:monospace">${esc(r.trx_id)}</td><td>৳${bn(Math.round(r.amount))}</td><td>${esc(r.course_id === 0 ? 'সব কোর্সের বান্ডেল' : (r.course_title || ('কোর্স ' + r.course_id)))}</td></tr>`).join('')}
      </table></div>` : '<span style="color:var(--text-muted)">এই দিনে নিজে থেকে কোনো অর্ডার খোলেনি।</span>';
    } catch (e) { box.textContent = 'তথ্য আনা যায়নি: ' + e.message; }
  }
  function tick(trx, on) { const t = ticks(); if (on) t[trx] = 1; else delete t[trx]; try { localStorage.setItem('gic_ps_ticks', JSON.stringify(t)); } catch (e) {} }

  async function newToken() {
    if (!confirm('নতুন টোকেন বানালে আগের টোকেন সাথে সাথে বাতিল হবে, ফোনের অ্যাপে নতুনটা বসাতে হবে। চালিয়ে যাবেন?')) return;
    try {
      const d = await call('admin_pay_sms_new_token');
      const cfg = await import('/gic-config.js');
      const url = cfg.supabaseUrl + '/rest/v1/rpc/gic_sms_ingest';
      const headers = JSON.stringify({ apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey });
      const body = '{"p_token":"' + d.token + '","p_from":"%from%","p_text":"%text%"}';
      const box = $('ps-setup');
      const field = (label, val, id) => `<label style="display:block;font-size:12.5px;margin:10px 0 4px;color:var(--text)">${label}</label>
        <div style="display:flex;gap:6px"><textarea id="${id}" readonly rows="${val.length > 120 ? 3 : 1}" style="flex:1;padding:8px;border-radius:8px;border:1px solid var(--card-border);background:#0b1424;color:var(--text);font-family:monospace;font-size:12px;resize:vertical">${esc(val)}</textarea>
        <button class="btn" type="button" onclick="PS.copy('${id}', this)">কপি</button></div>`;
      box.style.display = 'block';
      box.innerHTML = `<div style="background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.35);border-radius:12px;padding:12px;font-size:13px;line-height:1.75">
        <b>এই টোকেন শুধু এখনই দেখানো হচ্ছে।</b> পাতা বন্ধ করলে আর দেখা যাবে না, তখন নতুন বানাতে হবে। কাউকে দেবেন না।<br><br>
        <b>ফোনে যা করবেন (Android, যে ফোনে bKash/Nagad নম্বরের সিম আছে):</b><br>
        ১. F-Droid (f-droid.org) থেকে বিনামূল্যের <b>"SMS to URL Forwarder"</b> অ্যাপটি নামান।<br>
        ২. অ্যাপ খুলে <b>+</b> চাপুন। Sender-এ লিখুন <b>bKash</b>, নিচের URL, Headers আর JSON template বসান, Save করুন।<br>
        ৩. আবার <b>+</b> চাপুন, এবার Sender-এ <b>NAGAD</b> লিখে একই জিনিস বসান।<br>
        ৪. অ্যাপকে SMS পড়ার অনুমতি দিন, আর ফোনের Battery সেটিংয়ে অ্যাপটির জন্য "Unrestricted / অপ্টিমাইজ করবেন না" দিন।<br>
        ৫. নিজের অন্য নম্বর থেকে ১০ টাকা পাঠিয়ে দেখুন, কিছুক্ষণ পর নিচের তালিকায় SMS-টি আসবে।</div>
        ${field('URL', url, 'ps-url')}${field('Headers', headers, 'ps-hdr')}${field('JSON template', body, 'ps-body')}`;
      load();
    } catch (e) { alert('টোকেন বানানো যায়নি: ' + e.message); }
  }

  function copy(id, btn) {
    const t = $(id); t.select();
    (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(() => document.execCommand('copy'));
    btn.textContent = 'কপি হয়েছে'; setTimeout(() => { btn.textContent = 'কপি'; }, 1500);
  }

  // ── বিক্রির সারসংক্ষেপ: অর্ডার ট্যাবের একেবারে উপরে ──
  async function loadSales() {
    let box = $('ss-card');
    if (!box) {
      const ordersCard = $('co-orders') && $('co-orders').closest('.card'); if (!ordersCard) return;
      box = document.createElement('div'); box.className = 'card'; box.id = 'ss-card'; box.style.marginBottom = '18px';
      ordersCard.parentNode.insertBefore(box, ordersCard);
    }
    try {
      const { data: d, error } = await client().rpc('admin_sales_summary', { pass_code: pwd() });
      if (error) throw new Error(error.message);
      const tile = (big, small, sub) => `<div style="background:rgba(255,255,255,.03);border:1px solid var(--card-border);border-radius:14px;padding:12px 14px"><div style="font-size:26px;font-weight:900;color:#fff;line-height:1.15">${big}</div><div style="font-size:13px;color:var(--text-muted)">${small}</div>${sub ? `<div style="font-size:12.5px;color:#22c55e;margin-top:3px">${sub}</div>` : ''}</div>`;
      const top = (d.top || []);
      box.innerHTML = `<h3 style="margin:0 0 4px;font-size:16px;">💰 বিক্রির হিসাব</h3>
        <p style="font-size:12px;color:var(--text-muted);margin:0 0 12px;">শুধু অনুমোদিত অর্ডার গোনা হয়েছে। এখন যাচাইয়ের অপেক্ষায় ${bn(d.pending)}টি।</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">
          ${tile(bn(d.today_orders) + 'টি', 'আজ বিক্রি', '৳' + bn(Math.round(d.today_revenue)))}
          ${tile(bn(d.d7_orders) + 'টি', 'গত ৭ দিনে', '৳' + bn(Math.round(d.d7_revenue)))}
          ${tile(bn(d.orders) + 'টি', 'মোট বিক্রি', '৳' + bn(Math.round(d.revenue)))}
          ${tile(bn(d.buyers) + ' জন', 'মোট ক্রেতা (আলাদা নম্বর)', d.auto_orders ? bn(d.auto_orders) + 'টি নিজে থেকে খুলেছে' : '')}
        </div>
        <h4 style="margin:14px 0 6px;font-size:14px;">সবচেয়ে বেশি বিক্রি</h4>
        ${top.length ? top.map((t, i) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--card-border);font-size:13.5px"><span>${bn(i + 1)}. ${esc(t.title)}</span><span style="white-space:nowrap">${bn(t.n)}টি · ৳${bn(Math.round(t.revenue))}</span></div>`).join('') : '<div style="color:var(--text-muted);font-size:13px">এখনো কোনো বিক্রি নেই।</div>'}`;
    } catch (e) { box.innerHTML = '<div style="font-size:13px;color:var(--text-muted)">বিক্রির হিসাব আনা যায়নি: ' + esc(e.message) + '</div>'; }
  }

  window.PS = { load, newToken, copy, loadDay, tick, loadSales };
  let tries = 0;
  const t = setInterval(() => { tries++; if (pwd() && client() && $('co-set-msg')) { clearInterval(t); load(); loadSales(); } else if (tries > 120) clearInterval(t); }, 2000);
})();
