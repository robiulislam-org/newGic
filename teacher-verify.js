/* Global Islamic Care — শিক্ষকের নিজের পাতা: "প্রোফাইল দেখাচ্ছে না কেন" ও পরিচয়পত্র জমা
   যাঁর প্রোফাইল চালু আছে কিন্তু NID বা সনদ জমা নেই, তিনি শুধু একটা ভদ্র অনুরোধ দেখেন।
   teacher-login.html-এর token, rpc, $, esc ব্যবহার করে।
   অ্যাডমিন যাচাইয়ের টিক না দেওয়া পর্যন্ত প্রোফাইল শিক্ষার্থীরা দেখে না; কাগজ জমা দিলেই নিজে থেকে চালু হয় না।
   জমা দেওয়া ছবি এই পাতায় আর ফেরত আসে না, শুধু "জমা আছে" দেখায়। */
(function () {
  'use strict';
  const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_RAW = 15 * 1024 * 1024, MAX_OUT = 1400000;
  const KINDS = { nid_front: 'NID সামনের পাশ', nid_back: 'NID পেছনের পাশ', passport: 'পাসপোর্টের ছবির পাতা' };
  const el = (id) => document.getElementById(id);
  const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  // '2027-01-12' → ১২ জানুয়ারি ২০২৭ (ফোনের সময় অঞ্চল যা-ই হোক, তারিখ বদলায় না)
  const dateBn = (d) => { try { return new Date(d + 'T00:00:00Z').toLocaleDateString('bn-BD', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).replace(/,/g, ''); } catch (e) { return d; } };
  let st = null, mode = 'nid', note = null;

  function css() {
    if (el('tv-css')) return;
    const s = document.createElement('style'); s.id = 'tv-css';
    s.textContent = `
      #tvCard{border:0;border-top:5px solid var(--gold);background:#fff}
      .tv-why{background:var(--amber-bg);border-radius:10px;padding:12px 14px;margin:10px 0 14px;font-size:15px;line-height:1.7;color:var(--amber)}
      .tv-ask{font-size:15.5px;line-height:1.85;color:#3c4763;margin:8px 0 14px}
      .tv-step{display:flex;gap:12px;align-items:flex-start;padding:14px 0;border-top:1px solid var(--line)}
      .tv-dot{flex:0 0 30px;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;background:var(--blue-soft);color:var(--blue)}
      .tv-dot.ok{background:var(--green-bg);color:var(--green)}
      .tv-step b{display:block;font-size:16px;line-height:1.5}
      .tv-step small{display:block;color:var(--muted);font-size:14px;line-height:1.6}
      .tv-tabs{display:flex;gap:4px;margin:12px 0;padding:4px;border-radius:12px;background:var(--blue-soft)}
      .tv-tabs button{flex:1;min-height:44px;padding:8px;border:0;border-radius:9px;background:none;font:inherit;font-weight:700;font-size:15px;color:var(--muted);cursor:pointer}
      .tv-tabs button.on{background:#fff;color:var(--blue)}
      .tv-slot{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1.5px dashed #b9c6e2;border-radius:10px;padding:12px 14px;margin-bottom:10px;background:#fff}
      .tv-slot.ok{border-style:solid;border-color:#a7e3c4;background:#f3fdf8}
      .tv-slot span{font-weight:700;font-size:15px;line-height:1.4}
      .tv-slot em{display:block;font-style:normal;font-weight:600;font-size:13.5px;color:var(--muted)}
      .tv-slot.ok em{color:var(--green)}
      .tv-slot .btn{margin-top:0;width:auto;flex:none;white-space:nowrap}
      .tv-safe{display:flex;gap:9px;font-size:14px;color:var(--muted);line-height:1.65;margin:4px 0 0}
      .tv-safe svg{width:20px;height:20px;margin-top:2px;color:var(--green)}`;
    document.head.appendChild(s);
  }

  function mount() {
    let c = el('tvCard'); if (c) return c;
    css();
    const view = el('tvSlot'); if (!view) return null;
    c = document.createElement('div'); c.className = 'card'; c.id = 'tvCard'; c.style.display = 'none';
    // নিজের পাতার সবার উপরে, যাতে লগইন করেই চোখে পড়ে
    view.insertBefore(c, view.firstChild);
    return c;
  }

  function slot(kind) {
    const has = !!st[kind];
    return `<div class="tv-slot ${has ? 'ok' : ''}"><span>${KINDS[kind]}<em>${has ? '✓ জমা আছে' : 'এখনো দেওয়া হয়নি'}</em></span>
      <button type="button" class="btn ${has ? 'ghost ' : ''}small" data-tv="${kind}">${has ? 'বদলান' : 'ছবি দিন'}</button></div>`;
  }

  function render() {
    const c = mount(); if (!c) return;
    // যাচাই শেষ আর সব কাগজও আছে: কিছু দেখানোর দরকার নেই
    if (!st || (st.verified && st.id_ok && st.certs > 0)) { c.style.display = 'none'; return; }
    c.className = 'card' + (st.verified ? ' ask' : '');
    const idBox = `
      <div class="tv-tabs"><button type="button" data-tv-mode="nid" class="${mode === 'nid' ? 'on' : ''}">NID কার্ড</button><button type="button" data-tv-mode="passport" class="${mode === 'passport' ? 'on' : ''}">পাসপোর্ট</button></div>
      ${mode === 'nid' ? slot('nid_front') + slot('nid_back') : slot('passport')}
      <p class="tv-safe"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/></svg><span>এই ছবি শুধু অ্যাডমিন দেখবেন। শিক্ষার্থী বা অভিভাবক কখনো দেখবেন না। পুরো কার্ড যেন ছবিতে আসে আর লেখা পরিষ্কার পড়া যায়।</span></p>
      <input type="file" id="tvFile" accept="image/jpeg,image/png,image/webp" style="display:none">
      <div class="msg" id="tvMsg"></div>`;
    const certBtn = `<button type="button" class="btn ghost small" style="margin-top:8px" id="tvCert">${st.certs > 0 ? 'আরও সনদ দিন' : 'সনদের ছবি দিন'}</button>`;
    if (st.verified) {
      // আগের শিক্ষক: প্রোফাইল চালুই আছে, শুধু যা বাকি তার অনুরোধ
      const idLeft = st.id_ok ? '' : st.nid_front && !st.nid_back ? 'NID কার্ডের পেছনের পাশের ছবি' : st.nid_back && !st.nid_front ? 'NID কার্ডের সামনের পাশের ছবি' : 'NID কার্ডের (বা পাসপোর্টের) ছবি';
      const due = !st.id_ok && st.due_on ? dateBn(st.due_on) : '';
      const left = [idLeft, st.certs > 0 ? '' : 'সনদের ছবি'].filter(Boolean).join(' আর ');
      c.innerHTML = `
        <h2 style="margin-top:0">আপনার কাছে একটি বিনীত অনুরোধ</h2>
        <p class="tv-ask">সম্মানিত শিক্ষক, আপনি Global Islamic Care-এর সাথে আছেন, এজন্য আমরা আন্তরিকভাবে কৃতজ্ঞ। অভিভাবকদের আস্থার জন্য আমরা প্রত্যেক শিক্ষকের কাগজপত্র গুছিয়ে রাখছি। আপনার <b>${left}</b> এখনো এখানে জমা নেই। ${due
          ? `অনুগ্রহ করে <b>${due}</b> তারিখের মধ্যে ${idLeft} নিচ থেকে দিয়ে দেবেন। এর মধ্যে না পেলে আপনার প্রোফাইল শিক্ষার্থীদের দেখানো সাময়িকভাবে বন্ধ থাকবে, পরে দিলে আমরা দেখে আবার চালু করে দেব, ইনশাআল্লাহ।`
          : 'সুবিধামতো সময়ে নিচ থেকে দিয়ে দিলে আমাদের অনেক উপকার হবে।'} জাযাকাল্লাহু খাইরান।</p>
        ${st.id_ok ? '' : idBox}${st.certs > 0 ? '' : certBtn}`;
    } else {
      const due = st.time_over && st.due_on ? dateBn(st.due_on) : '';
      const step = (n, ok, title, sub, body) => `<div class="tv-step"><div class="tv-dot ${ok ? 'ok' : ''}">${ok ? '✓' : n}</div><div style="flex:1;min-width:0"><b>${title}</b><small>${sub}</small>${body || ''}</div></div>`;
      const idStep = step('১', st.id_ok, 'পরিচয়পত্র দিন', st.id_ok ? 'জমা হয়েছে।' : 'NID-এর দুই পাশ, অথবা পাসপোর্ট।', idBox);
      const certStep = step('২', st.certs > 0, 'সনদ দিন (থাকলে)', st.certs > 0 ? bn(st.certs) + 'টি সনদ জমা আছে।' : 'হিফজ, দাওরা বা অন্য সনদের ছবি। সনদ দিলে অভিভাবকদের ভরসা বাড়ে।', certBtn);
      if (due) {
        // সময় দেওয়া হয়েছিল, তারিখ পার হয়েছে: কারণ বলে দেওয়া, আর পরে দেওয়ার ও চালুর অনুরোধের সুযোগ
        const sent = st.id_ok && st.requested_at;
        c.innerHTML = `
          <h2 style="margin-top:0">আপনার প্রোফাইল আপাতত বন্ধ আছে</h2>
          <p class="tv-ask">সম্মানিত শিক্ষক, পরিচয়পত্র জমা দেওয়ার জন্য <b>${due}</b> পর্যন্ত সময় রাখা হয়েছিল। ওই তারিখের মধ্যে সেটা আমাদের কাছে পৌঁছায়নি, তাই আপনার প্রোফাইল শিক্ষার্থীদের দেখানো আপাতত বন্ধ আছে। ${sent
            ? 'আপনার পরিচয়পত্র আর প্রোফাইল চালুর অনুরোধ আমরা পেয়েছি, জাযাকাল্লাহু খাইরান। দেখে চালু করে দেব, ইনশাআল্লাহ।'
            : st.id_ok ? 'আপনার পরিচয়পত্র এখন জমা হয়েছে, জাযাকাল্লাহু খাইরান। এবার নিচ থেকে প্রোফাইল চালুর অনুরোধ পাঠান। আমরা দেখে আবার চালু করে দেব, ইনশাআল্লাহ।'
            : 'চিন্তার কিছু নেই, এখনো দেওয়া যাবে। নিচে পরিচয়পত্রের ছবি দিন, তারপর প্রোফাইল চালুর অনুরোধ পাঠান। আমরা দেখে আবার চালু করে দেব, ইনশাআল্লাহ।'}</p>
          ${idStep}${certStep}
          ${step('৩', sent, 'প্রোফাইল চালুর অনুরোধ', sent ? 'অনুরোধ পাঠানো হয়েছে।' : st.id_ok ? 'পরিচয়পত্র জমা হয়েছে, এবার অনুরোধ পাঠান।' : 'আগে পরিচয়পত্র দিন, তারপর এই বাটন চালু হবে।',
            sent ? '' : `<button type="button" class="btn small" id="tvReq" style="margin-top:8px" ${st.id_ok ? '' : 'disabled'}>প্রোফাইল চালুর অনুরোধ পাঠান</button><div class="msg" id="tvReqMsg"></div>`)}`;
      } else {
        const why = !st.id_ok
          ? '<b>কারণ:</b> আপনার পরিচয়পত্র (NID-এর দুই পাশ বা পাসপোর্ট) এখনো জমা নেই। নিচে ছবি দিন। অ্যাডমিন দেখে যাচাই করলেই প্রোফাইল চালু হবে, ইনশাআল্লাহ।'
          : '<b>কারণ:</b> আপনার পরিচয়পত্র জমা হয়েছে, এখন অ্যাডমিনের যাচাই বাকি। যাচাই হলেই প্রোফাইল চালু হবে, ইনশাআল্লাহ।';
        c.innerHTML = `
          <h2 style="margin-top:0">আপনার প্রোফাইল এখন শিক্ষার্থীরা দেখছে না</h2>
          <div class="tv-why">${why}</div>
          ${idStep}${certStep}
          ${step('৩', false, 'অ্যাডমিনের যাচাই', st.id_ok ? 'আইডি জমা হয়েছে, জাযাকাল্লাহু খাইরান। আমরা দেখে প্রোফাইল চালু করব।' : 'কাগজ দেখে আমরা যাচাই করব। তখন এই লেখাটা চলে যাবে আর প্রোফাইল চালু হবে।')}`;
      }
    }
    c.style.display = '';
    if (note) { const m = el('tvMsg'); if (m) { m.textContent = note[0]; m.className = 'msg ' + (note[1] ? 'ok' : 'err'); } }
    c.querySelectorAll('[data-tv-mode]').forEach((b) => b.onclick = () => { mode = b.dataset.tvMode; note = null; render(); });
    c.querySelectorAll('[data-tv]').forEach((b) => b.onclick = () => { const f = el('tvFile'); f.onchange = () => pick(f, b.dataset.tv, b); f.click(); });
    const cert = el('tvCert'); if (cert) cert.onclick = () => { goTab('profile'); const t = el('tcCard'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    const rq = el('tvReq'); if (rq) rq.onclick = () => request(rq);
  }

  function say(t, ok) { note = t ? [t, ok] : null; const m = el('tvMsg'); if (m) { m.textContent = t || ''; m.className = 'msg' + (t ? (ok ? ' ok' : ' err') : ''); } }

  function pick(input, kind, btn) {
    const f = input.files && input.files[0]; input.value = '';
    if (!f) return;
    say('');
    if (TYPES.indexOf(f.type) < 0) return say('শুধু JPG, PNG বা WEBP ছবি দেওয়া যাবে।');
    if (f.size > MAX_RAW) return say('ছবিটি ১৫ MB-এর বেশি বড়। একটু ছোট ছবি দিন।');
    const url = URL.createObjectURL(f), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); say('ছবিটি পড়া যায়নি। অন্য একটি ছবি দিন।'); };
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      let q = 0.85, out = c.toDataURL('image/jpeg', q);
      while (out.length > MAX_OUT && q > 0.35) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      if (out.length > MAX_OUT) return say('ছবিটি ছোট করা গেল না। অন্য একটি ছবি দিন।');
      send(kind, out, btn);
    };
    img.src = url;
  }

  async function send(kind, image, btn) {
    const label = btn.textContent; btn.disabled = true; btn.textContent = 'জমা হচ্ছে...';
    try {
      const r = await rpc('teacher_submit_id', { p_token: token, p_kind: kind, p_image: image });
      if (!r || !r.success) { btn.disabled = false; btn.textContent = label; return say((r && r.message) || 'জমা হয়নি। আবার চেষ্টা করুন।'); }
      st = r;
      note = [r.id_ok ? (r.time_over && !r.verified ? 'পরিচয়পত্র জমা হয়েছে। এবার নিচ থেকে প্রোফাইল চালুর অনুরোধ পাঠান।' : 'পরিচয়পত্র জমা হয়েছে, জাযাকাল্লাহু খাইরান।') : KINDS[kind] + ' জমা হয়েছে। এবার অন্য পাশটা দিন।', true];
      render();
    } catch (e) { btn.disabled = false; btn.textContent = label; if (!e || e.message !== 'expired') say('জমা হয়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।'); }
  }

  async function request(btn) {
    const m = el('tvReqMsg'), bad = (t) => { btn.disabled = false; if (m) { m.textContent = t; m.className = 'msg err'; } };
    btn.disabled = true;
    try {
      const r = await rpc('teacher_request_show', { p_token: token });
      if (!r || !r.success) return bad((r && r.message) || 'অনুরোধ যায়নি। আবার চেষ্টা করুন।');
      st = r; note = null; render();
    } catch (e) { if (!e || e.message !== 'expired') bad('অনুরোধ যায়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।'); }
  }

  async function load() {
    try {
      const r = await rpc('teacher_verification', { p_token: token });
      if (!r || !r.success) return;
      st = r; if (r.passport && !r.nid_front && !r.nid_back) mode = 'passport';
      render();
    } catch (e) {}
  }

  const prev = window.gicTeacherPanel;
  window.gicTeacherPanel = function (r, p) { const out = prev ? prev(r, p) : undefined; note = null; load(); return out; };
  window.TVERIFY = { refresh: load };
})();
