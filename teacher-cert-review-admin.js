// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — শিক্ষকের নিজে জমা দেওয়া সনদ অনুমোদন ("শিক্ষক লগইন ও এডিট" ট্যাবে)
// অনুমোদন দিলে সনদটা যাচাই করা বলে ধরা হয়; প্রোফাইলে দেখাবে শুধু শিক্ষক রাজি থাকলে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  let pendingCount = 0;

  async function call(fn, args) {
    const c = client(); if (!c || !pwd()) throw new Error('আগে ড্যাশবোর্ডে লগইন করুন।');
    const { data, error } = await c.rpc(fn, Object.assign({ pass_code: pwd() }, args || {}));
    if (error) throw new Error(/PGRST202|Could not find/i.test(error.message || '') ? 'ডাটাবেসে সনদ জমার ব্যবস্থা এখনো চালু হয়নি।' : (error.message || 'সমস্যা হয়েছে'));
    return data;
  }
  function fmt(t) { try { return new Date(t).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }

  function mount() {
    if ($('tcr-card')) return true;
    const edits = $('tl-edits'); if (!edits) return false;
    const ref = edits.closest('.card'); if (!ref) return false;
    const card = document.createElement('div');
    card.className = 'card'; card.id = 'tcr-card'; card.style.marginBottom = '18px';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
        <h3 style="margin:0;font-size:16px;">📜 শিক্ষকের জমা দেওয়া সনদ</h3>
        <span id="tcr-count" style="font-size:12px;color:var(--text-muted);"></span>
      </div>
      <p style="font-size:12px;color:var(--text-muted);margin:0 0 12px;">ছবিতে চাপলে বড় করে দেখা যাবে। অনুমোদন দিলে, শিক্ষক "দেখাতে রাজি" টিক দিয়ে থাকলে তবেই সনদ প্রোফাইলে দেখাবে। অপরিষ্কার বা সন্দেহজনক হলে বাতিল করুন।</p>
      <div id="tcr-list"></div>`;
    ref.parentNode.insertBefore(card, ref);
    return true;
  }

  async function load() {
    if (!mount()) return;
    const box = $('tcr-list');
    box.innerHTML = '<p style="color:var(--text-muted)">লোড হচ্ছে...</p>';
    try {
      const list = (await call('admin_pending_teacher_certificates')) || [];
      pendingCount = list.length; badge();
      $('tcr-count').textContent = list.length ? `${bn(list.length)}টি অপেক্ষায়` : '';
      if (!list.length) { box.innerHTML = '<p style="color:var(--text-muted);font-size:13px">✅ অনুমোদনের অপেক্ষায় কোনো সনদ নেই।</p>'; return; }
      box.innerHTML = '<div style="display:flex;gap:16px;flex-wrap:wrap">' + list.map((c) => `
        <div style="width:190px;border:1px solid var(--card-border);border-radius:14px;padding:10px;background:rgba(255,255,255,.02)">
          <a href="${esc(c.image)}" target="_blank"><img src="${esc(c.image)}" alt="${esc((c.teacher_name || '') + ' সনদ')}" style="width:100%;height:220px;object-fit:cover;border-radius:10px;display:block;"></a>
          <div style="font-weight:700;margin-top:8px">${esc(c.teacher_name || '')}</div>
          ${c.title ? `<div style="font-size:12.5px">${esc(c.title)}</div>` : ''}
          <div style="font-size:11.5px;color:var(--text-muted);margin:2px 0 6px">জমা: ${esc(fmt(c.created_at))}</div>
          <div style="font-size:12px;margin-bottom:8px;color:${c.show_certificates === true ? 'var(--green)' : 'var(--gold-light)'}">${c.show_certificates === true ? '✅ শিক্ষক প্রোফাইলে দেখাতে রাজি' : 'শিক্ষক দেখাতে রাজি হননি, অনুমোদন দিলেও প্রোফাইলে দেখাবে না'}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-green btn-sm" data-ok="${c.id}">✅ অনুমোদন</button>
            <button class="btn btn-red btn-sm" data-no="${c.id}">❌ বাতিল</button>
          </div>
        </div>`).join('') + '</div>';
      box.querySelectorAll('[data-ok]').forEach((b) => b.onclick = () => review(parseInt(b.dataset.ok, 10), true));
      box.querySelectorAll('[data-no]').forEach((b) => b.onclick = () => review(parseInt(b.dataset.no, 10), false));
    } catch (e) { box.innerHTML = `<div class="alert-box warn"><div class="alert-desc">${esc(e.message)}</div></div>`; }
  }

  async function review(id, ok) {
    let note = null;
    if (ok) { if (!confirm('এই সনদ অনুমোদন দেবেন? শিক্ষক রাজি থাকলে এটা প্রোফাইলে দেখাবে।')) return; }
    else { note = prompt('বাতিলের কারণ লিখুন (শিক্ষক দেখতে পাবেন):', 'ছবি পরিষ্কার নয়'); if (note === null) return; }
    try { const r = await call('admin_review_teacher_certificate', { p_id: id, p_approve: ok, p_note: note }); if (r && !r.success) alert(r.message); }
    catch (e) { alert(e.message); }
    load();
  }

  function badge() {
    const b = $('tl-badge'); if (!b) return;
    const base = parseInt(b.dataset.edits || '0', 10) || 0;
    const n = base + pendingCount;
    b.textContent = n; b.style.display = n > 0 ? 'inline-block' : 'none';
  }

  function hook() {
    const TL = window.TL; if (!TL || TL.__tcr) return !!TL;
    TL.__tcr = true;
    const origLoad = TL.load;
    TL.load = async function () { const r = origLoad && await origLoad.apply(this, arguments); const b = $('tl-badge'); if (b) b.dataset.edits = b.style.display === 'none' ? '0' : (b.textContent || '0'); load(); return r; };
    const origBadge = TL.refreshBadge;
    TL.refreshBadge = async function () {
      if (origBadge) await origBadge.apply(this, arguments);
      const b = $('tl-badge'); if (b) b.dataset.edits = b.textContent || '0';
      try { pendingCount = ((await call('admin_pending_teacher_certificates')) || []).length; } catch (e) { pendingCount = 0; }
      badge();
    };
    // সাইডবারের সংখ্যায় অপেক্ষমাণ সনদও যোগ হোক
    let tries = 0; const t = setInterval(() => { tries++; if (pwd() && client()) { clearInterval(t); TL.refreshBadge(); } else if (tries > 120) clearInterval(t); }, 2500);
    return true;
  }

  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }
  window.TCR = { load };
})();
