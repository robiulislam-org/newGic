/* Global Islamic Care — শিক্ষার্থীর নিজের পাতা ("আমার পাতা")
   কোর্স পেজে (index.html) free-courses.js, course-access.js, rewards.js-এর পরে লোড হয়। */
(function () {
  'use strict';
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sess = () => { try { return JSON.parse(localStorage.getItem('gic_student_session') || 'null'); } catch (e) { return null; } };
  const done = () => (typeof completedChapters !== 'undefined' && Array.isArray(completedChapters)) ? completedChapters : [];
  const courses = () => (typeof miniCoursesData !== 'undefined' && Array.isArray(miniCoursesData)) ? miniCoursesData : [];

  // সাজ শিক্ষকের পাতার মতোই (teacher-page.css): গাঢ় নীল, সাদা, আর সোনালি নুকতা
  const CSS = `
  .sp-page{--deep:#0a1f5c;--blue:#123fb4;--soft:#e9effc;--gold:#c8972a;--line:#dbe2ef;--text:#16213d;--muted:#55617d;--green:#047857;--serif:'Noto Serif Bengali','Hind Siliguri',serif;
    position:fixed;inset:0;z-index:100001;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:#f3f5fa;color:var(--text);font-family:'Noto Serif Bengali','Hind Siliguri',system-ui,sans-serif;font-size:16px;line-height:1.65;text-align:left}
  .sp-page *{box-sizing:border-box}
  .sp-page h1,.sp-page h2,.sp-page h3,.sp-page p{margin:0;padding:0;border:0;background:none}
  .sp-page h2{font-family:var(--serif);color:var(--deep);font-size:20px;line-height:1.45;font-weight:700;margin-bottom:6px}
  .sp-page :focus-visible{outline:3px solid #f0c75e;outline-offset:2px}
  .sp-page svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .sp-page [hidden]{display:none!important}
  .sp-top{background:radial-gradient(130% 110% at 10% 0%,rgba(31,107,242,.95) 0%,rgba(31,107,242,.55) 28%,rgba(31,107,242,.18) 52%,rgba(31,107,242,0) 78%),linear-gradient(155deg,#0c3bb8 0%,#0a2a86 52%,#071a55 100%);color:#fff}
  .sp-top-in{max-width:1040px;margin:0 auto;padding:calc(12px + env(safe-area-inset-top)) 18px 12px;display:flex;align-items:center;justify-content:space-between;gap:12px}
  .sp-brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;line-height:1.25}
  .sp-brand img{width:38px;height:38px;border-radius:10px;border:1.5px solid rgba(255,255,255,.55)}
  .sp-x{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.45);background:transparent;color:#fff;font:inherit;font-size:14.5px;font-weight:600;cursor:pointer}
  .sp-hero{max-width:1040px;margin:0 auto;padding:12px 18px 26px}
  .sp-id{display:flex;gap:16px;align-items:center}
  .sp-id>div:last-child{min-width:0}
  .sp-av{width:88px;height:88px;border-radius:50%;flex:none;border:3px solid #fff;background:#fff;color:var(--blue);display:flex;align-items:center;justify-content:center;font-family:var(--serif);font-weight:700;font-size:34px;overflow:hidden}
  .sp-av img,.sp-ph-prev img{width:100%;height:100%;object-fit:cover;display:block}
  .sp-hi{font-size:14.5px;color:#d5e0ff;line-height:1.4}
  .sp-hero h1{color:#fff;font-family:var(--serif);font-size:23px;line-height:1.4;font-weight:700;overflow-wrap:anywhere}
  .sp-sid{font-size:14px;color:#d5e0ff;margin-top:2px}
  .sp-hero .sp-btn{margin-top:18px;background:#fff;border-color:#fff;color:var(--deep)}
  .sp-wrap{max-width:1040px;margin:0 auto;padding:16px 14px calc(104px + env(safe-area-inset-bottom))}
  .sp-tabs{position:fixed;left:0;right:0;bottom:0;z-index:2;display:flex;background:#fff;border-top:1px solid var(--line);padding:6px 6px calc(6px + env(safe-area-inset-bottom))}
  .sp-tabs button{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;background:none;border:0;border-radius:10px;font:inherit;font-size:13px;font-weight:600;line-height:1.3;color:var(--muted);padding:7px 2px;min-height:56px;cursor:pointer;position:relative}
  .sp-tabs button[aria-selected=true]{color:var(--blue);background:var(--soft)}
  .sp-tabs .dot::after{content:"";position:absolute;top:7px;left:calc(50% + 11px);width:9px;height:9px;background:var(--gold);border-radius:2px;transform:rotate(45deg)}
  .sp-sec{background:#fff;border:1px solid var(--line);border-radius:14px;padding:20px 18px;margin-bottom:14px}
  .sp-sub{color:var(--muted);font-size:15px}
  .sp-btn{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:52px;padding:12px 18px;border:1.5px solid var(--blue);border-radius:10px;background:var(--blue);color:#fff;font:inherit;font-size:16.5px;font-weight:700;line-height:1.35;cursor:pointer;margin-top:16px}
  .sp-btn:disabled,.sp-sm:disabled{opacity:.55;cursor:default}
  .sp-sm{min-height:44px;background:#fff;border:1.5px solid #b9c6e2;color:var(--blue);border-radius:10px;padding:8px 16px;font:inherit;font-size:15px;font-weight:700;cursor:pointer}
  .sp-sm.rm{color:#b3261e;border-color:#e3a6a1}
  .sp-now{display:grid;gap:14px}
  .sp-now>*{min-width:0}
  .sp-cover{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:10px;background:var(--soft)}
  .sp-now b{display:block;font-family:var(--serif);font-size:18px;line-height:1.5;color:var(--deep)}
  .sp-bar{height:10px;border-radius:99px;background:#e3e8f3;overflow:hidden;margin-top:12px}
  .sp-bar i{display:block;height:100%;background:var(--gold);border-radius:99px}
  .sp-barl{display:flex;justify-content:space-between;gap:10px;font-size:14px;color:var(--muted);margin-top:6px}
  .sp-stats{display:flex;margin:10px -4px 0}
  .sp-stats div{flex:1;padding:0 10px;border-left:1px solid var(--line);min-width:0}
  .sp-stats div:first-child{border-left:0}
  .sp-stats b{display:block;font-family:var(--serif);font-size:32px;line-height:1.3;color:var(--blue)}
  .sp-stats span{display:block;font-size:14px;line-height:1.45;color:var(--muted)}
  .sp-c{display:flex;gap:14px;align-items:center;width:100%;min-height:64px;padding:12px 0;border:0;border-bottom:1px solid #e9edf6;background:none;font:inherit;color:inherit;text-align:left;cursor:pointer}
  .sp-c:last-child{border-bottom:0;padding-bottom:0}
  .sp-c img{width:96px;height:54px;object-fit:cover;border-radius:8px;flex:none;background:var(--soft)}
  .sp-c-t{flex:1;min-width:0}
  .sp-c-t b{display:block;color:var(--text);font-size:15.5px;line-height:1.45}
  .sp-c-t small{display:block;color:var(--muted);font-size:14px;line-height:1.5}
  .sp-mini{height:6px;background:#e3e8f3;border-radius:99px;margin-top:7px;overflow:hidden}
  .sp-mini i{display:block;height:100%;background:var(--gold);border-radius:99px}
  .sp-pill{flex:none;font-size:13px;font-weight:700;padding:3px 10px;border-radius:99px;background:var(--soft);color:var(--blue);white-space:nowrap}
  .sp-pill.ok{background:#e8f8f1;color:var(--green)}.sp-pill.wait{background:#fff6e0;color:#8a4b08}.sp-pill.no{background:#fdf0ef;color:#b3261e}
  .sp-st{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid #e9edf6;font-size:15px}
  .sp-st:last-child{border-bottom:0;padding-bottom:0}
  .sp-pt{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
  .sp-pt b{font-family:var(--serif);font-size:34px;line-height:1.2;color:var(--blue)}
  .sp-dots{display:flex;justify-content:space-between;padding:14px 4px 12px}
  .sp-dots i{width:17px;height:17px;transform:rotate(45deg);border-radius:3px;background:#e3e8f3}
  .sp-dots i.on{background:var(--gold)}.sp-dots i.half{background:linear-gradient(135deg,var(--gold) 50%,#e3e8f3 50%)}
  .sp-ul{list-style:none;margin:10px 0 0;padding:0}
  .sp-ul li{position:relative;padding:0 0 10px 26px;font-size:15.5px;line-height:1.6}
  .sp-ul li::before{content:"";position:absolute;left:3px;top:8px;width:10px;height:10px;background:var(--gold);transform:rotate(45deg);border-radius:2px}
  .sp-f label,.sp-sec label{display:block;font-weight:600;margin:14px 0 6px;font-size:15px}
  .sp-page input[type=text],.sp-page select{width:100%;padding:13px 14px;border:1.5px solid #c9d3e6;border-radius:10px;font:inherit;font-size:16px;background:#fff;color:var(--text)}
  .sp-page input[type=text]:focus,.sp-page select:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px rgba(18,63,180,.14)}
  .sp-ph{display:flex;gap:16px;align-items:center;margin-top:12px}
  .sp-ph-prev{width:88px;height:88px;border-radius:50%;background:var(--soft);border:2px solid #b9c6e2;flex:none;overflow:hidden;display:flex;align-items:center;justify-content:center;color:var(--blue);font-family:var(--serif);font-size:32px;font-weight:700}
  .sp-ph-btns{display:flex;flex-wrap:wrap;gap:8px}
  .sp-msg{font-size:15px;margin-top:10px}.sp-msg:empty{display:none}
  .sp-out{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;background:#fff;border:1.5px solid #e3a6a1;border-radius:10px;color:#b3261e;font:inherit;font-weight:700;font-size:15.5px;cursor:pointer}
  .sp-rv{padding:12px 0;border-bottom:1px solid #e9edf6}.sp-rv:last-child{border-bottom:0;padding-bottom:0}.sp-rv b{display:block;font-size:15.5px}.sp-rv small{display:block;color:var(--muted);font-size:14.5px;margin:3px 0 10px;line-height:1.6}
  .sp-rq{background:#f3f5fa;border-radius:12px;padding:14px;margin-top:10px}.sp-rq p{margin:0 0 10px!important;font-weight:700;font-size:16px;line-height:1.6}
  .sp-rq button.op{display:block;width:100%;min-height:48px;text-align:left;margin:8px 0;padding:11px 14px;border-radius:10px;border:1.5px solid #c9d3e6;background:#fff;font:inherit;font-size:15.5px;color:var(--text);cursor:pointer}
  .sp-rq button.op.ok{border-color:#16a34a;background:#f0fdf4}.sp-rq button.op.no{border-color:#dc2626;background:#fef2f2}
  .sp-rq .ex{font-size:14.5px;color:#3c4763;line-height:1.65;margin-top:8px}
  @media(min-width:640px){.sp-now{grid-template-columns:260px minmax(0,1fr);gap:20px;align-items:center}}
  @media(min-width:900px){
    .sp-top-in{padding:16px 24px}.sp-hero{padding:14px 24px 34px;display:flex;align-items:center;justify-content:space-between;gap:40px}
    .sp-av{width:112px;height:112px;font-size:44px}.sp-hero h1{font-size:30px}.sp-hero .sp-btn{width:250px;margin:0;flex:none}
    .sp-wrap{display:grid;grid-template-columns:210px minmax(0,1fr);gap:28px;padding:26px 24px 60px;align-items:start}
    .sp-tabs{position:sticky;top:20px;flex-direction:column;border:0;background:none;padding:0;gap:4px}
    .sp-tabs button{flex:none;flex-direction:row;gap:12px;font-size:16px;padding:10px 14px;min-height:50px}
    .sp-tabs .dot::after{left:auto;right:14px;top:20px}.sp-sec{padding:24px}
    .sp-btn{width:auto;min-width:240px}.sp-out{width:240px}
  }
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
    box.innerHTML = rows.length ? `<h2>রিভিশন কুইজ</h2>${rows.join('')}` : '';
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
    // পয়েন্টের হিসাব সার্ভার থেকে আসে; পরে এলে শুধু পয়েন্টের অংশটা নতুন করে বসে
    let rw, pts, tiers, goal, pct, srvReady, locked;
    const readPoints = () => {
      rw = typeof window.gicRewardsState === 'function' ? window.gicRewardsState() : null;
      srvReady = !!(rw && rw.ready && rw.logged_in);
      pts = rw && rw.ready ? (rw.balance || 0) : (typeof totalXP !== 'undefined' ? totalXP : 0);
      tiers = Object.assign({ course: 500, gift: 1000 }, rw && rw.tiers);
      goal = pts < tiers.course ? tiers.course : tiers.gift;
      pct = Math.min(100, Math.round(pts / goal * 100));
      locked = typeof window.gicLockedPremium === 'function' ? window.gicLockedPremium() : [];
    };
    readPoints();
    const pointsHtml = () => {
      const full = Math.floor(pct / 10), half = pct % 10 >= 5;
      const dots = Array.from({ length: 10 }, (_, i) => `<i class="${i < full ? 'on' : i === full && half ? 'half' : ''}"></i>`).join('');
      return `<div class="sp-sec"><div class="sp-pt"><h2>ইলম পয়েন্ট</h2><b data-sppts>${bn(pts)}</b></div>
            <div class="sp-dots" role="img" aria-label="${bn(goal)} পয়েন্টের ${bn(pct)} শতাংশ হয়েছে">${dots}</div>
            <p class="sp-sub">${pts < goal ? `আর ${bn(goal - pts)} পয়েন্ট হলে ${goal === tiers.course ? 'একটা প্রিমিয়াম কোর্স খুলতে পারবেন' : 'উপহারের আবেদন করতে পারবেন'}।` : 'মাশাআল্লাহ, উপহারের আবেদন করার মতো পয়েন্ট হয়েছে।'}</p></div>
          <div class="sp-sec"><h2>প্রিমিয়াম কোর্স নিন: ${bn(tiers.course)} পয়েন্ট</h2>
            ${srvReady && pts >= tiers.course && locked.length ? `<label for="sp-rd-course">কোন কোর্সটি খুলবেন?</label>
              <select id="sp-rd-course">${locked.map(c => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select>
              <button class="sp-btn" type="button" data-redeem="1">${bn(tiers.course)} পয়েন্ট দিয়ে খুলুন</button>
              <div class="sp-msg" id="sp-rd-msg" role="status"></div>`
            : `<p class="sp-sub">${!srvReady ? 'পয়েন্টের হিসাব আনা হচ্ছে, একটু পরে আবার খুলুন।' : pts < tiers.course ? 'নিজের পছন্দের কোর্স বেছে নেবেন, সাথে সাথে খুলে যাবে।' : 'সব প্রিমিয়াম কোর্স আপনার জন্য খোলা আছে, মাশাআল্লাহ।'}</p>`}</div>
          <div class="sp-sec"><h2>উপহারের আবেদন: ${bn(tiers.gift)} পয়েন্ট</h2><p class="sp-sub">আপনার পড়াশোনা দেখে কোন উপহার দেওয়া হবে, তা GIC ঠিক করবে। আবেদন বাতিল হলে পয়েন্ট ফেরত আসবে।</p>
            ${srvReady && pts >= tiers.gift ? '<button class="sp-btn" type="button" data-gift="1">উপহারের আবেদন করুন</button>' : ''}</div>
          <div class="sp-sec"><h2>পয়েন্ট কীভাবে বাড়ে</h2><ul class="sp-ul"><li>পার্ট মন দিয়ে পড়ে কুইজে প্রথমবারেই সঠিক উত্তর দিলে ১০ পয়েন্ট</li><li>পুরো কোর্স শেষ করলে আরও ৫০ পয়েন্ট</li></ul>
            <button class="sp-sm" type="button" data-gift="1">সেরা ১০ আর সব নিয়ম দেখুন</button></div>`;
    };

    const list = progressList();
    const started = list.filter(x => x.n > 0).sort((a, b) => b.pct - a.pct);
    const owned = list.filter(x => x.n === 0 && typeof window.gicIsPaid === 'function' && window.gicIsPaid(x.c) && window.gicHasAccess(x.c));
    const finished = list.filter(x => x.pct >= 100);
    const lastId = parseInt(localStorage.getItem('gic_last_read') || '', 10);
    const last = list.find(x => x.c.id === lastId && x.pct < 100) || started.find(x => x.pct < 100);

    const cover = c => `/images/courses/${c.id}.webp`;
    const short = t => String(t || '').replace(/^পার্ট\s+\S+\s+[—-]\s+/, '');
    const row = (x, pill) => `<button type="button" class="sp-c" data-cid="${x.c.id}"><img src="${cover(x.c)}" alt="" loading="lazy" width="96" height="54" onerror="this.remove()"><span class="sp-c-t"><b>${esc(x.c.title)}</b><small>${x.n ? `${bn(x.total)} পার্টের ${bn(Math.min(x.n, x.total))}টি পড়েছেন` : `${bn(x.total)} পার্ট`}</small>${x.n && x.pct < 100 ? `<span class="sp-mini" style="display:block"><i style="width:${x.pct}%"></i></span>` : ''}</span>${pill || ''}</button>`;

    const req = typeof window.gicMyRequest === 'function' ? window.gicMyRequest() : null;
    const reqMap = { pending: ['wait', 'শিক্ষক যাচাই করছেন'], teacher_ok: ['wait', 'অনুমোদন বাকি'], approved: ['ok', 'অনুমোদিত'], rejected: ['no', 'মেলেনি'], teacher_no: ['no', 'শিক্ষক নিশ্চিত করেননি'] };
    const statusRows = [];
    const st = (t, c, p) => statusRows.push(`<div class="sp-st"><span>${t}</span><span class="sp-pill ${c}">${p}</span></div>`);
    if (req && reqMap[req.status]) st('GIC শিক্ষার্থী হিসেবে ফ্রি কোর্স', reqMap[req.status][0], reqMap[req.status][1]);
    (rw && Array.isArray(rw.requests) ? rw.requests : []).slice(0, 3).forEach(g => {
      if (g.gift === 'course' && g.status === 'approved') st('পয়েন্ট দিয়ে প্রিমিয়াম কোর্স', 'ok', 'খোলা হয়েছে');
      else st('উপহারের আবেদন', g.status === 'approved' ? 'ok' : g.status === 'rejected' ? 'no' : 'wait', g.status === 'approved' ? 'অনুমোদিত' : g.status === 'rejected' ? 'বাতিল, পয়েন্ট ফেরত' : 'যাচাই চলছে');
    });

    // এরপর কী পড়বেন: জীবনের ধাপের ক্রমে প্রথম তিনটা, যা খোলা আছে কিন্তু শুরু হয়নি
    const order = typeof GIC_PATH !== 'undefined' ? GIC_PATH.flatMap(p => p.ids) : [];
    const canRead = c => typeof window.gicIsPaid !== 'function' || !window.gicIsPaid(c) || window.gicHasAccess(c);
    const first = started.length ? [] : [24, 1, 45];
    const next = first.concat(order).filter((id, i, all) => all.indexOf(id) === i).map(id => list.find(x => x.c.id === id)).filter(x => x && x.n === 0 && canRead(x.c)).slice(0, 3);

    const parts = list.reduce((t, x) => t + Math.min(x.n, x.total), 0);
    const running = started.filter(x => x.pct < 100);

    const myPhoto = (() => { try { const p = localStorage.getItem('gic_student_photo') || ''; return /^data:image\/(jpeg|webp);base64,/.test(p) ? p : ''; } catch (e) { return ''; } })();
    const letter = (s.name || s.email || '?').charAt(0).toUpperCase();
    const tab = (id, name, path, on) => `<button type="button" role="tab" data-sptab="${id}" id="spt-${id}" aria-controls="spp-${id}" aria-selected="${!!on}"><svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg><span>${name}</span></button>`;
    const back = document.createElement('div');
    back.className = 'sp-page'; back.id = 'sp-back';
    back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', 'আমার পাতা');
    back.innerHTML = `
      <header class="sp-top">
        <div class="sp-top-in"><div class="sp-brand"><img src="/icons/icon-192.png" alt="" width="38" height="38"><span>Global Islamic Care</span></div>
          <button class="sp-x" type="button"><svg viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px"><path d="M6 6l12 12M18 6L6 18"/></svg>বন্ধ করুন</button></div>
        <div class="sp-hero">
          <div class="sp-id"><div class="sp-av" id="sp-av">${myPhoto ? `<img src="${myPhoto}" alt="">` : esc(letter)}</div><div>
            <div class="sp-hi">আসসালামু আলাইকুম</div><h1 id="sp-name-top">${esc(s.name || 'প্রিয় শিক্ষার্থী')}</h1>
            ${s.student_id ? `<div class="sp-sid">শিক্ষার্থী আইডি: ${esc(s.student_id)}</div>` : ''}</div></div>
          ${last ? `<button class="sp-btn" type="button" data-go="${last.c.id}">পড়া চালিয়ে যান</button>` : '<button class="sp-btn" type="button" data-browse="1">সব কোর্স দেখুন</button>'}
        </div>
      </header>
      <div class="sp-wrap">
        <div class="sp-tabs" role="tablist" aria-label="আমার পাতা">
          ${tab('home', 'আমার পড়া', '<path d="M12 6.5C10 5 7 4.500 3.500 4.800v13.700c3.500-.3 6.500.2 8.500 1.700 2-1.500 5-2 8.500-1.700V4.800C17 4.500 14 5 12 6.500zM12 6.500v13.700"/>', true)}
          ${tab('courses', 'কোর্স', '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>')}
          ${tab('points', 'পয়েন্ট', '<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>')}
          ${tab('me', 'প্রোফাইল', '<circle cx="12" cy="8" r="4"/><path d="M4 20.500c1.200-4 4.300-6 8-6s6.800 2 8 6"/>')}
        </div>
        <main>
        <section id="spp-home" role="tabpanel" aria-labelledby="spt-home">
          ${last ? `<div class="sp-sec"><div class="sp-now"><img class="sp-cover" src="${cover(last.c)}" alt="" width="640" height="360" onerror="this.remove()"><div>
            <p class="sp-sub">যেখানে থেমেছিলেন</p><b>${esc(last.c.title)}</b>
            <div class="sp-bar" role="img" aria-label="${bn(last.pct)} শতাংশ শেষ"><i style="width:${last.pct}%"></i></div>
            <div class="sp-barl"><span>${bn(last.total)} পার্টের ${bn(last.n)}টি শেষ</span><span>${bn(last.pct)}%</span></div>
          </div></div></div>` : ''}
          <div class="sp-sec"><h2>এ পর্যন্ত আপনার পড়া</h2><div class="sp-stats">
            <div><b>${bn(parts)}</b><span>পার্ট পড়েছেন</span></div>
            <div><b>${bn(finished.length)}</b><span>কোর্স শেষ করেছেন</span></div>
            <div><b data-sppts>${bn(pts)}</b><span>ইলম পয়েন্ট</span></div></div></div>
          <div class="sp-sec" id="sp-rev" style="display:none"></div>
          ${next.length ? `<div class="sp-sec"><h2>${started.length ? 'এরপর পড়তে পারেন' : 'এখান থেকে শুরু করুন'}</h2>${next.map(x => row(x, `<span class="sp-pill ok">${typeof window.gicIsPaid === 'function' && window.gicIsPaid(x.c) ? 'খোলা আছে' : 'ফ্রি'}</span>`)).join('')}</div>` : ''}
          ${statusRows.length ? `<div class="sp-sec"><h2>আবেদনের অবস্থা</h2>${statusRows.join('')}</div>` : ''}
        </section>
        <section id="spp-courses" role="tabpanel" aria-labelledby="spt-courses" hidden>
          ${running.length ? `<div class="sp-sec"><h2>পড়া চলছে</h2>${running.map(x => row(x, `<span class="sp-pill">${bn(x.pct)}%</span>`)).join('')}</div>` : ''}
          ${owned.length ? `<div class="sp-sec"><h2>খোলা আছে, এখনো শুরু করেননি</h2>${owned.map(x => row(x)).join('')}</div>` : ''}
          <div class="sp-sec"><h2>শেষ করা কোর্স ও সার্টিফিকেট</h2>${finished.length ? `<p class="sp-sub">সার্টিফিকেট নিতে কোর্সটি খুলে শেষ পার্টে যান।</p>${finished.map(x => row(x, '<span class="sp-pill ok">শেষ</span>')).join('')}` : '<p class="sp-sub">একটা কোর্স পুরো শেষ করলে সেটা এখানে আসবে, সাথে সার্টিফিকেট পাবেন।</p>'}</div>
          <button class="sp-btn" type="button" data-browse="1" style="margin-top:0">সব কোর্স দেখুন</button>
        </section>
        <section id="spp-points" role="tabpanel" aria-labelledby="spt-points" hidden>
          ${pointsHtml()}
        </section>
        <section id="spp-me" role="tabpanel" aria-labelledby="spt-me" hidden>
          <div class="sp-sec sp-f"><h2>আমার নাম ও ছবি</h2>
            <div class="sp-ph">
              <div class="sp-ph-prev" id="sp-ph-prev">${myPhoto ? `<img src="${myPhoto}" alt="">` : esc(letter)}</div>
              <div class="sp-ph-btns">
                <button type="button" class="sp-sm" data-pick="1">ছবি দিন</button>
                <button type="button" class="sp-sm rm" data-rmph="1" ${myPhoto ? '' : 'style="display:none"'}>ছবি সরান</button>
              </div>
              <input type="file" id="sp-file" accept="image/*" hidden>
            </div>
            <label for="sp-name">আপনার নাম</label>
            <input type="text" id="sp-name" maxlength="60" autocomplete="name" placeholder="যেমন: আব্দুল্লাহ" value="${esc(s.name || '')}">
            <p class="sp-sub" style="margin-top:8px;font-size:14px">ছবি না দিলেও চলবে।</p>
            <button class="sp-btn" type="button" data-save="1">সেভ করুন</button>
            <div class="sp-msg" id="sp-msg" role="status"></div>
          </div>
          <div class="sp-sec"><h2>অ্যাকাউন্ট</h2>
            <div class="sp-st"><span>ইমেইল</span><span style="overflow-wrap:anywhere;text-align:right">${esc(s.email)}</span></div>
            ${s.student_id ? `<div class="sp-st"><span>শিক্ষার্থী আইডি</span><span>${esc(s.student_id)}</span></div>` : ''}</div>
          <button class="sp-out" type="button" data-out="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/></svg>লগআউট</button>
        </section>
        </main>
      </div>`;
    const opener = document.activeElement;
    document.body.appendChild(back);
    document.documentElement.style.overflow = 'hidden';
    const goTab = id => {
      back.querySelectorAll('[data-sptab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.sptab === id)));
      ['home', 'courses', 'points', 'me'].forEach(k => { back.querySelector('#spp-' + k).hidden = k !== id; });
      const w = back.querySelector('.sp-wrap'); if (back.scrollTop > w.offsetTop) back.scrollTop = w.offsetTop;
    };
    if (!srvReady) {
      let n = 0;
      const t = setInterval(() => {
        if (!back.isConnected || ++n > 20) return clearInterval(t);
        readPoints(); if (!srvReady) return;
        clearInterval(t);
        back.querySelector('#spp-points').innerHTML = pointsHtml();
        back.querySelectorAll('[data-sppts]').forEach(x => { x.textContent = bn(pts); });
      }, 500);
    }
    // ফোনের Back বোতাম চাপলে সাইট থেকে বের না হয়ে এই পাতাটা বন্ধ হয়
    let pushed = false;
    try { history.pushState(Object.assign({}, history.state, { gicMe: 1 }), ''); pushed = true; } catch (e) {}
    const onPop = e => { e.stopImmediatePropagation(); pushed = false; close(); };
    window.addEventListener('popstate', onPop, true);
    const onKey = e => { if (e.key === 'Escape') close(true); };
    document.addEventListener('keydown', onKey);
    // stay = true: আগের পাতাতেই ফেরা; না হলে অন্য পাতায় যাওয়া হচ্ছে
    const close = stay => {
      if (!back.isConnected) return;
      window.removeEventListener('popstate', onPop, true); document.removeEventListener('keydown', onKey);
      back.remove(); document.documentElement.style.overflow = '';
      if (pushed) {
        pushed = false;
        if (stay) { window.addEventListener('popstate', e => e.stopImmediatePropagation(), { capture: true, once: true }); history.back(); }
        else { const h = Object.assign({}, history.state); delete h.gicMe; try { history.replaceState(h, ''); } catch (e) {} }
      }
      if (stay !== false && opener && opener.isConnected && opener.focus) try { opener.focus(); } catch (e) {}
    };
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
      if (p.name) back.querySelector('#sp-name-top').textContent = p.name;
      if (p.photo || p.name) back.querySelector('#sp-av').innerHTML = p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.name.charAt(0));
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
      const tb = e.target.closest('[data-sptab]'); if (tb) return goTab(tb.dataset.sptab);
      if (e.target.closest('[data-browse]')) { close(); if (typeof showPage === 'function') showPage('free-courses'); return; }
      if (e.target.closest('.sp-x')) return close(true);
      const go = e.target.closest('[data-go],[data-cid]');
      if (go) { const id = parseInt(go.getAttribute('data-go') || go.getAttribute('data-cid'), 10); close(); if (typeof openCourseViewer === 'function') openCourseViewer(id); return; }
      if (e.target.closest('[data-out]')) { close(); if (typeof logoutStudent === 'function') logoutStudent(); location.reload(); }
    });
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
