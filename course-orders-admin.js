// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — কোর্স অর্ডার, অ্যাক্সেস কোড ও পেমেন্ট সেটিং
// dashboard.html-এর `db` ও `authPwd` ব্যবহার করে; ফাংশনগুলো gic_courses_setup.sql থেকে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const notReady = 'ডাটাবেসে কোর্সের সেটআপ এখনো করা হয়নি। gic_courses_setup.sql ফাইলটি Supabase SQL Editor-এ Run করুন।';
  const SITE = 'https://globalislamiccare.com/free-courses';
  let orders = [];

  async function call(fn, args) {
    const c = client();
    if (!c || !pwd()) throw new Error('আগে ড্যাশবোর্ডে লগইন করুন।');
    const { data, error } = await c.rpc(fn, Object.assign({ pass_code: pwd() }, args || {}));
    if (error) {
      if (error.code === 'PGRST202' || /Could not find the function/i.test(error.message || '')) throw new Error(notReady);
      throw new Error(error.message || 'সমস্যা হয়েছে');
    }
    return data;
  }
  const fmt = (s) => { try { return new Date(s).toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return s; } };
  const methodName = { bkash: 'বিকাশ', nagad: 'নগদ', other: 'অন্যান্য' };

  function setBadge(n) { const b = $('co-badge'); if (!b) return; b.textContent = n; b.style.display = n > 0 ? 'inline-block' : 'none'; }

  function waLink(o, code) {
    let num = String(o.phone || '').replace(/\D/g, ''); if (/^01\d{9}$/.test(num)) num = '88' + num;
    const msg = `আসসালামু আলাইকুম ${o.buyer_name},\n\nআপনার পেমেন্ট পেয়েছি, জাযাকাল্লাহু খাইরান। "${o.course_title || 'কোর্স'}" কোর্সটি এখন আপনার জন্য খোলা।\n\n🔑 অ্যাক্সেস কোড: ${code}\n🔗 ${SITE}\n\nকোর্সটি খুলে দ্বিতীয় পার্টে গেলে "অ্যাক্সেস কোড আছে?" বাটনে কোডটি দিন। কোডটি শুধু আপনার জন্য, অন্য কাউকে দেবেন না।`;
    return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  }

  async function loadOrders() {
    const box = $('co-orders');
    const status = $('co-filter')?.value || 'pending';
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      orders = (await call('admin_course_orders', { p_status: status })) || [];
      if (status === 'pending') setBadge(orders.length);
      if (!orders.length) { box.innerHTML = `<p style="color:var(--text-muted)">${status === 'pending' ? '✅ যাচাইয়ের অপেক্ষায় কোনো অর্ডার নেই।' : 'কিছু পাওয়া যায়নি।'}</p>`; return; }
      box.innerHTML = orders.map((o) => `
        <div style="border:1px solid var(--card-border);border-radius:14px;padding:14px 16px;margin-bottom:10px;background:rgba(255,255,255,.02)">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:700;font-size:15px;">${esc(o.course_title || ('কোর্স #' + o.course_id))}</div>
              <div style="font-size:13px;margin-top:4px;">👤 ${esc(o.buyer_name)} · 📱 ${esc(o.phone)} · ${esc(methodName[o.method] || o.method)}</div>
              <div style="font-size:13px;margin-top:2px;">💳 TrxID: <b style="letter-spacing:.5px;color:var(--gold-light)">${esc(o.trx_id)}</b> · পরিমাণ: <b>৳${esc(o.amount)}</b></div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${esc(fmt(o.created_at))}${o.status !== 'pending' ? ' · ' + (o.status === 'approved' ? '✅ অনুমোদিত' : '❌ বাতিল') : ''}${o.admin_note ? ' · নোট: ' + esc(o.admin_note) : ''}</div>
              ${o.status === 'approved' && o.access_code ? `<div style="margin-top:6px;font-size:13px;">🔑 কোড: <b>${esc(o.access_code)}</b> <a class="btn btn-green btn-sm" target="_blank" rel="noopener" href="${esc(waLink(o, o.access_code))}">💬 আবার পাঠান</a></div>` : ''}
            </div>
            ${o.status === 'pending' ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <button class="btn btn-green" onclick="CO.review(${o.id}, true)">✅ পেমেন্ট পেয়েছি</button>
              <button class="btn btn-red" onclick="CO.review(${o.id}, false)">❌ বাতিল</button>
            </div>` : ''}
          </div>
          <div id="co-result-${o.id}"></div>
        </div>`).join('');
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }

  async function review(id, approve) {
    const o = orders.find((x) => x.id === id);
    let note = '';
    if (approve) {
      if (!confirm(`বিকাশ/নগদ অ্যাপে মিলিয়ে দেখেছেন তো?\n\nTrxID: ${o.trx_id}\nপরিমাণ: ৳${o.amount}\n\nঅনুমোদন দিলে অ্যাক্সেস কোড তৈরি হবে।`)) return;
    } else {
      note = prompt('বাতিলের কারণ (শিক্ষার্থী দেখতে পাবে):', 'পেমেন্ট পাওয়া যায়নি');
      if (note === null) return;
    }
    try {
      const r = await call('admin_review_course_order', { p_order_id: id, p_approve: approve, p_note: note });
      if (!r.success) { alert(r.message); return; }
      if (approve && r.code) {
        const box = $('co-result-' + id);
        if (box) box.innerHTML = `<div style="margin-top:10px;padding:12px 14px;border-radius:12px;background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.35)">
          ✅ অনুমোদিত। কোড: <b style="font-size:16px;letter-spacing:1px;color:var(--gold-light)">${esc(r.code)}</b>
          <a class="btn btn-green btn-sm" style="margin-left:8px" target="_blank" rel="noopener" href="${esc(waLink(o, r.code))}">💬 WhatsApp-এ কোড পাঠান</a></div>`;
        setTimeout(loadOrders, 15000);
        setBadge(Math.max(0, orders.filter((x) => x.status === 'pending').length - 1));
        return;
      }
      await loadOrders();
    } catch (e) { alert(e.message); }
  }

  async function grant() {
    const course = parseInt($('co-grant-course').value || '0', 10);
    const phone = $('co-grant-phone').value.trim();
    const note = $('co-grant-note').value.trim();
    const out = $('co-grant-msg');
    try {
      const r = await call('admin_grant_course_code', { p_course_id: course, p_phone: phone, p_note: note });
      if (!r.success) { out.textContent = r.message; out.style.color = 'var(--red)'; return; }
      out.style.color = 'var(--green)';
      out.innerHTML = `✅ কোড তৈরি হয়েছে: <b style="letter-spacing:1px;">${esc(r.code)}</b> ${course === 0 ? '(সব পেইড কোর্স)' : ''}`;
    } catch (e) { out.textContent = e.message; out.style.color = 'var(--red)'; }
  }

  async function loadSettings() {
    try {
      const { data, error } = await client().rpc('gic_course_public_info');
      if (error) throw error;
      const d = data || {};
      if (d.offer_ends) { const dt = new Date(d.offer_ends); $('co-offer').value = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
      $('co-bkash').value = d.bkash || ''; $('co-nagad').value = d.nagad || ''; $('co-note').value = d.pay_note || '';
      const sel = $('co-grant-course');
      if (sel && d.prices && sel.options.length <= 1) {
        Object.entries(d.prices).sort((x, y) => (x[1].title || '').localeCompare(y[1].title || '')).forEach(([id, p]) => {
          const o = document.createElement('option'); o.value = id; o.textContent = p.title || ('কোর্স #' + id); sel.appendChild(o);
        });
      }
    } catch (e) { const m = $('co-set-msg'); if (m) { m.textContent = notReady; m.style.color = 'var(--orange)'; } }
  }

  async function saveSettings() {
    const out = $('co-set-msg');
    const day = $('co-offer').value;
    try {
      await call('admin_course_settings_save', {
        p_offer_ends: day ? day + 'T23:59:59+06:00' : '',
        p_bkash: $('co-bkash').value, p_nagad: $('co-nagad').value, p_note: $('co-note').value
      });
      out.style.color = 'var(--green)'; out.textContent = '✅ সেভ হয়েছে। ওয়েবসাইটে সাথে সাথে দেখা যাবে।';
    } catch (e) { out.style.color = 'var(--red)'; out.textContent = e.message; }
  }

  async function refreshBadge() {
    try { const list = (await call('admin_course_orders', { p_status: 'pending' })) || []; setBadge(list.length); } catch (e) {}
  }

  // ── পুরস্কারের আবেদন ───────────────────────────────────────────────
  const giftName = { book: '📖 ইসলামিক বই', course: '💎 প্রিমিয়াম কোর্স', cash: '💰 নগদ উপহার', gift: '🎁 উপহারের আবেদন (১০০০ পয়েন্ট)' };
  let gifts = [];
  async function loadGifts() {
    const box = $('gf-list'); if (!box) return;
    const status = $('gf-filter')?.value || 'pending';
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      gifts = (await call('admin_gift_requests', { p_status: status })) || [];
      if (!gifts.length) { box.innerHTML = `<p style="color:var(--text-muted)">${status === 'pending' ? '✅ কোনো আবেদন অপেক্ষায় নেই।' : 'কিছু পাওয়া যায়নি।'}</p>`; return; }
      box.innerHTML = gifts.map((g) => {
        const total = (g.correct_answers || 0) + (g.wrong_answers || 0);
        const acc = total ? Math.round((g.correct_answers || 0) / total * 100) : 0;
        return `<div style="border:1px solid var(--card-border);border-radius:14px;padding:14px 16px;margin-bottom:10px;background:rgba(255,255,255,.02)">
          <div style="font-weight:700;font-size:15px;">${esc(g.full_name)} · ${esc(giftName[g.gift_choice] || g.gift_choice)}</div>
          <div style="font-size:13px;margin-top:4px;">📱 ${esc(g.phone)} · ✉️ ${esc(g.email)}</div>
          <div style="font-size:13px;margin-top:4px;">📊 মোট অর্জিত: <b>${esc(g.earned)}</b> · সঠিক উত্তর ${esc(g.correct_answers)}/${esc(total)} (${acc}%) · শেষ করা কোর্স ${esc(g.courses_done)} · প্রথম পড়া: ${esc(fmt(g.first_activity))}</div>
          ${g.note ? `<div style="font-size:13px;margin-top:4px;">💬 ${esc(g.note)}</div>` : ''}
          <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">আবেদন: ${esc(fmt(g.created_at))}${g.status !== 'pending' ? ' · ' + (g.status === 'approved' ? '✅ অনুমোদিত' : '❌ বাতিল, পয়েন্ট ফেরত গেছে') : ''}${g.admin_note ? ' · ' + esc(g.admin_note) : ''}</div>
          ${g.status === 'pending' ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <button class="btn btn-green" onclick="CO.reviewGift(${g.id}, true)">✅ অনুমোদন</button>
            <button class="btn btn-red" onclick="CO.reviewGift(${g.id}, false)">❌ বাতিল</button>
            <a class="btn btn-blue" target="_blank" rel="noopener" href="https://wa.me/${String(g.phone).replace(/\D/g, '').replace(/^0/, '880')}">💬 WhatsApp</a>
          </div>` : ''}
        </div>`;
      }).join('');
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message === notReady ? 'ডাটাবেসে পুরস্কারের সেটআপ এখনো করা হয়নি। gic_rewards_setup.sql ও gic_quiz_keys.sql Run করুন।' : e.message)}</div></div>`; }
  }
  async function loadComments() {
    const box = $('cc-list'); if (!box) return;
    const status = $('cc-filter')?.value || 'pending';
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      const list = (await call('admin_course_comments', { p_status: status })) || [];
      if (!list.length) { box.innerHTML = `<p style="color:var(--text-muted)">${status === 'pending' ? 'কোনো রিভিউ অপেক্ষায় নেই।' : 'কিছু পাওয়া যায়নি।'}</p>`; return; }
      box.innerHTML = list.map((c) => `<div style="border:1px solid var(--card-border);border-radius:14px;padding:12px 14px;margin-bottom:10px;background:rgba(255,255,255,.02)">
          <div style="font-weight:700;font-size:14.5px;">${esc(c.name)} · ${'★'.repeat(Math.max(1, Math.min(5, c.rating || 5)))}</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${esc(c.course_title || ('কোর্স ' + c.course_id))} · ${esc(fmt(c.created_at))}${c.student_id ? ' · ' + esc(c.student_id) : ''}</div>
          <div style="font-size:14px;margin-top:6px;white-space:pre-wrap;">${esc(c.message)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            ${c.approved ? '<span style="font-size:12.5px;color:var(--text-muted)">প্রকাশিত</span>' : `<button class="btn btn-green" onclick="CO.reviewComment(${c.id}, true)">অনুমোদন</button>`}
            <button class="btn btn-red" onclick="CO.reviewComment(${c.id}, false)">মুছে দিন</button>
          </div>
        </div>`).join('');
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }
  async function loadFeedback() {
    const box = $('cf-list'); if (!box) return;
    const status = $('cf-filter')?.value || 'new';
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      const list = (await call('admin_course_feedback', { p_status: status })) || [];
      if (!list.length) { box.innerHTML = `<p style="color:var(--text-muted)">${status === 'new' ? 'নতুন কোনো মতামত নেই।' : 'কিছু পাওয়া যায়নি।'}</p>`; return; }
      const bnN = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
      box.innerHTML = list.map((f) => `<div style="border:1px solid var(--card-border);border-radius:14px;padding:12px 14px;margin-bottom:10px;background:rgba(255,255,255,.02)">
          <div style="font-weight:700;font-size:14.5px;">${f.course_id ? esc(f.course_title || ('কোর্স ' + bnN(f.course_id))) : 'সাধারণ মতামত'}</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${esc(f.teacher_name)} · ${esc(fmt(f.created_at))}${f.status !== 'new' ? ' · ' + (f.status === 'fixed' ? 'ঠিক করা হয়েছে' : 'বাদ দেওয়া') : ''}</div>
          <div style="font-size:14px;margin-top:6px;white-space:pre-wrap;">${esc(f.note)}</div>
          ${f.admin_note ? `<div style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">নোট: ${esc(f.admin_note)}</div>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            ${f.course_id ? `<a class="btn btn-blue" target="_blank" rel="noopener" href="/?course=${encodeURIComponent(f.course_id)}">কোর্সটি খুলুন</a>` : ''}
            ${f.status !== 'fixed' ? `<button class="btn btn-green" onclick="CO.reviewFeedback(${f.id}, 'fixed')">ঠিক করেছি</button>` : ''}
            ${f.status === 'new' ? `<button class="btn btn-red" onclick="CO.reviewFeedback(${f.id}, 'dismissed')">বাদ দিন</button>` : `<button class="btn" onclick="CO.reviewFeedback(${f.id}, 'new')">আবার খুলুন</button>`}
          </div>
        </div>`).join('');
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }
  async function reviewFeedback(id, status) {
    const note = status === 'new' ? '' : (prompt(status === 'fixed' ? 'কী ঠিক করলেন (ঐচ্ছিক):' : 'কেন বাদ দিলেন (ঐচ্ছিক):', '') ?? null);
    if (note === null) return;
    try { await call('admin_review_course_feedback', { p_id: id, p_status: status, p_note: note }); await loadFeedback(); }
    catch (e) { alert(e.message); }
  }
  async function reviewComment(id, approve) {
    if (!approve && !confirm('রিভিউটি একেবারে মুছে দেবেন?')) return;
    try { await call('admin_review_course_comment', { p_id: id, p_approve: approve }); await loadComments(); }
    catch (e) { alert(e.message); }
  }
  async function reviewGift(id, approve) {
    const note = prompt(approve ? 'শিক্ষার্থীর জন্য নোট (যেমন: কোন উপহার দেওয়া হবে):' : 'বাতিলের কারণ (বাতিল করলে শিক্ষার্থীর পয়েন্ট ফেরত যাবে):', approve ? '' : 'যাচাইয়ে সন্তুষ্ট হওয়া যায়নি');
    if (note === null) return;
    try { const r = await call('admin_review_gift', { p_id: id, p_approve: approve, p_note: note }); if (!r.success) alert(r.message); await loadGifts(); }
    catch (e) { alert(e.message); }
  }

  async function uploadContent() {
    const out = $('co-content-msg'); const inp = $('co-content-file');
    const say = (h) => { if (out) out.innerHTML = h; };
    const f = inp && inp.files && inp.files[0];
    if (!f) { say('⚠️ আগে ফাইলটি বেছে নিন।'); return; }
    let rows;
    try {
      const j = JSON.parse(await f.text());
      rows = j && j.gic_course_content === 1 && Array.isArray(j.rows) ? j.rows : null;
    } catch (e) { rows = null; }
    if (!rows || !rows.length) { say('⚠️ এটি সঠিক কোর্স কনটেন্ট ফাইল নয়।'); return; }
    const BATCH = 20; let done = 0;
    try {
      for (let k = 0; k < rows.length; k += BATCH) {
        const r = await call('admin_import_course_content', { p_rows: rows.slice(k, k + BATCH) });
        if (!r || !r.success) throw new Error((r && r.message) || 'সেভ হয়নি');
        done += r.count;
        say(`⏳ আপলোড হচ্ছে... ${done} / ${rows.length} পার্ট`);
      }
      say(`✅ সম্পন্ন! ${done}টি পার্টের লেখা সেভ হয়েছে।`);
    } catch (e) { say(`❌ ${esc(e.message)} — (${done}টি সেভ হয়েছে; আবার চাপলে বাকিটা হবে)`); }
  }


  // ── GIC শিক্ষার্থীর ফ্রি অ্যাক্সেস আবেদন ───────────────────────────────
  const srStatus = { pending: ['শিক্ষকের উত্তরের অপেক্ষায়', '#f59e0b'], teacher_ok: ['শিক্ষক নিশ্চিত করেছেন', '#10b981'], teacher_no: ['শিক্ষক "না" বলেছেন', '#ef4444'], approved: ['অনুমোদিত, কোর্স খোলা', '#10b981'], rejected: ['বাতিল', '#94a3b8'] };
  let srItems = [];
  async function loadStudentReq() {
    const box = $('sr-list'); if (!box) return;
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      srItems = (await call('admin_student_requests')) || [];
      const open = srItems.filter((x) => x.status === 'pending' || x.status === 'teacher_ok').length;
      const b = $('sr-badge'); if (b) { b.textContent = open; b.style.display = open ? 'inline-block' : 'none'; }
      if (!srItems.length) { box.innerHTML = '<p style="color:var(--text-muted)">এখনো কোনো আবেদন নেই।</p>'; return; }
      box.innerHTML = srItems.map((r) => {
        const st = srStatus[r.status] || [r.status, '#94a3b8'];
        let wa = String(r.whatsapp || '').replace(/\D/g, ''); if (/^01\d{9}$/.test(wa)) wa = '88' + wa;
        return `<div style="border:1px solid var(--card-border);border-radius:14px;padding:14px 16px;margin-bottom:10px;background:rgba(255,255,255,.02)">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:700;font-size:15px;">${esc(r.student_name)} <span style="font-weight:400;color:var(--text-muted);font-size:13px;">· ${esc(r.email)}</span></div>
              <div style="font-size:13px;margin-top:4px;">শিক্ষক: <b>${esc(r.teacher_name || '—')}</b> · WhatsApp: ${esc(r.whatsapp)}</div>
              <div style="font-size:12.5px;margin-top:4px;"><span style="color:${st[1]};font-weight:700;">${esc(st[0])}</span> · ${esc(fmt(r.created_at))}${r.admin_note ? ' · ' + esc(r.admin_note) : ''}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              ${r.status !== 'approved' ? `<button class="btn btn-green" onclick="CO.reviewStudentReq(${r.id}, true)">অনুমোদন দিন</button>` : ''}
              ${r.status !== 'rejected' ? `<button class="btn btn-red" onclick="CO.reviewStudentReq(${r.id}, false)">${r.status === 'approved' ? 'বাতিল করুন' : 'বাতিল'}</button>` : ''}
              <a class="btn btn-blue" target="_blank" rel="noopener" href="https://wa.me/${esc(wa)}">WhatsApp</a>
            </div>
          </div></div>`;
      }).join('');
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }
  async function reviewStudentReq(id, approve) {
    const r = srItems.find((x) => x.id === id) || {};
    if (approve && r.status !== 'teacher_ok' && !confirm('শিক্ষক এখনো নিশ্চিত করেননি। তবুও অনুমোদন দেবেন?')) return;
    if (!approve && !confirm(r.status === 'approved' ? 'অনুমোদন বাতিল করলে তাঁর ফ্রি কোর্স বন্ধ হয়ে যাবে। নিশ্চিত?' : 'আবেদনটি বাতিল করবেন?')) return;
    try { const x = await call('admin_review_student_request', { p_id: id, p_approve: approve, p_note: '' }); if (!x.success) alert(x.message); }
    catch (e) { alert(e.message); }
    loadStudentReq();
  }

  // ── Gmail দিয়ে উপহার ──────────────────────────────────────────────────
  async function giftEmail() {
    const out = $('ga-msg');
    const email = ($('ga-email').value || '').trim();
    const course = parseInt($('ga-course').value || '0', 10);
    const months = parseInt($('ga-months').value || '0', 10);
    const note = ($('ga-note').value || '').trim();
    try {
      const r = await call('admin_gift_course', { p_email: email, p_course_id: course, p_months: months, p_note: note });
      if (!r.success) { out.style.color = 'var(--red)'; out.textContent = r.message; return; }
      out.style.color = 'var(--green)'; out.textContent = 'উপহার দেওয়া হয়েছে। তিনি এই Gmail দিয়ে কোর্স পেজে লগইন করলেই কোর্স খোলা পাবেন।';
      $('ga-email').value = ''; $('ga-note').value = '';
      loadEmailAccess();
    } catch (e) { out.style.color = 'var(--red)'; out.textContent = e.message; }
  }
  async function loadEmailAccess() {
    const box = $('ga-list'); if (!box) return;
    const sel = $('ga-course'), src = $('co-grant-course');
    if (sel && src && sel.options.length <= 1 && src.options.length > 1) {
      Array.from(src.options).slice(1).forEach((o) => { const n = document.createElement('option'); n.value = o.value; n.textContent = o.textContent; sel.appendChild(n); });
    }
    try {
      const list = (await call('admin_email_access_list')) || [];
      if (!list.length) { box.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">এখনো কাউকে দেওয়া হয়নি।</p>'; return; }
      box.innerHTML = list.map((g) => {
        const state = g.revoked ? '<span style="color:#94a3b8">বাতিল</span>' : g.expired ? '<span style="color:#f59e0b">মেয়াদ শেষ</span>' : '<span style="color:#10b981">চালু</span>';
        const until = g.expires_at ? ' · ' + esc(new Date(g.expires_at).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' })) + ' পর্যন্ত' : ' · সবসময়';
        return `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--card-border);padding:10px 0;font-size:13px;">
          <div><b>${esc(g.email)}</b> · ${esc(g.course_title || ('কোর্স #' + g.course_id))}${until}<br><span style="color:var(--text-muted)">${g.source === 'gic_student' ? 'GIC শিক্ষার্থী' : 'উপহার'} · ${esc(fmt(g.created_at))}${g.note ? ' · ' + esc(g.note) : ''}</span> · ${state}</div>
          ${!g.revoked ? `<button class="btn btn-red btn-sm" onclick="CO.revokeEmailAccess(${g.id})">বাতিল</button>` : ''}
        </div>`;
      }).join('');
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }
  async function revokeEmailAccess(id) {
    if (!confirm('এই উপহার বাতিল করলে তাঁর জন্য কোর্সটি বন্ধ হয়ে যাবে। নিশ্চিত?')) return;
    try { await call('admin_revoke_email_access', { p_id: id }); } catch (e) { alert(e.message); }
    loadEmailAccess();
  }

  // ── শিক্ষার্থী তালিকা ─────────────────────────────────────────────────
  let students = [];
  const bnN = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  async function loadStudents() {
    const box = $('st-list'); if (!box) return;
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try { students = (await call('admin_students_v2')) || []; renderStudents(); }
    catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }
  function renderStudents() {
    const box = $('st-list'); if (!box) return;
    const t = $('st-total'); if (t) t.textContent = '· মোট ' + bnN(students.length) + ' জন';
    const q = ($('st-q')?.value || '').trim().toLowerCase();
    const list = students.filter((s) => !q || (s.email || '').toLowerCase().includes(q) || (s.name || '').toLowerCase().includes(q) || (s.student_id || '').toLowerCase().includes(q) || (s.phone || '').includes(q));
    if (!list.length) { box.innerHTML = '<p style="color:var(--text-muted)">কাউকে পাওয়া যায়নি।</p>'; return; }
    box.innerHTML = list.slice(0, 200).map((s) => {
      const done = Array.isArray(s.completed) ? s.completed : [];
      const courses = new Set(done.map((k) => String(k).split('-')[0])).size;
      return `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--card-border);padding:10px 0;font-size:13.5px;${s.blocked ? 'opacity:.6' : ''}">
        <div style="min-width:0;display:flex;gap:10px;align-items:flex-start">${/^data:image\/(jpeg|webp);base64,/.test(s.photo || '') ? `<img src="${s.photo}" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex:0 0 40px">` : ''}<div style="min-width:0">${s.name ? `<b>${esc(s.name)}</b> · ` : ''}<b>${esc(s.email || s.phone || '—')}</b> <span style="color:var(--text-muted)">· ${esc(s.student_id || '')}</span>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px">যোগ দিয়েছেন ${esc(fmt(s.created_at))} · ${bnN(courses)}টি কোর্সে ${bnN(done.length)}টি পার্ট শেষ · ইলম পয়েন্ট ${bnN(s.xp || 0)}${s.grants ? ' · উপহার/ফ্রি অ্যাক্সেস আছে' : ''}${s.blocked ? ' · <span style="color:#ef4444">আটকানো</span>' : ''}</div>${s.name || s.photo ? `<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${s.name ? `<button class="btn btn-sm" onclick="CO.clearProfile('${esc(s.student_id)}', true, false)">নাম মুছুন</button>` : ''}${s.photo ? `<button class="btn btn-sm" onclick="CO.clearProfile('${esc(s.student_id)}', false, true)">ছবি মুছুন</button>` : ''}</div>` : ''}</div></div>
        <button class="btn ${s.blocked ? 'btn-green' : 'btn-red'} btn-sm" onclick="CO.blockStudent('${esc(s.student_id)}', ${!s.blocked})">${s.blocked ? 'আটকানো তুলে দিন' : 'আটকান'}</button>
      </div>`;
    }).join('');
  }
  async function clearProfile(id, clearName, clearPhoto) {
    if (!confirm(clearPhoto ? 'এই শিক্ষার্থীর ছবি মুছে ফেলবেন?' : 'এই শিক্ষার্থীর নাম মুছে ফেলবেন?')) return;
    try { await call('admin_clear_student_profile', { p_student_id: id, p_clear_name: !!clearName, p_clear_photo: !!clearPhoto }); } catch (e) { alert(e.message); }
    loadStudents();
  }
  async function blockStudent(id, block) {
    if (!confirm(block ? 'এই শিক্ষার্থীকে আটকাবেন? তিনি উপহার/ফ্রি কোর্স ও পুরস্কারের আবেদন করতে পারবেন না।' : 'আটকানো তুলে দেবেন?')) return;
    try { await call('admin_block_student', { p_student_id: id, p_blocked: block }); } catch (e) { alert(e.message); }
    loadStudents();
  }

  // ── কোর্সের হিসাব ──────────────────────────────────────────────────────
  let cstats = [], cstatsAll = false;
  async function loadCourseStats() {
    let box = $('cs-list');
    if (!box) {
      const anchor = $('st-list') && $('st-list').closest('.card');
      if (!anchor) return;
      const w = document.createElement('div');
      w.innerHTML = `<div class="card" style="margin-bottom:18px;"><h3 style="margin:0 0 6px;font-size:16px;">কোর্সের হিসাব</h3><p style="font-size:12px;color:var(--text-muted);margin:0 0 10px;">কোন কোর্স কতজন পড়ছেন (লগইন করা শিক্ষার্থী), কতজন শেষ করে সনদ নিয়েছেন, কত বিক্রি হয়েছে। শুধু আপনি দেখছেন।</p><div id="cs-list"></div></div>`;
      anchor.parentNode.insertBefore(w, anchor);
      box = $('cs-list');
    }
    try { cstats = (await call('admin_course_stats')) || []; renderCourseStats(); }
    catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }
  function renderCourseStats() {
    const box = $('cs-list'); if (!box) return;
    const list = cstats.filter((c) => cstatsAll || c.started || c.orders || c.certificates);
    const tot = cstats.reduce((a, c) => ({ s: a.s + c.started, o: a.o + c.orders, r: a.r + Number(c.revenue || 0), z: a.z + c.certificates }), { s: 0, o: 0, r: 0, z: 0 });
    box.innerHTML = `<div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:10px;font-size:13.5px"><span>মোট বিক্রি: <b style="color:var(--gold-light)">${bnN(tot.o)}টি · ৳${bnN(tot.r)}</b></span><span>সনদ দেওয়া হয়েছে: <b>${bnN(tot.z)}</b></span></div>` +
      (list.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;min-width:480px"><thead><tr style="text-align:left;color:var(--text-muted)"><th style="padding:6px">কোর্স</th><th>পড়ছেন</th><th>সনদ</th><th>বিক্রি</th><th>আয়</th><th>রিভিউ</th></tr></thead><tbody>${list.map((c) => `<tr style="border-top:1px solid var(--card-border)"><td style="padding:8px 6px">${esc(c.title)}</td><td>${bnN(c.started)}</td><td>${bnN(c.certificates)}</td><td>${bnN(c.orders)}</td><td>৳${bnN(c.revenue || 0)}</td><td>${bnN(c.reviews)}</td></tr>`).join('')}</tbody></table></div>` : '<p style="color:var(--text-muted);font-size:13px">এখনো কোনো হিসাব নেই।</p>') +
      `<button class="btn btn-sm btn-blue" style="margin-top:10px" onclick="CO.toggleStats()">${cstatsAll ? 'শুধু চালু কোর্স' : 'সব কোর্স দেখুন'}</button>`;
  }

  window.CO = { load: () => { loadOrders(); loadSettings().then(loadEmailAccess); loadGifts(); loadComments(); loadFeedback(); loadStudentReq(); loadStudents().then(loadCourseStats); }, loadStudents, toggleStats() { cstatsAll = !cstatsAll; renderCourseStats(); }, renderStudents, blockStudent, clearProfile, loadStudentReq, reviewStudentReq, giftEmail, loadEmailAccess, revokeEmailAccess, loadOrders, review, grant, saveSettings, refreshBadge, loadGifts, reviewGift, loadComments, reviewComment, loadFeedback, reviewFeedback, uploadContent };

  let tries = 0;
  const t = setInterval(() => { tries++; if (pwd() && client()) { clearInterval(t); refreshBadge(); loadStudentReq(); } else if (tries > 120) clearInterval(t); }, 2000);
})();
