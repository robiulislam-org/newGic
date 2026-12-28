// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — শিক্ষক যাচাই: কার প্রোফাইল শিক্ষার্থীরা দেখছে না, কেন, আর ভেরিফাইড টিক
// ("শিক্ষক তালিকা"র উপরে)। টিক দিলেই প্রোফাইল দেখায়, টিক তুললেই লুকায়; লগইন দুই অবস্থায়ই চলে।
// নতুন শিক্ষকের পুরো আইডি (NID-এর দুই পাশ বা পাসপোর্ট) জমা না থাকলে টিক দেওয়া যায় না, ডাটাবেসও আটকায়।
// সনদ না থাকলেও টিক দেওয়া যায়। এই নিয়মের আগে যুক্ত শিক্ষকদের (exempt) আইডি না থাকলেও প্রোফাইল দেখায়,
// তবে যাঁর শেষ তারিখ (due_on) বসানো, সেই তারিখের মধ্যে আইডি না দিলে নিজে থেকে লুকায়।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const day = (t) => { try { return new Date(t).toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long' }); } catch (e) { return ''; } };
  const dueBn = (d) => { try { return new Date(d + 'T00:00:00Z').toLocaleDateString('bn-BD', { timeZone: 'UTC', day: 'numeric', month: 'long' }); } catch (e) { return d; } };
  let list = [], loaded = false;

  async function call(fn, args) {
    const c = client(); if (!c || !pwd()) throw new Error('আগে ড্যাশবোর্ডে লগইন করুন।');
    const { data, error } = await c.rpc(fn, Object.assign({ pass_code: pwd() }, args || {}));
    if (error) throw new Error(error.message || 'সমস্যা হয়েছে');
    return typeof data === 'string' ? JSON.parse(data) : data;
  }

  function missing(t) {
    const m = [];
    if (!t.id_ok) m.push(t.nid_front && !t.nid_back ? 'NID-এর পেছনের পাশ নেই' : t.nid_back && !t.nid_front ? 'NID-এর সামনের পাশ নেই' : 'আইডি কার্ড নেই');
    if (!t.certs) m.push('সনদ নেই');
    return m;
  }
  const hiddenList = () => list.filter((t) => !t.verified && !t.deleted);
  const find = (id) => list.find((t) => String(t.id) === String(id));

  function css() {
    if ($('tva-css')) return;
    const s = document.createElement('style'); s.id = 'tva-css';
    s.textContent = `
      .tva-row{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:12px 0;border-top:1px solid rgba(255,255,255,.07)}
      .tva-row b{color:#fff;font-size:14.5px}
      .tva-chip{display:inline-block;font-size:11.5px;font-weight:700;padding:2px 9px;border-radius:20px;margin:4px 5px 0 0}
      .tva-no{background:rgba(245,158,11,.15);color:#fbbf24}.tva-ok{background:rgba(16,185,129,.15);color:#34d399}.tva-hid{background:rgba(244,63,94,.15);color:#fb7185}
      .tva-act{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .tva-tick{display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;font-size:13px;color:#e2e8f0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:9px 12px}
      .tva-tick input{width:20px;height:20px;accent-color:#10b981;cursor:pointer;margin:0}
      #tva-modal{position:fixed;inset:0;z-index:100000;background:rgba(2,6,14,.82);display:none;align-items:flex-start;justify-content:center;padding:16px;overflow:auto}
      #tva-modal>div{width:100%;max-width:640px;background:#0d1626;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:18px;margin:auto}
      .tva-pics{display:flex;gap:12px;flex-wrap:wrap;margin:8px 0 16px}
      .tva-pics a{width:130px;text-align:center;font-size:12px;color:#cbd5e1;text-decoration:none}
      .tva-pics img{width:130px;height:96px;object-fit:cover;border-radius:8px;border:1px solid rgba(255,255,255,.2);display:block;margin-bottom:4px;background:#fff}`;
    document.head.appendChild(s);
  }

  function mount() {
    if ($('tva-card')) return true;
    const view = $('tc-view-list'), before = $('tc-loading'); if (!view || !before) return false;
    css();
    const c = document.createElement('div'); c.className = 'card'; c.id = 'tva-card'; c.style.marginBottom = '20px';
    view.insertBefore(c, before);
    const m = document.createElement('div'); m.id = 'tva-modal'; m.innerHTML = '<div role="dialog" aria-modal="true" id="tva-box"></div>';
    m.addEventListener('click', (e) => { if (e.target === m) close(); });
    document.body.appendChild(m);
    return true;
  }

  // আইডি না থাকলে টিক বন্ধ
  const can = (t) => t.id_ok || t.exempt;
  const locked = (t) => !can(t) && !t.verified;
  const tick = (t, attr, text, style) => `<label class="tva-tick" style="${style || ''}${locked(t) ? 'opacity:.55;cursor:not-allowed' : ''}" ${locked(t) ? 'title="আইডি কার্ড জমা হলে টিক দেওয়া যাবে"' : ''}><input type="checkbox" ${attr} ${t.verified ? 'checked' : ''} ${locked(t) ? 'disabled' : ''}>${text}</label>`;

  function row(t) {
    const miss = missing(t);
    const chips = [t.verified ? '<span class="tva-chip tva-ok">শিক্ষার্থীরা দেখছে</span>' : '<span class="tva-chip tva-hid">শিক্ষার্থীরা দেখছে না</span>',
      t.requested_at && !t.verified ? `<span class="tva-chip" style="background:#f59e0b;color:#000">প্রোফাইল চালুর অনুরোধ পাঠিয়েছেন, ${day(t.requested_at)}</span>` : '',
      t.due_on && !(t.verified && t.id_ok) ? `<span class="tva-chip tva-hid">${t.verified ? 'আইডির শেষ তারিখ ' + dueBn(t.due_on) : 'শেষ তারিখ ' + dueBn(t.due_on) + ' পার হয়েছে'}</span>` : '',
      !t.is_active ? '<span class="tva-chip tva-hid">আপনি হাইড করে রেখেছেন</span>' : '',
      ...miss.map((x) => `<span class="tva-chip tva-no">${x}</span>`),
      !miss.length ? '<span class="tva-chip tva-ok">আইডি ও সনদ জমা আছে</span>' : ''].join('');
    const login = !t.has_login ? 'লগইন পিন দেওয়া হয়নি' : t.last_login_at ? 'শেষ লগইন ' + day(t.last_login_at) : 'এখনো একবারও লগইন করেননি';
    const sub = [t.id_submitted_at ? 'আইডি জমা দিয়েছেন ' + day(t.id_submitted_at) : '', login].filter(Boolean).join(' · ');
    return `<div class="tva-row"><div style="flex:1;min-width:220px"><b>${esc(t.name)}</b><div>${chips}</div><div style="font-size:12px;color:var(--text-muted);margin-top:5px">${sub}</div></div>
      <div class="tva-act"><button type="button" class="btn btn-sm" data-tva-open="${t.id}" style="background:rgba(58,134,200,.15);color:var(--blue-light);border:1px solid rgba(58,134,200,.3);padding:9px 12px">কাগজ দেখুন</button>
      ${tick(t, `data-tva-set="${t.id}"`, 'ভেরিফাইড')}</div></div>`;
  }

  function render() {
    if (!mount()) return;
    const wait = hiddenList(), ready = wait.filter((t) => t.id_ok), done = list.filter((t) => t.verified && !t.deleted);
    wait.sort((a, b) => (!!b.requested_at - !!a.requested_at) || (b.id_ok - a.id_ok) || (String(b.id_submitted_at || '') > String(a.id_submitted_at || '') ? 1 : -1));
    const due = done.filter((t) => t.due_on && !t.id_ok);
    const fresh = done.filter((t) => t.id_submitted_at && Date.now() - new Date(t.id_submitted_at) < 30 * 86400000 && !due.includes(t));
    const wasOpen = $('tva-done') && $('tva-done').open;
    $('tva-card').innerHTML = `
      <h3 style="margin:0 0 4px;font-size:16px">যাচাই: কার প্রোফাইল শিক্ষার্থীরা দেখছে না</h3>
      <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 6px;line-height:1.7">"ভেরিফাইড" টিক দিলেই প্রোফাইল শিক্ষার্থীরা দেখবে, টিক তুললে লুকাবে। নতুন শিক্ষকের আইডি কার্ড জমা না থাকলে টিক দেওয়া যাবে না, শুধু সনদ না থাকলে দেওয়া যাবে। লুকানো থাকলেও শিক্ষক লগইন করে নিজের পাতা থেকে আইডি জমা দিতে পারেন।</p>
      ${wait.length ? `<div style="font-weight:700;font-size:13px;color:#fbbf24;margin:8px 0">${bn(wait.length)} জনের প্রোফাইল দেখা যাচ্ছে না${ready.length ? `, এর মধ্যে ${bn(ready.length)} জনের আইডি জমা আছে` : ''}</div>` + wait.map(row).join('') : '<p style="font-size:13.5px;color:var(--green);margin:10px 0">যাচাইয়ের অপেক্ষায় কেউ নেই।</p>'}
      ${due.length ? `<div style="font-weight:700;font-size:13px;color:#fbbf24;margin:16px 0 8px;line-height:1.7">আইডি দেওয়ার শেষ তারিখ বসানো: ${bn(due.length)} জন। এর মধ্যে পুরো আইডি না দিলে প্রোফাইল নিজে থেকে লুকাবে</div>` + due.map(row).join('') : ''}
      ${fresh.length ? `<div style="font-weight:700;font-size:13px;color:#7dd3fc;margin:16px 0 8px">আগের শিক্ষক, গত ৩০ দিনে আইডি জমা দিয়েছেন: ${bn(fresh.length)} জন, দেখে নিন</div>` + fresh.map(row).join('') : ''}
      <details id="tva-done" style="margin-top:12px" ${wasOpen ? 'open' : ''}><summary style="cursor:pointer;font-weight:700;font-size:13.5px;color:#cbd5e1;padding:8px 0">ভেরিফাইড শিক্ষক: ${bn(done.length)} জন (কার কী কাগজ নেই দেখুন)</summary>${done.filter((t) => !due.includes(t) && !fresh.includes(t)).map(row).join('')}</details>`;
    $('tva-card').querySelectorAll('[data-tva-open]').forEach((b) => b.onclick = () => open(b.dataset.tvaOpen));
    $('tva-card').querySelectorAll('[data-tva-set]').forEach((b) => b.onchange = () => set(b.dataset.tvaSet, b.checked, b));
    badge();
  }

  // সাইডবার ও "আজকের কাজ": আইডি জমা পড়েছে কিন্তু টিক বাকি
  function badge() {
    const nav = $('nav-teachers') || document.querySelector('#sidebar .nav-item[onclick*="teachers"]'); let b = $('tv-badge');
    if (!b && nav) { b = document.createElement('span'); b.id = 'tv-badge'; b.style.cssText = 'display:none;background:#f59e0b;color:#000;font-size:10px;padding:1px 6px;border-radius:10px;margin-left:4px;font-weight:700;'; b.title = 'আইডি জমা, যাচাই বাকি'; nav.appendChild(b); }
    if (!b) return;
    const n = hiddenList().filter((t) => t.id_ok).length; b.textContent = n; b.style.display = n ? 'inline-block' : 'none';
  }

  async function load() {
    if (!pwd() || !client()) return;
    try { list = (await call('admin_teacher_verifications')) || []; loaded = true; render(); try { filterAdminTeachers(); } catch (e) {} }
    catch (e) { if (mount()) $('tva-card').innerHTML = `<p style="font-size:13px;color:var(--text-muted);margin:0">যাচাইয়ের তালিকা আনা গেল না: ${esc(e.message)}</p>`; }
  }

  async function set(id, on, box) {
    const t = find(id); const miss = t ? missing(t) : [];
    const name = t ? t.name : 'এই শিক্ষক';
    const q = on ? `${name}-কে ভেরিফাইড করবেন? সাথে সাথে শিক্ষার্থীরা প্রোফাইল দেখতে পাবে।${miss.length ? `\n\nজমা নেই: ${miss.join(', ')}।` : ''}`
                 : `${name}-এর ভেরিফাইড টিক তুলে দেবেন? প্রোফাইল শিক্ষার্থীদের থেকে লুকিয়ে যাবে। শিক্ষক লগইন করতে পারবেন।`;
    if (!confirm(q)) { if (box) box.checked = !on; return false; }
    if (box) box.disabled = true;
    try {
      const r = await call('admin_set_teacher_verified', { p_teacher_id: Number(id), p_verified: on });
      if (!r || !r.success) throw new Error((r && r.message) || 'সংরক্ষণ হয়নি');
      try { const a = allAdminTeachers.find((x) => String(x.id) === String(id)); if (a) { a.is_verified = on; filterAdminTeachers(); } } catch (e) {}
      try { toast(on ? `✅ ${name} এখন ভেরিফাইড, প্রোফাইল দেখা যাচ্ছে` : `${name}-এর প্রোফাইল লুকানো হয়েছে`, 'ok'); } catch (e) {}
      close(); await load(); return true;
    } catch (e) { alert('সংরক্ষণ হয়নি: ' + e.message); if (box) { box.checked = !on; box.disabled = false; } return false; }
  }

  function close() { const m = $('tva-modal'); if (m) { m.style.display = 'none'; $('tva-box').innerHTML = ''; } }
  const okImg = (u) => typeof u === 'string' && (/^data:image\/(jpeg|png|webp|gif|jpg);base64,/i.test(u) || /^https:\/\//i.test(u));
  const pic = (u, cap) => okImg(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${esc(cap)}">${esc(cap)}</a>` : '';

  async function open(id) {
    if (!mount()) return;
    if (!find(id)) await load();
    const t = find(id); if (!t) return;
    const box = $('tva-box'); $('tva-modal').style.display = 'flex';
    const head = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:12px"><h3 style="margin:0;font-size:17px;color:#fff">${esc(t.name)}</h3><button type="button" class="btn btn-sm" id="tva-x" aria-label="বন্ধ করুন" style="background:rgba(255,255,255,.08);color:#fff;min-width:44px;min-height:40px">✕</button></div>`;
    box.innerHTML = head + '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>'; $('tva-x').onclick = close;
    try {
      const d = await call('admin_teacher_papers', { p_teacher_id: Number(id) });
      const a = d.from_teacher || {}, b = d.from_application || {};
      const ids = [pic(a.nid_front, 'NID সামনে (নতুন)'), pic(a.nid_back, 'NID পেছনে (নতুন)'), pic(a.passport, 'পাসপোর্ট (নতুন)'),
                   pic(b.nid_front, 'NID সামনে'), pic(b.nid_back, 'NID পেছনে'), pic(b.passport, 'পাসপোর্ট')].join('');
      const seen = new Set(), cs = [];
      (d.certs || []).forEach((c) => { if (!seen.has(c.image)) { seen.add(c.image); cs.push(pic(c.image, (c.title || 'সনদ') + (c.status === 'pending' ? ' (অনুমোদন বাকি)' : ''))); } });
      (Array.isArray(b.certs) ? b.certs : []).forEach((c) => { const im = (c && c.image) || c; if (!seen.has(im)) { seen.add(im); cs.push(pic(im, (c && c.title) || 'সনদ')); } });
      const none = (x) => `<p style="font-size:13px;color:#fbbf24;margin:6px 0 16px">${x}</p>`;
      box.innerHTML = head + `
        <b style="font-size:13.5px">পরিচয়পত্র</b>${ids ? `<div class="tva-pics">${ids}</div>` : none('কোনো আইডি জমা নেই।')}
        <b style="font-size:13.5px">সনদ</b>${cs.join('') ? `<div class="tva-pics">${cs.join('')}</div>` : none('কোনো সনদ জমা নেই।')}
        ${missing(t).length ? `<p style="font-size:13px;color:#cbd5e1;margin:0 0 12px;line-height:1.7">বাকি আছে: ${missing(t).join(', ')}। ${can(t) ? (t.verified ? 'শিক্ষক লগইন করলে নিজের পাতায় এগুলো দেওয়ার ভদ্র অনুরোধ দেখবেন।' : 'তবু টিক দিতে পারেন।') : 'আইডি জমা হলে টিক দিতে পারবেন। শিক্ষক লগইন করে নিজের পাতার উপরেই আইডি দেওয়ার জায়গা পাবেন।'}</p>` : ''}
        ${tick(t, 'id="tva-mset"', 'ভেরিফাইড (শিক্ষার্থীরা প্রোফাইল দেখবে)', 'width:100%;box-sizing:border-box;font-size:15px;padding:14px;')}`;
      $('tva-x').onclick = close;
      $('tva-mset').onchange = (e) => set(id, e.target.checked, e.target);
    } catch (e) { box.innerHTML = head + `<p style="color:var(--red)">${esc(e.message)}</p>`; $('tva-x').onclick = close; }
  }

  // অনুমোদনের পরপরই টিকের মান বসানো (অনুমোদনের বাক্সের টিক)
  async function afterApprove(teacherId, on) {
    const r = await call('admin_set_teacher_verified', { p_teacher_id: Number(teacherId), p_verified: !!on });
    if (!r || !r.success) throw new Error((r && r.message) || 'টিক বসেনি');
    load(); return true;
  }

  function hook() {
    if (window.__tvaHook || typeof window.loadTeachersAdmin !== 'function') return !!window.__tvaHook;
    window.__tvaHook = true;
    const o = window.loadTeachersAdmin;
    window.loadTeachersAdmin = async function () { const r = await o.apply(this, arguments); load(); return r; };
    return true;
  }
  hook();
  // লগইনের পর একবার, যাতে "আজকের কাজ"-এ সংখ্যাটা আসে
  let n = 0; const t = setInterval(() => { hook(); if (pwd() && client()) { clearInterval(t); if (!loaded) load(); } else if (++n > 400) clearInterval(t); }, 2500);
  window.TVA = { load, open, set, afterApprove, idOk: (id) => { const t = find(id); return t ? !!t.id_ok : null; }, canVerify: (id) => { const t = find(id); return t ? !!can(t) : null; } };
})();
