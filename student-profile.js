/* Global Islamic Care — শিক্ষার্থীর নিজের পাতা ("আমার পাতা")
   কোর্স পেজে (index.html) free-courses.js, course-access.js, rewards.js-এর পরে লোড হয়। */
(function () {
  'use strict';
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sess = () => { try { return JSON.parse(localStorage.getItem('gic_student_session') || 'null'); } catch (e) { return null; } };
  const done = () => (typeof completedChapters !== 'undefined' && Array.isArray(completedChapters)) ? completedChapters : [];
  const courses = () => (typeof miniCoursesData !== 'undefined' && Array.isArray(miniCoursesData)) ? miniCoursesData : [];

  const CSS = `
  .sp-rd{background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:12px 14px;margin-top:10px}.sp-rd b{display:block;color:#0f172a;font-size:14.5px}.sp-rd small{display:block;color:#475569;font-size:13px;margin-top:4px;line-height:1.6}.sp-rd select{width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font:inherit;margin:8px 0}.sp-rd .sp-sm{margin-top:8px}
  .sp-back{position:fixed;inset:0;background:rgba(10,22,40,.6);z-index:100001;display:flex;align-items:flex-end;justify-content:center}
  .sp-sheet{background:#f7f4ee;width:100%;max-width:560px;max-height:94vh;overflow:auto;border-radius:22px 22px 0 0;font-family:inherit;padding-bottom:calc(18px + env(safe-area-inset-bottom))}
  @media(min-width:640px){.sp-back{align-items:center}.sp-sheet{border-radius:22px}}
  .sp-top{background:linear-gradient(150deg,#0a1628,#0f2a4a);color:#fff;padding:22px 20px 26px;position:relative}
  .sp-x{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:20px;cursor:pointer}
  .sp-id{display:flex;gap:14px;align-items:center}
  .sp-av{width:58px;height:58px;border-radius:50%;background:#0f2744;border:2px solid #c8972a;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;color:#fff;flex:0 0 58px}
  .sp-id b{display:block;font-size:17px;word-break:break-all}
  .sp-id span{font-size:13px;color:rgba(255,255,255,.7)}
  .sp-pts{margin-top:18px;background:rgba(255,255,255,.07);border:1px solid rgba(200,151,42,.35);border-radius:16px;padding:14px 16px}
  .sp-pts-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
  .sp-pts-row b{font-size:26px;color:#e4b94a}
  .sp-pct-l{font-size:12.5px;color:rgba(255,255,255,.8);margin-top:6px;text-align:right}
  .sp-use>summary{cursor:pointer;list-style:none;font-weight:800;color:#0f2744;font-size:15.5px;display:flex;justify-content:space-between;align-items:center}
  .sp-use>summary::-webkit-details-marker{display:none}
  .sp-use>summary::after{content:'+';font-size:20px;color:#1a5f9e;line-height:1}
  .sp-use[open]>summary::after{content:'−'}
  .sp-bar{height:8px;background:rgba(255,255,255,.12);border-radius:99px;margin-top:10px;overflow:hidden}
  .sp-bar i{display:block;height:100%;background:linear-gradient(90deg,#c8972a,#f0d27a);border-radius:99px}
  .sp-sec{background:#fff;margin:14px 14px 0;border-radius:18px;padding:16px;border:1px solid #ece6d8}
  .sp-sec h4{margin:0 0 10px;color:#0f2744;font-size:15.5px}
  .sp-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:13px;border-radius:14px;border:0;background:linear-gradient(135deg,#c8972a,#e5b95c);color:#0a1628;font-weight:800;font-size:15.5px;cursor:pointer;font-family:inherit}
  .sp-c{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid #f1ece2;cursor:pointer}
  .sp-c:last-child{border-bottom:0}
  .sp-c-t{flex:1;min-width:0}
  .sp-c-t b{display:block;color:#0f2744;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sp-c-t small{color:#6b7689;font-size:12.5px}
  .sp-mini{height:6px;background:#f1ece2;border-radius:99px;margin-top:6px;overflow:hidden}
  .sp-mini i{display:block;height:100%;background:#16a34a;border-radius:99px}
  .sp-pct{font-weight:800;color:#0f2744;font-size:14px;min-width:44px;text-align:right}
  .sp-empty{color:#6b7689;font-size:14px;line-height:1.6}
  .sp-status{display:flex;gap:10px;align-items:center;font-size:14px;color:#334155;line-height:1.5}
  .sp-dot{width:10px;height:10px;border-radius:50%;flex:0 0 10px}
  .sp-av img{width:100%;height:100%;object-fit:cover;border-radius:50%}
  .sp-av{overflow:hidden}
  .sp-f label{display:block;font-size:13.5px;color:#334155;font-weight:700;margin:0 0 6px}
  .sp-f input[type=text]{width:100%;box-sizing:border-box;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font:inherit;font-size:15px}
  .sp-ph{display:flex;gap:12px;align-items:center;margin:14px 0}
  .sp-ph-prev{width:64px;height:64px;border-radius:50%;background:#e2e8f0;flex:0 0 64px;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:24px;font-weight:800}
  .sp-ph-prev img{width:100%;height:100%;object-fit:cover}
  .sp-ph-btns{display:flex;flex-wrap:wrap;gap:8px}
  .sp-sm{background:#fff;border:1.5px solid #0f2744;color:#0f2744;border-radius:10px;padding:8px 14px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}
  .sp-sm.rm{border-color:#e2e8f0;color:#b42318}
  .sp-msg{font-size:13.5px;margin-top:10px;min-height:18px}
  .sp-out{display:block;margin:16px auto 0;background:none;border:0;color:#b42318;font-weight:700;font-size:14.5px;cursor:pointer;font-family:inherit;padding:10px}
  .sp-rv{padding:12px 0;border-bottom:1px solid #f1ece2}.sp-rv:last-child{border-bottom:0}.sp-rv b{display:block;color:#0f172a;font-size:14.5px}.sp-rv small{display:block;color:#475569;font-size:13px;margin:3px 0 8px;line-height:1.6}
  .sp-rq{background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-top:10px}.sp-rq p{margin:0 0 10px;color:#0f172a;font-weight:700;font-size:15px;line-height:1.6}
  .sp-rq button.op{display:block;width:100%;text-align:left;margin:6px 0;padding:11px 12px;border-radius:12px;border:1.5px solid #cbd5e1;background:#fff;font:inherit;font-size:14.5px;color:#0f172a;cursor:pointer}
  .sp-rq button.op.ok{border-color:#16a34a;background:#f0fdf4}.sp-rq button.op.no{border-color:#dc2626;background:#fef2f2}
  .sp-rq .ex{font-size:13.5px;color:#334155;line-height:1.6;margin-top:8px}
  .gic-rv-note{display:flex;gap:10px;align-items:center;justify-content:space-between;background:#eef6ff;border:1px solid #bfdbfe;color:#0f2744;border-radius:14px;padding:12px 14px;margin:0 0 14px;font-size:14px;line-height:1.5}
  .gic-rv-note button{flex:0 0 auto;background:#0f2744;color:#fff;border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:700;font-size:13.5px;cursor:pointer}
  `;

  function addCss() { if (document.getElementById('sp-css')) return; const st = document.createElement('style'); st.id = 'sp-css'; st.textContent = CSS; document.head.appendChild(st); }

  async function rpcMe(fn, args) {
    const c = typeof getAuthClient === 'function' ? getAuthClient() : null;
    if (!c) throw new Error('no client');
    const { data, error } = await c.rpc(fn, args || {});
    if (error) throw error;
    return typeof data === 'string' ? JSON.parse(data) : data;
  }


  // ── ৭ দিন পরের রিভিশন কুইজ (সময় গোনা হয় সার্ভারে; কোনো মেসেজ পাঠানো হয় না) ──
  const bnDate = iso => { try { const d = new Date(iso); return bn(d.getDate()) + ' ' + ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'][d.getMonth()]; } catch (e) { return ''; } };
  let revCache = null;
  async function loadRevisions(force) {
    if (revCache && !force) return revCache;
    const r = await rpcMe('gic_my_revisions');
    revCache = r && r.logged_in && Array.isArray(r.items) ? r.items : [];
    return revCache;
  }
  const courseById = id => courses().find(c => c.id === id);
  function revQuestion(item, idx) {
    const srv = item.questions && item.questions[String(idx)];
    const c = courseById(item.course_id);
    const loc = c && c.chapters && c.chapters[idx] && c.chapters[idx].quiz;
    const q = srv || loc;
    if (!q || !q.question || !Array.isArray(q.options)) return null;
    return { question: q.question, options: q.options, explanation: (loc && loc.explanation) || '' };
  }
  function revRow(it) {
    const c = courseById(it.course_id); if (!c) return '';
    const total = it.parts.length, ans = it.answered || 0;
    if (!it.open) return `<div class="sp-rv"><b>${esc(c.title)}</b><small>কোর্স শেষ হয়েছে, মাশাআল্লাহ। রিভিশন কুইজ খুলবে ${bnDate(it.opens_at)}।</small></div>`;
    if (ans >= total) return `<div class="sp-rv"><b>${esc(c.title)}</b><small>রিভিশন শেষ: ${bn(total)}টি প্রশ্নের ${bn(it.right_count || 0)}টি সঠিক।</small></div>`;
    return `<div class="sp-rv" data-rvc="${c.id}"><b>${esc(c.title)}</b><small>আপনার শেষ করা এই কোর্সের ${bn(total)}টি প্রশ্ন${ans ? `, ${bn(ans)}টি দেওয়া হয়েছে` : ''}। মনে আছে কি না, একবার দেখে নিন।</small><button class="sp-sm" type="button" data-rvgo="${c.id}">${ans ? 'রিভিশন চালিয়ে যান' : 'রিভিশন দিন'}</button><div class="sp-rq-box"></div></div>`;
  }
  async function renderRevisions(back, force) {
    const box = back.querySelector('#sp-rev'); if (!box) return;
    let items = [];
    try { items = await loadRevisions(force); } catch (e) { items = []; }
    const rows = items.map(revRow).filter(Boolean);
    if (!back.isConnected) return;
    box.style.display = rows.length ? '' : 'none';
    box.innerHTML = rows.length ? `<h4>রিভিশন কুইজ</h4>${rows.join('')}` : '';
  }
  function runRevision(back, cid) {
    const it = (revCache || []).find(x => x.course_id === cid); if (!it) return;
    const row = back.querySelector(`[data-rvc="${cid}"]`); if (!row) return;
    const qbox = row.querySelector('.sp-rq-box'); const startBtn = row.querySelector('[data-rvgo]');
    if (startBtn) startBtn.style.display = 'none';
    const answeredSet = new Set(Array.isArray(it.done_parts) ? it.done_parts : []);
    let last = null, skipped = 0;
    const left = () => it.parts.filter(i => !answeredSet.has(i));
    const show = () => {
      const pending = left();
      if (!pending.length || (last && last.answered + skipped >= last.total)) {
        const r = last ? last.right_count : it.right_count, t = it.parts.length;
        qbox.innerHTML = `<div class="sp-rq"><p>রিভিশন শেষ: ${bn(t)}টির ${bn(r || 0)}টি সঠিক।</p><div class="ex">${r >= t ? 'আলহামদুলিল্লাহ, পুরোটাই মনে আছে।' : 'যেগুলো ভুল হয়েছে, সেই পার্টগুলো আরেকবার পড়ে নিলে কথাগুলো মনে গেঁথে যাবে।'}</div></div>`;
        revCache = null; return;
      }
      const idx = pending[0], q = revQuestion(it, idx);
      if (!q) { answeredSet.add(idx); skipped++; return show(); }
      qbox.innerHTML = `<div class="sp-rq"><p>${esc(q.question)}</p>${q.options.map((o, i) => `<button type="button" class="op" data-op="${i}">${esc(o)}</button>`).join('')}<div class="ex" role="status"></div></div>`;
      qbox.querySelectorAll('.op').forEach(b => b.addEventListener('click', async () => {
        qbox.querySelectorAll('.op').forEach(x => x.disabled = true);
        const ex = qbox.querySelector('.ex');
        let r;
        try { r = await rpcMe('gic_revision_answer', { p_course_id: cid, p_index: idx, p_answer: parseInt(b.dataset.op, 10) }); } catch (e) { r = null; }
        if (!r || !r.ok) { ex.textContent = (r && r.message) || 'উত্তর পাঠানো যায়নি, একটু পরে আবার চেষ্টা করুন।'; qbox.querySelectorAll('.op').forEach(x => x.disabled = false); return; }
        last = r; answeredSet.add(idx);
        const right = qbox.querySelector(`[data-op="${r.right_answer}"]`); if (right) right.classList.add('ok');
        if (!r.correct) b.classList.add('no');
        const expl = r.explanation || q.explanation;
        ex.innerHTML = `${r.correct ? '✅ সঠিক।' : '❌ সঠিক উত্তরটি সবুজ করে দেখানো হলো।'}${expl ? ' ' + esc(expl) : ''}`;
        const nx = document.createElement('button'); nx.type = 'button'; nx.className = 'sp-sm'; nx.style.marginTop = '10px';
        nx.textContent = r.answered >= r.total ? 'ফলাফল দেখুন' : 'পরের প্রশ্ন';
        nx.addEventListener('click', show); ex.after(nx);
      }));
    };
    // আগে দেওয়া প্রশ্নগুলো বাদ দিয়ে শুরু
    show();
  }
  window.gicMyRevisions = loadRevisions;

  // যত বড় ছবিই দিক, ব্রাউজারেই ছোট করে ৫০ KB-এর আশেপাশে আনা হয় (কখনো ১০০ KB-এর বেশি নয়)
  const PHOTO_TARGET = 50 * 1024, PHOTO_MAX = 100 * 1024;
  function loadImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
      img.src = url;
    });
  }
  function toBlob(canvas, q) { return new Promise(r => canvas.toBlob(b => r(b), 'image/jpeg', q)); }
  function blobToDataUrl(b) { return new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = j; fr.readAsDataURL(b); }); }
  async function shrinkPhoto(file) {
    const img = await loadImage(file);
    // মাঝখান থেকে বর্গাকার করে কাটা (প্রোফাইল ছবি গোল দেখায়)
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) / 2;
    let size = Math.min(400, side);
    for (let round = 0; round < 6; round++) {
      const c = document.createElement('canvas'); c.width = c.height = Math.max(64, Math.round(size));
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, c.width, c.height);
      for (const q of [0.85, 0.75, 0.65, 0.55, 0.45]) {
        const b = await toBlob(c, q);
        if (b && b.size <= PHOTO_TARGET) return blobToDataUrl(b);
        if (b && q === 0.45 && b.size <= PHOTO_MAX && size <= 200) return blobToDataUrl(b);
      }
      size = size * 0.75;
    }
    throw new Error('too big');
  }

  function progressList() {
    const d = done();
    return courses().map(c => {
      const n = d.filter(k => k.startsWith(c.id + '-')).length;
      const total = (c.chapters && c.chapters.length) || 1;
      return { c, n, total, pct: Math.min(100, Math.round(n / total * 100)) };
    });
  }

  function open() {
    const s = sess();
    if (!s || !s.email) { if (typeof openStudentAuth === 'function') openStudentAuth(); return; }
    addCss();
    const rw = typeof window.gicRewardsState === 'function' ? window.gicRewardsState() : null;
    const pts = rw && rw.ready ? (rw.balance || 0) : (typeof totalXP !== 'undefined' ? totalXP : 0);
    const tiers = Object.assign({ course: 500, gift: 1000 }, rw && rw.tiers);
    const goal = pts < tiers.course ? tiers.course : tiers.gift;
    const pct = Math.min(100, Math.round(pts / goal * 100));
    const srvReady = !!(rw && rw.ready && rw.logged_in);
    const locked = typeof window.gicLockedPremium === 'function' ? window.gicLockedPremium() : [];

    const list = progressList();
    const started = list.filter(x => x.n > 0).sort((a, b) => b.pct - a.pct);
    const owned = list.filter(x => x.n === 0 && typeof window.gicIsPaid === 'function' && window.gicIsPaid(x.c) && window.gicHasAccess(x.c));
    const finished = list.filter(x => x.pct >= 100);
    const lastId = parseInt(localStorage.getItem('gic_last_read') || '', 10);
    const last = list.find(x => x.c.id === lastId && x.pct < 100) || started.find(x => x.pct < 100);

    const row = x => `<div class="sp-c" data-cid="${x.c.id}"><div class="sp-c-t"><b>${esc(x.c.title)}</b><small>${bn(x.n)} / ${bn(x.total)} পার্ট${x.pct >= 100 ? ' · শেষ' : ''}</small><div class="sp-mini"><i style="width:${x.pct}%"></i></div></div><div class="sp-pct">${bn(x.pct)}%</div></div>`;

    const req = typeof window.gicMyRequest === 'function' ? window.gicMyRequest() : null;
    const reqMap = { pending: ['#f59e0b', 'GIC শিক্ষার্থী হিসেবে ফ্রি কোর্সের আবেদন: শিক্ষকের যাচাইয়ের অপেক্ষায়'], teacher_ok: ['#f59e0b', 'GIC শিক্ষার্থী আবেদন: শিক্ষক নিশ্চিত করেছেন, অনুমোদন বাকি'], approved: ['#16a34a', 'GIC শিক্ষার্থী আবেদন: অনুমোদিত, সব প্রিমিয়াম কোর্স খোলা'], rejected: ['#b42318', 'GIC শিক্ষার্থী আবেদন: মেলেনি'], teacher_no: ['#b42318', 'GIC শিক্ষার্থী আবেদন: শিক্ষক নিশ্চিত করেননি'] };
    const giftReqs = rw && Array.isArray(rw.requests) ? rw.requests : [];
    const statusRows = [];
    if (req && reqMap[req.status]) statusRows.push(`<div class="sp-status"><span class="sp-dot" style="background:${reqMap[req.status][0]}"></span>${esc(reqMap[req.status][1])}</div>`);
    giftReqs.slice(0, 3).forEach(g => statusRows.push(`<div class="sp-status" style="margin-top:8px"><span class="sp-dot" style="background:${g.status === 'approved' ? '#16a34a' : g.status === 'rejected' ? '#b42318' : '#f59e0b'}"></span>${g.gift === 'course' && g.status === 'approved' ? 'পয়েন্ট দিয়ে প্রিমিয়াম কোর্স খোলা হয়েছে' : `উপহারের আবেদন: ${g.status === 'approved' ? 'অনুমোদিত' : g.status === 'rejected' ? 'বাতিল, পয়েন্ট ফেরত দেওয়া হয়েছে' : 'যাচাই চলছে'}`}</div>`));

    const myPhoto = (() => { try { const p = localStorage.getItem('gic_student_photo') || ''; return /^data:image\/(jpeg|webp);base64,/.test(p) ? p : ''; } catch (e) { return ''; } })();
    const letter = (s.name || s.email || '?').charAt(0).toUpperCase();
    const back = document.createElement('div');
    back.className = 'sp-back'; back.id = 'sp-back';
    back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', 'আমার পাতা');
    back.innerHTML = `<div class="sp-sheet">
      <div class="sp-top">
        <button class="sp-x" type="button" aria-label="বন্ধ করুন">×</button>
        <div class="sp-id"><div class="sp-av" id="sp-av">${myPhoto ? `<img src="${myPhoto}" alt="">` : esc(letter)}</div><div><b id="sp-name-top">${esc(s.name || s.email)}</b><span>শিক্ষার্থী আইডি: ${esc(s.student_id || '')}</span></div></div>
        <div class="sp-pts">
          <div class="sp-pts-row"><span style="font-size:13.5px;color:rgba(255,255,255,.8)">ইলম পয়েন্ট</span><b>${bn(pts)}</b></div>
          <div class="sp-bar"><i style="width:${pct}%"></i></div>
          <div class="sp-pct-l">${bn(pct)}%</div>
        </div>
      </div>
      <details class="sp-sec sp-use"><summary>পয়েন্ট দিয়ে কী করবেন?</summary>
        <div class="sp-rd"><b>${bn(tiers.course)} পয়েন্ট হলে কোর্স নিতে পারবেন</b>
          ${srvReady && pts >= tiers.course && locked.length ? `<small>যেকোনো একটি প্রিমিয়াম কোর্স বেছে নিন, সাথে সাথে খুলে যাবে।</small>
            <select id="sp-rd-course">${locked.map(c => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select>
            <button class="sp-btn" type="button" data-redeem="1">${bn(tiers.course)} পয়েন্ট দিয়ে কোর্সটি খুলুন</button>
            <div class="sp-msg" id="sp-rd-msg" role="status"></div>`
          : `<small>${!srvReady ? 'পয়েন্টের হিসাব আনা হচ্ছে, একটু পরে আবার খুলুন।' : pts < tiers.course ? 'যেকোনো একটি প্রিমিয়াম কোর্স নিজেই বেছে নিয়ে খুলতে পারবেন, কোনো আবেদন লাগবে না।' : 'সব প্রিমিয়াম কোর্স আপনার জন্য খোলা আছে, মাশাআল্লাহ।'}</small>`}
        </div>
        <div class="sp-rd"><b>${bn(tiers.gift)} পয়েন্ট হলে উপহারের আবেদন করতে পারবেন</b><small>Global Islamic Care-এর কাছে অন্য কোনো উপহারের জন্য আবেদন করতে পারবেন। আপনার পড়াশোনা দেখে কোন উপহার দেওয়া হবে, তা GIC ঠিক করবে। আবেদন বাতিল হলে পয়েন্ট ফেরত আসবে।</small>
          ${srvReady && pts >= tiers.gift ? '<button class="sp-sm" type="button" data-gift="1">উপহারের আবেদন করুন</button>' : ''}</div>
      </details>
      <div class="sp-sec sp-f"><h4>আমার নাম ও ছবি</h4>
        <label for="sp-name">আপনার নাম</label>
        <input type="text" id="sp-name" maxlength="60" autocomplete="name" placeholder="যেমন: আব্দুল্লাহ" value="${esc(s.name || '')}">
        <div class="sp-ph">
          <div class="sp-ph-prev" id="sp-ph-prev">${myPhoto ? `<img src="${myPhoto}" alt="">` : esc(letter)}</div>
          <div class="sp-ph-btns">
            <button type="button" class="sp-sm" data-pick="1">ছবি দিন (ইচ্ছা হলে)</button>
            <button type="button" class="sp-sm rm" data-rmph="1" ${myPhoto ? '' : 'style="display:none"'}>ছবি সরান</button>
          </div>
          <input type="file" id="sp-file" accept="image/*" hidden>
        </div>
        <button class="sp-btn" type="button" data-save="1">সেভ করুন</button>
        <div class="sp-msg" id="sp-msg" role="status"></div>
      </div>
      ${last ? `<div class="sp-sec"><h4>যেখানে থেমেছিলেন</h4><div style="color:#334155;font-size:14.5px;margin-bottom:12px">${esc(last.c.title)} · ${bn(last.pct)}% শেষ</div><button class="sp-btn" type="button" data-go="${last.c.id}">পড়া চালিয়ে যান</button></div>` : ''}
      <div class="sp-sec"><h4>আমার কোর্স</h4>${started.length || owned.length ? started.map(row).join('') + owned.map(row).join('') : '<div class="sp-empty">এখনো কোনো কোর্স শুরু করেননি। নিচের তালিকা থেকে একটি কোর্স বেছে পড়া শুরু করুন।</div>'}</div>
      <div class="sp-sec" id="sp-rev" style="display:none"></div>
      <div class="sp-sec"><h4>সার্টিফিকেট</h4>${finished.length ? finished.map(x => `<div class="sp-c" data-cid="${x.c.id}"><div class="sp-c-t"><b>${esc(x.c.title)}</b><small>কোর্স শেষ, সার্টিফিকেট নিতে কোর্সের শেষ পার্টে যান</small></div><div class="sp-pct" style="color:#16a34a">✓</div></div>`).join('') : '<div class="sp-empty">কোনো কোর্স পুরো শেষ করলে এখানে সার্টিফিকেট আসবে।</div>'}</div>
      ${statusRows.length ? `<div class="sp-sec"><h4>আবেদনের অবস্থা</h4>${statusRows.join('')}</div>` : ''}
      <button class="sp-out" type="button" data-out="1">লগআউট</button>
    </div>`;
    document.body.appendChild(back);
    document.documentElement.style.overflow = 'hidden';
    const close = () => { back.remove(); document.documentElement.style.overflow = ''; };
    let newPhoto = null; // null = বদলায়নি, '' = সরানো, অন্যথায় নতুন ছোট ছবি
    const msg = (t, ok) => { const m = back.querySelector('#sp-msg'); if (m) { m.textContent = t; m.style.color = ok ? '#15803d' : '#b42318'; } };
    const showPrev = (p) => {
      const l = (back.querySelector('#sp-name').value || s.email || '?').trim().charAt(0).toUpperCase();
      back.querySelector('#sp-ph-prev').innerHTML = p ? `<img src="${p}" alt="">` : esc(l);
      back.querySelector('[data-rmph]').style.display = p ? '' : 'none';
    };
    const fileIn = back.querySelector('#sp-file');
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files && fileIn.files[0]; fileIn.value = '';
      if (!f) return;
      if (!/^image\//.test(f.type)) return msg('শুধু ছবি দেওয়া যাবে।');
      msg('ছবি ছোট করা হচ্ছে...', true);
      try { newPhoto = await shrinkPhoto(f); showPrev(newPhoto); msg('ছবি তৈরি, এখন সেভ করুন।', true); }
      catch (e) { msg('ছবিটি খোলা যায়নি, অন্য একটি ছবি দিন।'); }
    });
    renderRevisions(back, true);
    // সার্ভারে রাখা নাম ও ছবি আনা
    rpcMe('gic_my_profile').then(p => {
      if (!p || !p.ok || !back.isConnected) return;
      const inp = back.querySelector('#sp-name');
      if (inp && !inp.value && p.name) inp.value = p.name;
      if (newPhoto === null) showPrev(p.photo || '');
      try { if (p.photo) localStorage.setItem('gic_student_photo', p.photo); else localStorage.removeItem('gic_student_photo'); } catch (e) {}
    }).catch(() => {});
    back.addEventListener('click', async e => {
      if (e.target.closest('[data-pick]')) { fileIn.click(); return; }
      if (e.target.closest('[data-rvgo]')) { runRevision(back, parseInt(e.target.closest('[data-rvgo]').getAttribute('data-rvgo'), 10)); return; }
      if (e.target.closest('.sp-rq-box,#sp-rev')) return;
      if (e.target.closest('[data-gift]')) { close(); if (typeof window.gicOpenRewards === 'function') window.gicOpenRewards(); return; }
      if (e.target.closest('[data-redeem]')) {
        const sel = back.querySelector('#sp-rd-course'), btn = e.target.closest('[data-redeem]'), out = back.querySelector('#sp-rd-msg');
        const id = parseInt(sel.value, 10), title = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : '';
        if (!confirm(`${bn(tiers.course)} পয়েন্ট দিয়ে "${title}" কোর্সটি খুলবেন?`)) return;
        btn.disabled = true;
        const r = typeof window.gicRedeemCourse === 'function' ? await window.gicRedeemCourse(id) : { success: false, message: 'পাতাটি আবার খুলুন।' };
        out.textContent = (r.success ? '✅ ' : '') + (r.message || ''); out.style.color = r.success ? '#15803d' : '#b42318';
        if (r.success) { btn.style.display = 'none'; setTimeout(() => { close(); if (typeof openCourseViewer === 'function') openCourseViewer(id); }, 1400); }
        else btn.disabled = false;
        return;
      }
      if (e.target.closest('[data-rmph]')) { newPhoto = ''; showPrev(''); msg('ছবি সরানো হবে, এখন সেভ করুন।', true); return; }
      if (e.target.closest('[data-save]')) {
        const name = (back.querySelector('#sp-name').value || '').trim();
        if (name.length < 2) return msg('আপনার নাম লিখুন।');
        const btn = e.target.closest('[data-save]'); btn.disabled = true; msg('সেভ হচ্ছে...', true);
        try {
          const r = await rpcMe('gic_save_my_profile', { p_name: name, p_photo: newPhoto });
          if (!r || !r.ok) { msg((r && r.message) || 'সেভ করা যায়নি, আবার চেষ্টা করুন।'); btn.disabled = false; return; }
          const cur = sess() || {}; cur.name = name; localStorage.setItem('gic_student_session', JSON.stringify(cur));
          if (typeof studentSession !== 'undefined' && studentSession) studentSession.name = name;
          if (newPhoto !== null) { if (newPhoto) localStorage.setItem('gic_student_photo', newPhoto); else localStorage.removeItem('gic_student_photo'); }
          const pic = newPhoto !== null ? newPhoto : (localStorage.getItem('gic_student_photo') || '');
          back.querySelector('#sp-name-top').textContent = name;
          back.querySelector('#sp-av').innerHTML = pic ? `<img src="${pic}" alt="">` : esc(name.charAt(0));
          const av = document.querySelector('.gna-avatar');
          if (av) { if (pic) { av.style.background = `#0f2744 center/cover no-repeat url('${pic}')`; av.style.color = 'transparent'; } else { av.style.background = ''; av.style.color = ''; av.textContent = name.charAt(0); } }
          newPhoto = null; msg('সেভ হয়েছে।', true);
        } catch (err) { msg('সেভ করা যায়নি। আবার লগইন করে চেষ্টা করুন।'); }
        btn.disabled = false;
        return;
      }
      if (e.target === back || e.target.closest('.sp-x')) return close();
      const go = e.target.closest('[data-go],[data-cid]');
      if (go) { const id = parseInt(go.getAttribute('data-go') || go.getAttribute('data-cid'), 10); close(); if (typeof openCourseViewer === 'function') openCourseViewer(id); return; }
      if (e.target.closest('[data-out]')) { close(); if (typeof logoutStudent === 'function') logoutStudent(); location.reload(); }
    });
    document.addEventListener('keydown', function esc_(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc_); } });
    back.querySelector('.sp-x').focus();
  }

  window.gicOpenStudentProfile = open;

  // কোর্স পেজের উপরের লগইন বারে "আমার পাতা" বাটন
  function patchAuthBar() {
    return; // কোর্স পেজের লাইন সরানো হয়েছে; "আমার পাতা" ডান পাশের অ্যাকাউন্ট বাটনে
    const bar = document.getElementById('student-auth-bar');
    const s = sess();
    if (!bar || !s || !s.email || bar.querySelector('[data-sp]')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('data-sp', '1');
    b.textContent = 'আমার পাতা';
    b.style.cssText = 'background:#0f2744;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit;margin-right:8px';
    b.onclick = open;
    const out = bar.querySelector('button');
    if (out) out.parentNode.insertBefore(b, out); else bar.appendChild(b);
  }
  if (typeof window.updateAuthUI === 'function') {
    const orig = window.updateAuthUI;
    window.updateAuthUI = function () { const r = orig.apply(this, arguments); try { patchAuthBar(); } catch (e) {} return r; };
  }
  // কোর্স পাতার উপরে ছোট একটি নোট, যখন কোনো রিভিশন খোলা আছে
  async function revisionNote() {
    const s = sess(); if (!s || !s.email) return;
    let items = [];
    try { items = await loadRevisions(true); } catch (e) { return; }
    const due = items.filter(x => x.open && (x.answered || 0) < x.parts.length && courseById(x.course_id));
    const grid = document.getElementById('free-courses-grid');
    const old = document.getElementById('gic-rv-note'); if (old) old.remove();
    if (!due.length || !grid || !grid.parentNode) return;
    addCss();
    const n = document.createElement('div'); n.id = 'gic-rv-note'; n.className = 'gic-rv-note';
    n.innerHTML = `<span>📝 ${due.length > 1 ? bn(due.length) + 'টি কোর্সের' : `"${esc(courseById(due[0].course_id).title)}" কোর্সের`} রিভিশন কুইজ তৈরি। মনে আছে কি না, একবার দেখে নিন।</span><button type="button">রিভিশন দিন</button>`;
    n.querySelector('button').addEventListener('click', () => { open(); setTimeout(() => { const el = document.getElementById('sp-rev'); if (el) el.scrollIntoView({ block: 'start' }); }, 600); });
    grid.parentNode.insertBefore(n, grid);
  }
  function boot() {
    patchAuthBar();
    setTimeout(revisionNote, 1500);
    if (/[?&]me=1\b/.test(location.search)) {
      setTimeout(() => { if (typeof showPage === 'function') try { showPage('free-courses'); } catch (e) {} open(); }, 500);
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
