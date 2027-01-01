/* Global Islamic Care — শিক্ষকের নিজের পাতা: সনদের ছবি যোগ ও "সনদ দেখাতে রাজি কিনা"
   teacher-login.html-এর token, rpc, $, esc ব্যবহার করে। প্রতিটি সনদ অ্যাডমিন অনুমোদন দিলে,
   আর শিক্ষক রাজি থাকলে, তবেই প্রোফাইলে দেখায়। */
(function () {
  'use strict';
  const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_RAW = 15 * 1024 * 1024;   // ফোনের বড় ছবিও চলবে, পাঠানোর আগে ছোট করা হয়
  const MAX_OUT = 1400000;            // ডাটাবেসের সীমার (১৫ লাখ অক্ষর) নিচে
  let state = { items: [], consent: null }, pickData = null;

  const h = (s) => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const el = (id) => document.getElementById(id);
  function say(id, text, ok) { const m = el(id); if (!m) return; m.textContent = text; m.className = 'msg ' + (ok ? 'ok' : 'err'); }

  function css() {
    if (el('tc-css')) return;
    const st = document.createElement('style'); st.id = 'tc-css';
    st.textContent = `
      .tc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:16px;margin:14px 0}
      .tc-it{min-width:0}
      .tc-it img{width:100%;height:180px;object-fit:cover;border-radius:10px;border:1px solid var(--line);display:block;background:var(--blue-soft);cursor:zoom-in}
      .tc-pill{display:inline-block;margin-top:6px;font-size:13px;font-weight:700;line-height:1.4;padding:4px 10px;border-radius:8px}
      .tc-wait{background:var(--amber-bg);color:var(--amber)}.tc-ok{background:var(--green-bg);color:var(--green)}.tc-no{background:var(--red-bg);color:var(--red)}.tc-off{background:#eef1f7;color:var(--muted)}
      .tc-note{font-size:13.5px;color:var(--muted);margin-top:4px;line-height:1.55}
      .tc-consent{display:flex;gap:12px;align-items:flex-start;background:var(--blue-soft);border-radius:12px;padding:14px;margin:12px 0;cursor:pointer;font-weight:600;line-height:1.55}
      .tc-consent input{width:24px;height:24px;margin-top:1px;flex:none;accent-color:var(--blue)}
      #tcPreview{max-width:220px;max-height:260px;border-radius:10px;border:1px solid var(--line);margin-top:10px;display:none}
      #tcView{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);display:none;align-items:center;justify-content:center;padding:14px}
      #tcView img{max-width:96vw;max-height:88vh;object-fit:contain;border-radius:8px;background:#fff}
      #tcView button{position:fixed;top:12px;right:12px;min-width:48px;min-height:48px;border-radius:12px;border:0;background:#fff;font-size:22px;cursor:pointer}
    `;
    document.head.appendChild(st);
  }

  function mount() {
    if (el('tcCard')) return el('tcCard');
    css();
    const after = el('editForm') || el('profileView');
    if (!after) return null;
    const card = document.createElement('div');
    card.className = 'card'; card.id = 'tcCard';
    card.innerHTML = `
      <h2 style="margin-top:0">আমার সনদ</h2>
      <p class="sub" style="margin-bottom:6px">সনদের ছবি দিলে অভিভাবকদের ভরসা বাড়ে। প্রতিটি সনদ অ্যাডমিন দেখে অনুমোদন দেওয়ার পরই কাজে লাগে।</p>
      <label class="tc-consent" for="tcConsent"><input type="checkbox" id="tcConsent"><span>আমি রাজি, আমার অনুমোদিত সনদ প্রোফাইলে অভিভাবকরা দেখতে পারবেন<span class="tc-note" style="display:block;font-weight:400">টিক না দিলে সনদ শুধু যাচাইয়ের জন্য থাকবে, প্রোফাইলে দেখাবে না। পরে যেকোনো সময় বদলাতে পারবেন।</span></span></label>
      <div class="msg" id="tcConsentMsg"></div>
      <div id="tcList"></div>
      <div style="border-top:1px solid var(--line);margin-top:18px;padding-top:18px">
        <h3>নতুন সনদ যোগ করুন</h3>
        <label for="tcTitle" style="margin-top:10px">সনদের নাম <span class="hint">(ঐচ্ছিক, যেমন: দাওরায়ে হাদিস, হিফজ সনদ)</span></label>
        <input id="tcTitle" maxlength="80" placeholder="সনদের নাম">
        <input type="file" id="tcFile" accept="image/jpeg,image/png,image/webp" class="hidden" style="display:none">
        <button type="button" class="btn ghost small" id="tcPick" style="margin-top:10px">সনদের ছবি বেছে নিন</button>
        <div class="tc-note">পুরো সনদ যেন ছবিতে আসে আর লেখা পরিষ্কার পড়া যায়। JPG, PNG বা WEBP ছবি।</div>
        <img id="tcPreview" alt="">
        <button type="button" class="btn" id="tcSend" style="margin-top:12px" disabled>অনুমোদনের জন্য জমা দিন</button>
        <div class="msg" id="tcMsg"></div>
      </div>
      <div id="tcView" role="dialog" aria-modal="true"><img alt=""><button type="button" aria-label="বন্ধ করুন">✕</button></div>`;
    after.parentNode.insertBefore(card, after.nextSibling);
    el('tcPick').onclick = () => el('tcFile').click();
    el('tcFile').onchange = (e) => pick(e.target);
    el('tcSend').onclick = send;
    el('tcConsent').onchange = (e) => setConsent(e.target.checked);
    const v = el('tcView');
    v.onclick = (e) => { if (e.target === v || e.target.tagName === 'BUTTON') v.style.display = 'none'; };
    return card;
  }

  function statusPill(c) {
    if (c.status === 'pending') return '<span class="tc-pill tc-wait">অনুমোদনের অপেক্ষায়</span>';
    if (c.status === 'rejected') return '<span class="tc-pill tc-no">বাতিল</span>' + (c.admin_note ? `<div class="tc-note">কারণ: ${h(c.admin_note)}</div>` : '');
    if (!c.visible) return '<span class="tc-pill tc-off">অনুমোদিত, প্রোফাইলে দেখানো হচ্ছে না</span>';
    if (state.consent === false) return '<span class="tc-pill tc-off">অনুমোদিত, আপনি রাজি না থাকায় দেখাচ্ছে না</span>';
    return '<span class="tc-pill tc-ok">অনুমোদিত, প্রোফাইলে দেখাচ্ছে</span>';
  }

  function render() {
    const box = el('tcList'); if (!box) return;
    el('tcConsent').checked = state.consent === true;
    if (!state.items.length) { box.innerHTML = '<p class="tc-note" style="margin:10px 0">এখনো কোনো সনদ যোগ করা হয়নি।</p>'; return; }
    box.innerHTML = '<div class="tc-grid">' + state.items.map((c) => `
      <div class="tc-it">
        <img src="${h(c.image)}" alt="${h(c.title || 'সনদ')}" data-tc-view="1">
        ${c.title ? `<div style="font-size:13px;font-weight:600;margin-top:6px">${h(c.title)}</div>` : ''}
        ${statusPill(c)}
        ${c.status !== 'approved' && c.source !== 'admin' ? `<div><button type="button" class="btn ghost small" style="margin-top:6px" data-tc-del="${c.id}">সরান</button></div>` : ''}
      </div>`).join('') + '</div>';
    box.querySelectorAll('[data-tc-view]').forEach((im) => im.onclick = () => { const v = el('tcView'); v.querySelector('img').src = im.src; v.style.display = 'flex'; });
    box.querySelectorAll('[data-tc-del]').forEach((b) => b.onclick = () => remove(parseInt(b.dataset.tcDel, 10)));
  }

  async function load() {
    if (!mount()) return;
    try {
      const r = await rpc('teacher_certificates', { p_token: token });
      if (!r || !r.success) { el('tcCard').style.display = 'none'; return; }
      state.items = r.items || []; state.consent = r.show_certificates;
      el('tcCard').style.display = ''; render();
    } catch (e) { if (e && e.message !== 'expired') el('tcCard').style.display = 'none'; }
  }

  async function setConsent(on) {
    const cb = el('tcConsent'); cb.disabled = true;
    try {
      const r = await rpc('teacher_set_certificate_consent', { p_token: token, p_agree: on });
      if (!r || !r.success) throw new Error();
      state.consent = !!r.show_certificates; render();
      say('tcConsentMsg', on ? 'জাযাকাল্লাহু খাইরান। অনুমোদিত সনদ এখন প্রোফাইলে দেখাবে।' : 'ঠিক আছে, আপনার সনদ প্রোফাইলে দেখাবে না।', true);
    } catch (e) { cb.checked = !on; say('tcConsentMsg', 'সংরক্ষণ হয়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।'); }
    finally { cb.disabled = false; }
  }

  function pick(input) {
    const f = input.files && input.files[0]; input.value = '';
    pickData = null; el('tcSend').disabled = true; el('tcPreview').style.display = 'none'; say('tcMsg', '', true); el('tcMsg').className = 'msg';
    if (!f) return;
    if (TYPES.indexOf(f.type) < 0) return say('tcMsg', 'শুধু JPG, PNG বা WEBP ছবি দেওয়া যাবে।');
    if (f.size > MAX_RAW) return say('tcMsg', 'ছবিটি ১৫ MB-এর বেশি বড়। একটু ছোট ছবি দিন।');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const max = 1600; let w = img.width, hh = img.height;
        if (w > hh && w > max) { hh = Math.round(hh * max / w); w = max; } else if (hh >= w && hh > max) { w = Math.round(w * max / hh); hh = max; }
        const c = document.createElement('canvas'); c.width = w; c.height = hh;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); g.drawImage(img, 0, 0, w, hh);
        let q = 0.85, out = c.toDataURL('image/jpeg', q);
        while (out.length > MAX_OUT && q > 0.35) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
        if (out.length > MAX_OUT) return say('tcMsg', 'ছবিটি ছোট করা গেল না। অন্য একটি ছবি দিন।');
        pickData = out; el('tcPreview').src = out; el('tcPreview').style.display = 'block'; el('tcSend').disabled = false;
      };
      img.onerror = () => say('tcMsg', 'ছবিটি পড়া যায়নি। অন্য একটি ছবি দিন।');
      img.src = ev.target.result;
    };
    reader.readAsDataURL(f);
  }

  async function send() {
    if (!pickData) return;
    const b = el('tcSend'); b.disabled = true; const label = b.textContent; b.textContent = 'জমা হচ্ছে...';
    try {
      const r = await rpc('teacher_add_certificate', { p_token: token, p_title: el('tcTitle').value, p_image: pickData });
      if (!r || !r.success) { say('tcMsg', (r && r.message) || 'জমা হয়নি। আবার চেষ্টা করুন।'); b.disabled = false; return; }
      pickData = null; el('tcTitle').value = ''; el('tcPreview').style.display = 'none';
      say('tcMsg', 'জমা হয়েছে। অ্যাডমিন দেখে অনুমোদন দিলে জানতে পারবেন।', true);
      await load(); if (window.TVERIFY) window.TVERIFY.refresh();
    } catch (e) { say('tcMsg', 'জমা হয়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।'); b.disabled = false; }
    finally { b.textContent = label; }
  }

  async function remove(id) {
    if (!(await askBox({ title: 'এই সনদটা সরিয়ে দেবেন?', text: 'সরালে ছবিটা আপনার পাতা থেকে চলে যাবে।', yes: 'হ্যাঁ, সরান' }))) return;
    try { const r = await rpc('teacher_remove_certificate', { p_token: token, p_id: id }); if (!r || !r.success) return alert((r && r.message) || 'সরানো যায়নি।'); await load(); if (window.TVERIFY) window.TVERIFY.refresh(); }
    catch (e) { alert('সরানো যায়নি। আবার চেষ্টা করুন।'); }
  }

  const prev = window.gicTeacherPanel;
  window.gicTeacherPanel = function (r, p) {
    const out = prev ? prev(r, p) : undefined;
    load();
    return out;
  };
  window.TCERT = { load };
})();
