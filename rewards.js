// ══════════════════════════════════════════════════════════════════════
// GIC ইলম পয়েন্ট ও পুরস্কার
// free-courses.js-এর পরে লোড হয়। পয়েন্টের হিসাব সার্ভারে (gic_rewards_setup.sql) —
// Google দিয়ে লগইন করা শিক্ষার্থীর জন্য; ব্রাউজারে বসে বাড়ানো যায় না।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const TIERS = { course: 1000, book: 2000, cash: 5000 };
  const GOAL = TIERS.course;
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let state = { logged_in: false, balance: 0, ready: false, missing: false };

  function client() { try { return typeof getAuthClient === 'function' ? getAuthClient() : null; } catch (e) { return null; } }
  async function rpc(fn, args) {
    const c = client(); if (!c) throw new Error('no client');
    const { data, error } = await c.rpc(fn, args || {});
    if (error) { if (error.code === 'PGRST202' || /Could not find the function/i.test(error.message || '')) state.missing = true; throw error; }
    return data;
  }
  const toast = (m) => { if (typeof showToast === 'function') showToast(m); };

  async function refresh() {
    try {
      const r = await rpc('gic_my_rewards');
      state = Object.assign(state, r || {}, { ready: true });
    } catch (e) { state.ready = true; }
    renderPill();
  }

  // ── ছোট বাটন (কোর্স পেজে) ────────────────────────────────────────
  function renderPill() {
    let p = document.getElementById('gic-reward-pill');
    if (!p) {
      p = document.createElement('button');
      p.id = 'gic-reward-pill';
      p.type = 'button';
      p.onclick = openPanel;
      p.style.cssText = 'position:fixed;right:16px;bottom:18px;z-index:9990;border:0;border-radius:999px;padding:11px 16px;font:inherit;font-weight:800;font-size:14px;cursor:pointer;color:#0a1628;background:linear-gradient(135deg,#c8972a,#f3d27a);box-shadow:0 8px 24px rgba(200,151,42,.45);display:none;';
      document.body.appendChild(p);
    }
    if (state.missing) { p.style.display = 'none'; return; }
    p.innerHTML = state.logged_in ? `🌟 ${bn(state.balance || 0)} ইলম পয়েন্ট` : '🎁 পয়েন্ট জিতুন';
    const onCourses = ['page-free-courses', 'page-course-viewer'].some(id => { const el = document.getElementById(id); return el && el.classList.contains('active'); });
    p.style.display = onCourses ? 'block' : 'none';
  }
  setInterval(renderPill, 1200);

  // ── প্যানেল ──────────────────────────────────────────────────────
  function modal(html) {
    let m = document.getElementById('gic-reward-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'gic-reward-modal';
      m.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';
      m.addEventListener('click', e => { if (e.target === m) m.style.display = 'none'; });
      document.body.appendChild(m);
    }
    m.innerHTML = `<div style="background:#fff;border-radius:22px;max-width:480px;width:100%;max-height:92vh;overflow:auto;position:relative;">
      <button onclick="document.getElementById('gic-reward-modal').style.display='none'" aria-label="বন্ধ" style="position:absolute;top:10px;right:12px;border:0;background:rgba(255,255,255,.2);color:#fff;width:32px;height:32px;border-radius:50%;font-size:18px;cursor:pointer;z-index:2;">✕</button>${html}</div>`;
    m.style.display = 'flex';
  }

  const rules = `<details style="margin-top:14px;font-size:13.5px;color:#475569;line-height:1.8;"><summary style="cursor:pointer;font-weight:700;color:#0f172a;">📜 নিয়মাবলি</summary>
    <ul style="padding-left:18px;margin:8px 0 0;">
      <li>প্রতিটি পার্ট মন দিয়ে পড়ে কুইজে প্রথমবারেই সঠিক উত্তর দিলে ১০ পয়েন্ট। প্রতিটি পার্টের উত্তর একবারই গণ্য হয়।</li>
      <li>পার্টটি অন্তত ৪০ সেকেন্ড না পড়ে উত্তর দিলে সেই পার্টে আর পয়েন্ট পাওয়া যায় না।</li>
      <li>পুরো কোর্স শেষ করলে বোনাস ৫০ পয়েন্ট।</li>
      <li>${bn(TIERS.course)} পয়েন্ট হলে যেকোনো একটি প্রিমিয়াম কোর্স নিজেই বেছে নিয়ে সাথে সাথে খুলতে পারবেন, কোনো আবেদন লাগবে না।</li>
      <li>অন্য উপহার: ${bn(TIERS.book)} পয়েন্টে ইসলামিক বই, ${bn(TIERS.cash)} পয়েন্টে নগদ বা বড় উপহার। আবেদনের পর আমরা আপনার পড়াশোনা যাচাই করে সিদ্ধান্ত WhatsApp-এ জানাই।</li>
      <li>কিছু না নিলে পয়েন্ট জমা থাকে, পরে বড় উপহার নিতে পারবেন।</li>
      <li>একজন মানুষের একটাই অ্যাকাউন্ট। ভুয়া অ্যাকাউন্ট বা অসৎ উপায় ধরা পড়লে পয়েন্ট ও আবেদন বাতিল হবে।</li>
      <li>ইলম পয়েন্টের নিজস্ব কোনো টাকার মূল্য নেই, বিক্রি বা হস্তান্তর করা যায় না।</li>
    </ul></details>`;

  async function openPanel() {
    if (!state.logged_in) {
      modal(`<div style="background:linear-gradient(135deg,#0a1628,#1e3d6e);color:#fff;padding:26px 24px 22px;">
          <div style="font-size:34px;">🌟</div>
          <div style="font-size:21px;font-weight:800;margin-top:6px;">ইলম পয়েন্ট জিতুন</div>
          <div style="opacity:.85;margin-top:4px;line-height:1.7;">পড়ুন, কুইজে সঠিক উত্তর দিন, পয়েন্ট জমান — ${bn(GOAL)} পয়েন্ট থেকেই পুরস্কারের আবেদন।</div>
        </div>
        <div style="padding:20px 24px 22px;">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;font-size:13px;">
            <div style="background:#f8fafc;border-radius:12px;padding:10px 6px;">💎<br>প্রিমিয়াম কোর্স<br><b>${bn(TIERS.course)}</b></div>
            <div style="background:#f8fafc;border-radius:12px;padding:10px 6px;">📖<br>ইসলামিক বই<br><b>${bn(TIERS.book)}</b></div>
            <div style="background:#f8fafc;border-radius:12px;padding:10px 6px;">💰<br>নগদ উপহার<br><b>${bn(TIERS.cash)}</b></div>
          </div>
          <button onclick="document.getElementById('gic-reward-modal').style.display='none'; if (typeof openStudentAuth === 'function') openStudentAuth();" style="width:100%;margin-top:16px;background:linear-gradient(135deg,#c8972a,#e5b95c);color:#0a1628;border:0;border-radius:12px;padding:13px;font-weight:800;font-size:16px;cursor:pointer;">Google দিয়ে লগইন করে শুরু করুন</button>
          ${rules}
        </div>`);
      return;
    }
    await refresh();
    const bal = state.balance || 0;
    const pct = Math.min(100, Math.round(bal / GOAL * 100));
    const pending = (state.requests || []).find(r => r.status === 'pending');
    const reqList = (state.requests || []).map(r => `<div style="font-size:13px;padding:6px 0;border-bottom:1px dashed #e2e8f0;">${{ book: '📖 বই', course: '💎 কোর্স', cash: '💰 নগদ' }[r.gift] || ''} — ${r.status === 'pending' ? '⏳ যাচাই চলছে' : r.status === 'approved' ? '✅ অনুমোদিত' : '❌ অনুমোদিত হয়নি'}${r.note ? ' · ' + esc(r.note) : ''}</div>`).join('');
    let board = '';
    try {
      const lb = await rpc('gic_points_leaderboard');
      if (lb && lb.length) board = `<div style="font-weight:800;margin:16px 0 6px;color:#0f172a;">🏆 সেরা ১০</div>` + lb.map((x, i) => `<div style="display:flex;justify-content:space-between;font-size:13.5px;padding:5px 0;"><span>${bn(i + 1)}. ${esc(x.who)}</span><b>${bn(x.points)}</b></div>`).join('');
    } catch (e) {}
    const locked = lockedPremium();
    const canCourse = bal >= TIERS.course && locked.length > 0;
    const canGift = bal >= TIERS.book && !pending;
    const card = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-top:10px;';
    modal(`<div style="background:linear-gradient(135deg,#0a1628,#1e3d6e);color:#fff;padding:26px 24px 22px;">
        <div style="opacity:.8;font-size:13px;">আপনার ইলম পয়েন্ট</div>
        <div style="font-size:40px;font-weight:900;color:#f3d27a;line-height:1.1;">${bn(bal)}</div>
        <div style="background:rgba(255,255,255,.15);border-radius:99px;height:10px;margin-top:12px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#c8972a,#f3d27a);"></div></div>
        <div style="font-size:13px;opacity:.85;margin-top:6px;">${bal >= GOAL ? '🎉 পয়েন্ট দিয়ে পুরস্কার নিতে পারবেন!' : `প্রিমিয়াম কোর্স পর্যন্ত আর ${bn(GOAL - bal)} পয়েন্ট`}</div>
        <div style="display:flex;gap:16px;margin-top:12px;font-size:13px;opacity:.9;"><span>✅ সঠিক উত্তর: ${bn(state.chapters || 0)}</span><span>🎓 শেষ করা কোর্স: ${bn(state.courses_done || 0)}</span></div>
      </div>
      <div style="padding:18px 24px 22px;">
        <div style="font-weight:800;color:#0f172a;">🎁 পয়েন্ট দিয়ে কী করবেন?</div>
        <div style="${card}">
          <div style="font-weight:800;color:#0f172a;">💎 প্রিমিয়াম কোর্স নিন · ${bn(TIERS.course)} পয়েন্ট</div>
          ${canCourse ? `<div style="font-size:13px;color:#475569;margin-top:4px;">কোর্স বেছে নিন, সাথে সাথে খুলে যাবে।</div>
            <select id="gr-course" style="width:100%;padding:11px 13px;border:1.5px solid #cbd5e1;border-radius:11px;font:inherit;margin-top:8px;">${locked.map(c => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select>
            <button id="gr-btn" onclick="gicRedeemFromPanel()" style="width:100%;margin-top:10px;background:linear-gradient(135deg,#1a5f9e,#2f80c8);color:#fff;border:0;border-radius:12px;padding:13px;font-weight:800;font-size:15px;cursor:pointer;">${bn(TIERS.course)} পয়েন্ট দিয়ে কোর্সটি খুলুন</button>
            <div id="gr-msg" style="margin-top:8px;font-size:14px;"></div>`
          : `<div style="font-size:13.5px;color:#475569;margin-top:4px;">${bal < TIERS.course ? `আর ${bn(TIERS.course - bal)} পয়েন্ট জমালে নিজেই একটি প্রিমিয়াম কোর্স খুলতে পারবেন।` : 'সব প্রিমিয়াম কোর্স আপনার জন্য খোলা আছে, মাশাআল্লাহ।'}</div>`}
        </div>
        <div style="${card}">
          <div style="font-weight:800;color:#0f172a;">📖 অন্য উপহারের আবেদন</div>
          <div style="font-size:13px;color:#475569;margin-top:4px;">ইসলামিক বই ${bn(TIERS.book)} · নগদ বা বড় উপহার ${bn(TIERS.cash)} পয়েন্ট। GIC যাচাই করে WhatsApp-এ জানাবে।</div>
          ${canGift ? `<input id="gf-name" placeholder="পূর্ণ নাম" style="width:100%;padding:11px 13px;border:1.5px solid #cbd5e1;border-radius:11px;font:inherit;margin-top:8px;">
            <input id="gf-phone" placeholder="মোবাইল (WhatsApp)" inputmode="tel" style="width:100%;padding:11px 13px;border:1.5px solid #cbd5e1;border-radius:11px;font:inherit;margin-top:8px;">
            <select id="gf-choice" style="width:100%;padding:11px 13px;border:1.5px solid #cbd5e1;border-radius:11px;font:inherit;margin-top:8px;">
              ${[['book', '📖 ইসলামিক বই'], ['cash', '💰 নগদ বা বড় উপহার']].filter(([k]) => bal >= TIERS[k]).map(([k, t]) => `<option value="${k}">${t} — ${bn(TIERS[k])} পয়েন্ট</option>`).join('')}
            </select>
            <input id="gf-note" placeholder="কিছু বলতে চাইলে (ঐচ্ছিক)" style="width:100%;padding:11px 13px;border:1.5px solid #cbd5e1;border-radius:11px;font:inherit;margin-top:8px;">
            <button id="gf-btn" onclick="gicRequestGift()" style="width:100%;margin-top:10px;background:linear-gradient(135deg,#c8972a,#e5b95c);color:#0a1628;border:0;border-radius:12px;padding:13px;font-weight:800;font-size:15px;cursor:pointer;">আবেদন জমা দিন</button>
            <div id="gf-msg" style="margin-top:8px;font-size:14px;"></div>`
          : `<div style="font-size:13.5px;color:#475569;margin-top:6px;">${pending ? '⏳ আপনার একটি আবেদন যাচাই চলছে।' : `আর ${bn(Math.max(0, TIERS.book - bal))} পয়েন্ট জমালে আবেদন করতে পারবেন।`}</div>`}
        </div>
        <div style="${card}">
          <div style="font-weight:800;color:#0f172a;">🏦 জমিয়ে রাখুন</div>
          <div style="font-size:13.5px;color:#475569;margin-top:4px;">কিছু না নিলে পয়েন্ট জমা থাকবে। পড়া চালিয়ে যান: প্রতিটি সঠিক উত্তরে +১০, কোর্স শেষে +৫০।</div>
        </div>
        ${reqList ? `<div style="font-weight:800;margin:16px 0 4px;color:#0f172a;">আমার আবেদন</div>${reqList}` : ''}
        ${board}
        ${rules}
      </div>`);
  }
  window.gicOpenRewards = openPanel;

  // যে প্রিমিয়াম কোর্সগুলো এখনো খোলা নেই
  function lockedPremium() {
    const list = (typeof miniCoursesData !== 'undefined' && Array.isArray(miniCoursesData)) ? miniCoursesData : [];
    return list.filter(c => c && c.id > 0 && typeof window.gicIsPaid === 'function' && window.gicIsPaid(c) && !window.gicHasAccess(c));
  }
  window.gicLockedPremium = lockedPremium;

  // ১০০০ পয়েন্ট দিয়ে একটি প্রিমিয়াম কোর্স খোলা। হিসাব ও যাচাই পুরোটাই সার্ভারে।
  let redeeming = false;
  window.gicRedeemCourse = async function (courseId) {
    if (redeeming) return { success: false, message: 'একটু অপেক্ষা করুন...' };
    redeeming = true;
    try {
      const r = await rpc('gic_redeem_course', { p_course_id: parseInt(courseId, 10) });
      if (r && r.success) {
        if (typeof window.gicSyncMyCodes === 'function') { try { await window.gicSyncMyCodes(); } catch (e) {} }
        refresh();
      }
      return r || { success: false, message: 'আবার চেষ্টা করুন।' };
    } catch (e) { return { success: false, message: 'সংযোগে সমস্যা হয়েছে। আবার লগইন করে চেষ্টা করুন।' }; }
    finally { redeeming = false; }
  };
  window.gicRedeemFromPanel = async function () {
    const sel = document.getElementById('gr-course'), b = document.getElementById('gr-btn'), out = document.getElementById('gr-msg');
    if (!sel || !b) return;
    const id = parseInt(sel.value, 10);
    const title = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : '';
    if (!confirm(`${bn(TIERS.course)} পয়েন্ট দিয়ে "${title}" কোর্সটি খুলবেন?`)) return;
    b.disabled = true;
    const r = await window.gicRedeemCourse(id);
    out.style.color = r.success ? '#047857' : '#b91c1c'; out.textContent = (r.success ? '✅ ' : '') + (r.message || '');
    if (r.success) {
      b.style.display = 'none';
      setTimeout(() => { const m = document.getElementById('gic-reward-modal'); if (m) m.style.display = 'none'; if (typeof openCourseViewer === 'function') openCourseViewer(id); }, 1400);
    } else b.disabled = false;
  };
  window.gicRewardsState = () => Object.assign({ goal: GOAL, tiers: TIERS }, state);

  window.gicRequestGift = async function () {
    const v = id => (document.getElementById(id).value || '').trim();
    const out = document.getElementById('gf-msg'), b = document.getElementById('gf-btn');
    b.disabled = true;
    try {
      const r = await rpc('gic_request_gift', { p_name: v('gf-name'), p_phone: v('gf-phone'), p_choice: v('gf-choice'), p_note: v('gf-note') });
      out.style.color = r.success ? '#047857' : '#b91c1c'; out.textContent = (r.success ? '✅ ' : '') + r.message;
      if (r.success) { b.style.display = 'none'; refresh(); }
    } catch (e) { out.style.color = '#b91c1c'; out.textContent = '⚠️ সংযোগে সমস্যা হয়েছে।'; }
    finally { b.disabled = false; }
  };

  // ── পার্ট ও কুইজের সাথে যুক্ত করা ──────────────────────────────────
  window.addEventListener('DOMContentLoaded', () => {
    refresh();
    try { const c = client(); if (c) c.auth.onAuthStateChange(() => setTimeout(refresh, 300)); } catch (e) {}

    if (typeof showChapter === 'function') {
      const prevShow = showChapter;
      window.showChapter = async function (index) {
        const r = await prevShow(index);
        try {
          const course = miniCoursesData.find(c => c.id === currentCourseId);
          const ch = course && course.chapters[index];
          if (state.logged_in && ch && !ch.locked && ch.quiz) rpc('gic_points_start', { p_course_id: course.id, p_index: index }).catch(() => {});
        } catch (e) {}
        return r;
      };
    }
    if (typeof checkAnswer === 'function') {
      const prevCheck = checkAnswer;
      window.checkAnswer = function (selectedIndex) {
        const already = (typeof quizAnswered !== 'undefined') && quizAnswered;
        const res = prevCheck(selectedIndex);
        if (already || !state.logged_in) return res;
        const courseId = currentCourseId, index = currentChapterIndex;
        rpc('gic_points_answer', { p_course_id: courseId, p_index: index, p_answer: selectedIndex }).then(r => {
          if (!r || !r.logged_in) return;
          if (r.counted && r.correct) toast(`🌟 +${bn(r.points)} ইলম পয়েন্ট!${r.bonus ? ` কোর্স শেষ — +${bn(r.bonus)} বোনাস! 🎓` : ''}`);
          else if (r.reason === 'too_fast') toast('⏱️ তাড়াহুড়ো করে উত্তর দেওয়ায় এই পার্টে পয়েন্ট যোগ হয়নি। পরের পার্ট মন দিয়ে পড়ে উত্তর দিন।');
          if (typeof r.balance === 'number') { state.balance = r.balance; renderPill(); }
        }).catch(() => {});
        return res;
      };
    }
  });
})();
