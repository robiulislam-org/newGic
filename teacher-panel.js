/* Global Islamic Care — শিক্ষকের নিজের পাতা (teacher-login.html)
   স্বাগত, অবস্থা, প্রোফাইল সম্পূর্ণতা, আগ্রহের হিসাব, মাসিক প্রশ্ন, মেইনটেইন ফি, প্রোফাইল সেটিং।
   ভাগ: tpHero (উপরে), tpHome (আমার হিসাব), tpLearn (টুল), tpFee ও tpSet (ফি ও সেটিং), tpWipe (একদম নিচে মোছা)।
   সাজ teacher-page.css-এ; goTab ও askBox teacher-login.html-এ। */
(function () {
  'use strict';
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const monthName = d => { const x = new Date(d); return MONTHS[x.getMonth()] + ' ' + bn(x.getFullYear()); };
  const dateBn = d => { try { return new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } };
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01';

  function completeness(p) {
    const parts = [
      ['ছবি', 30, !!(p.photo_url && String(p.photo_url).trim()), 'photoBtn'],
      ['নিজের সম্পর্কে', 15, (p.bio || '').trim().length > 40, 'fBio'],
      ['যোগ্যতা', 15, Array.isArray(p.qualifications) ? p.qualifications.length > 0 : !!p.qualifications, 'fQual'],
      ['যা পড়ান', 10, Array.isArray(p.specializations) ? p.specializations.length > 0 : !!p.specializations, 'fSpec'],
      ['পদবি', 10, !!(p.designation || '').trim(), 'fDesignation'],
      ['পরিচিতি ভিডিও', 10, !!(p.demo_video_url || '').trim(), 'fVideo'],
      ['অভিজ্ঞতা', 5, +p.experience_years > 0, 'fExp'],
      ['মাসিক ফি', 5, !!(p.monthly_fee || '').trim(), 'fFee']
    ];
    const score = parts.reduce((a, x) => a + (x[2] ? x[1] : 0), 0);
    return { score, missing: parts.filter(x => !x[2]) };
  }

  let ctx = null, payInfo = null;
  const p0 = () => ctx.p;

  async function paymentInfo() {
    if (payInfo) return payInfo;
    try { const { data } = await db.rpc('gic_course_public_info'); payInfo = data || {}; } catch (e) { payInfo = {}; }
    return payInfo;
  }

  // উপরের নীল অংশ। d না এলেও (নেট সমস্যা) নাম-ছবি দেখা যায়।
  function renderHero() {
    const { r, d, p } = ctx;
    const deleted = d && !!d.deleted_at;
    const shown = d && !deleted && d.is_active && d.is_verified !== false;   // শিক্ষার্থীরা প্রোফাইল দেখছে কি না
    const status = !d ? null : deleted ? ['মুছে ফেলার অপেক্ষায়', '#b3261e'] : shown ? ['ওয়েবসাইটে লাইভ', '#047857'] : d.is_active ? ['শিক্ষার্থীরা এখনো দেখছে না', '#8a4b08'] : ['ওয়েবসাইটে লুকানো', '#8a4b08'];
    const photo = p.photo_url && String(p.photo_url).trim() ? `<img class="hero-ph" src="${esc(p.photo_url)}" alt="">` : `<div class="hero-ph" aria-hidden="true">${esc((p.name || 'শ').trim().charAt(0))}</div>`;
    const days = d ? Math.max(0, Math.floor((Date.now() - new Date(d.joined_at).getTime()) / 86400000)) : 0;
    $('tpHero').innerHTML = `
      <div class="hero-id">${photo}<div style="min-width:0">
        <div class="hero-hi">আসসালামু আলাইকুম</div>
        <h1>${esc(p.name || '')}</h1>
        ${p.designation ? `<div class="hero-des">${esc(p.designation)}</div>` : ''}
      </div></div>
      ${d ? `<div class="hero-meta"><span class="chip" style="--c:${status[1]}">${status[0]}</span>${d.not_accepting && !deleted ? '<span class="chip" style="--c:#123fb4">এখন নতুন শিক্ষার্থী নিচ্ছেন না</span>' : ''}<span>${esc(dateBn(d.joined_at).replace(/,/g, ''))} থেকে আমাদের সাথে, ${bn(days)} দিন</span></div>` : ''}
      ${shown ? `<div class="hero-btns"><a class="btn" href="/teachers?id=${encodeURIComponent(r.slug || r.teacher_id)}" target="_blank" rel="noopener">আমার প্রোফাইল দেখুন</a><button class="btn line" type="button" onclick="goTab('home','tp-user-card')">শেয়ার করুন</button></div>` : ''}`;
  }

  function render() {
    const { r, d, p } = ctx;
    const comp = completeness(p);
    const deleted = !!d.deleted_at;
    const shown = d.is_active && d.is_verified !== false;
    renderHero();

    // ── ফি-র মাসগুলো ──
    const freeUntil = new Date(d.free_until);
    const now = new Date();
    const fees = d.fees || [];
    const feeOf = m => fees.find(f => String(f.month).slice(0, 7) === m.slice(0, 7) && f.status !== 'rejected');
    const months = [];
    if (!deleted) {
      for (let x = new Date(freeUntil.getFullYear(), freeUntil.getMonth(), 1); x <= now; x = new Date(x.getFullYear(), x.getMonth() + 1, 1)) months.push(ymd(x));
    }
    const unpaid = months.filter(m => !feeOf(m));
    const freeNow = now < freeUntil;
    const lastFree = new Date(freeUntil.getTime() - 86400000);
    const feeRows = months.slice().reverse().slice(0, 12).map(m => {
      const f = feeOf(m);
      const pill = !f ? '<span class="pill due">বাকি</span>' : f.status === 'approved' ? '<span class="pill ok">পরিশোধিত</span>' : '<span class="pill wait">যাচাই চলছে</span>';
      return `<div class="row"><span>${esc(monthName(m))}</span>${pill}</div>`;
    }).join('');
    const feeTab = document.querySelector('[data-tab="settings"]');
    if (feeTab) feeTab.classList.toggle('dot', unpaid.length > 0);

    const monthly = d.monthly;
    const reqs = d.requests || [];
    const pendingReq = k => reqs.find(x => x.kind === k && x.status === 'pending');
    const full = Math.floor(comp.score / 10), half = comp.score % 10 >= 5;
    const dots = Array.from({ length: 10 }, (_, i) => `<i class="${i < full ? 'on' : i === full && half ? 'half' : ''}"></i>`).join('');

    // ── আমার হিসাব ──
    $('tpHome').innerHTML = `
      ${deleted ? `<div class="card red">
        <h2>প্রোফাইল মুছে ফেলার অনুরোধ করা হয়েছে</h2>
        <p class="sub">আপনার প্রোফাইল এখন ওয়েবসাইটে দেখা যাচ্ছে না। ${esc(dateBn(new Date(new Date(d.deleted_at).getTime() + 30 * 86400000)))} পর্যন্ত চাইলে ফিরিয়ে আনতে পারবেন। এ সময় কোনো ফি লাগবে না।</p>
        ${pendingReq('restore') ? '<span class="pill wait">ফিরিয়ে আনার অনুরোধ অনুমোদনের অপেক্ষায়</span>' : '<button class="btn" type="button" style="margin-top:0" onclick="TP.req(\'restore\')">প্রোফাইল ফিরিয়ে আনুন</button>'}
        <div class="msg" id="tp-res-msg"></div>
      </div>` : ''}

      <div class="card">
        <div class="done"><h2>প্রোফাইল সম্পূর্ণ</h2><b>${bn(comp.score)}%</b></div>
        <div class="dots" role="img" aria-label="${bn(comp.score)} শতাংশ সম্পূর্ণ">${dots}</div>
        ${comp.missing.length ? `<div class="tips">${comp.missing.slice(0, 4).map(m => `<button type="button" onclick="goTab('profile','${m[3]}')">${esc(m[0])} দিলে +${bn(m[1])}%</button>`).join('')}</div>` : '<p class="sub" style="margin:0;color:var(--green)">মাশাআল্লাহ, প্রোফাইল পুরো সম্পূর্ণ।</p>'}
      </div>

      <div class="card">
        <h2>আপনার প্রতি আগ্রহ</h2>
        <div class="stats">
          <div><b>${bn(d.views_30)}</b><span>জন প্রোফাইল দেখেছেন</span></div>
          <div><b>${bn(d.contacts_30)}</b><span>বার যোগাযোগে চেপেছেন</span></div>
          <div><b>${bn(d.students_confirmed)}</b><span>জন শিক্ষার্থী পেয়েছেন</span></div>
        </div>
        <p class="note">দেখা আর যোগাযোগ গত ৩০ দিনের, শিক্ষার্থী শুরু থেকে GIC-এর মাধ্যমে।</p>
        <p class="note" style="margin-top:6px">শুরু থেকে মোট: ${bn(d.views_all)} জন দেখেছেন, ${bn(d.contacts_all)} বার যোগাযোগ। ভালো ছবি আর সম্পূর্ণ প্রোফাইলে বেশি অভিভাবক যোগাযোগ করেন।</p>
      </div>

      ${!deleted ? `<div class="card" id="tp-user-card">
        <h2>${shown ? 'আপনার প্রোফাইল শেয়ার করুন' : 'আপনার প্রোফাইল লিংক'}</h2>
        ${shown ? '<p class="sub">যত বেশি মানুষ আপনার প্রোফাইল দেখবেন, নতুন শিক্ষার্থী পাওয়ার সুযোগ তত বাড়বে। ছবি আর লেখা তৈরি আছে, শুধু শেয়ার করুন।</p><div id="ts-box"></div>' : ''}
        <div class="linkbox" dir="ltr" style="margin-top:14px">globalislamiccare.com/t/<span id="tp-un-cur">${esc(r.slug || '')}</span></div>
        ${shown ? `<button class="btn ghost" type="button" style="margin-top:12px" onclick="TP.share('copy')">লিংক কপি করুন</button>
        <div class="msg" id="tp-share-msg"></div>
        <div class="ts-gain"><div><b>${bn(d.share_visits || 0)}</b><span>বার আপনার লিংক থেকে প্রোফাইল খোলা হয়েছে</span></div>
        <p>আপনার লিংক থেকে যত মানুষ আসবেন, শিক্ষক তালিকায় আপনার প্রোফাইল উপরে ওঠার সুযোগ তত বাড়বে। গত ৬০ দিনের হিসাব ধরা হয়।</p></div>` : ''}
        <details class="fold"><summary>লিংকের নাম (ইউজারনেম) বদলান</summary>
          <p class="sub" style="margin:0">নিজের পছন্দের ইংরেজি ইউজারনেম দিন। এটাই আপনার প্রোফাইলের লিংক হবে, পুরনো লিংকও কাজ করবে।</p>
          <label for="tp-un">নতুন ইউজারনেম</label>
          <div class="inline" style="margin-top:0">
            <input id="tp-un" type="text" inputmode="url" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="30" placeholder="যেমন: hafez-abdur-rahman" value="${esc(r.slug || '')}" dir="ltr" oninput="this.value=this.value.toLowerCase().replace(/\s+/g,'-')">
            <button class="btn" type="button" id="tp-un-btn" onclick="TP.saveUsername()">সেভ করুন</button>
          </div>
          <p class="note" style="margin-top:8px">শুধু ইংরেজি ছোট অক্ষর (a-z), সংখ্যা আর হাইফেন (-), ৪ থেকে ৩০ অক্ষর। সপ্তাহে একবারের বেশি বদলানো যায় না।</p>
          <div class="msg" id="tp-un-msg"></div>
        </details>
      </div>` : ''}

      <div class="card">
        <h2>${esc(monthName(d.this_month))}: GIC থেকে কয়জন নতুন শিক্ষার্থী পেয়েছেন?</h2>
        ${monthly ? `<p class="sub" style="margin:0">আপনি লিখেছেন: <b>${bn(monthly.new_students)} জন</b> ${monthly.confirmed ? '<span class="pill ok">নিশ্চিত</span>' : '<span class="pill wait">অ্যাডমিন দেখবেন</span>'}</p>` : '<p class="sub" style="margin:0">মাসে একবার জানালেই হবে। এই হিসাব শুধু আপনার আর অ্যাডমিনের জন্য।</p>'}
        <div class="inline">
          <input id="tp-ns" type="number" min="0" max="100" inputmode="numeric" placeholder="যেমন: ২" aria-label="নতুন শিক্ষার্থীর সংখ্যা" value="${monthly ? esc(monthly.new_students) : ''}">
          <button class="btn" type="button" onclick="TP.month()">${monthly ? 'বদলান' : 'জানান'}</button>
        </div>
        <div class="msg" id="tp-ns-msg"></div>
      </div>

      ${!deleted && shown ? `<div class="card">
        <div class="ask">
          <h2>অভিভাবকের মতামত নিন</h2>
          <p class="sub">আপনার শিক্ষার্থীর অভিভাবককে একটা লিংক পাঠান। তিনি তারকা দিয়ে মতামত দেবেন, যাচাইয়ের পর প্রোফাইলে দেখাবে। প্রতিটি লিংক একবারই কাজ করে।</p>
          <button class="btn ghost" type="button" onclick="TP.reviewLink()">মতামতের লিংক বানিয়ে পাঠান</button>
          <div class="msg" id="tp-rev-msg"></div>
        </div>
        <div class="ask">
          <h2>অন্য শিক্ষকদের আমন্ত্রণ জানান</h2>
          <p class="sub">পরিচিত ভালো শিক্ষক থাকলে আপনার আমন্ত্রণ লিংক পাঠান। লিংকে আপনার নাম আর ছবিসহ আমন্ত্রণ দেখা যাবে, আর সেখান থেকে সরাসরি শিক্ষক হওয়ার আবেদন করতে পারবেন।</p>
          <button class="btn ghost" type="button" onclick="TP.invite()">আমন্ত্রণ লিংক শেয়ার করুন</button>
        </div>
      </div>` : ''}`;

    // ── কোর্স ও টুল ──
    $('tpLearn').innerHTML = !deleted ? `<div class="card" id="tools">
        <h2>শিক্ষক টুল (GIC Bot)</h2>
        <p class="sub">বিনামূল্যে, শুধু GIC শিক্ষকদের জন্য। আপনার Windows কম্পিউটারে চলে।</p>
        <ul class="nuq">
          <li>ক্লাসের আগে শিক্ষার্থীর WhatsApp-এ Meet লিংক নিজে যায়</li>
          <li>অভিভাবককে প্রতিদিনের রিপোর্ট পাঠান</li>
          <li>মাসিক রসিদ আর কার বেতন বাকি, এক নজরে</li>
        </ul>
        <details class="fold" style="margin-top:4px">
          <summary>কীভাবে চালু করবেন (৪ ধাপ)</summary>
          <ol class="steps-ol">
            <li><a href="https://nodejs.org" target="_blank" rel="noopener">nodejs.org</a> থেকে Node.js (LTS) ইন্সটল করুন।</li>
            <li>নিচের বাটন থেকে ZIP নামিয়ে <b>C:\\GIC_Bot</b> ফোল্ডারে Extract করুন।</li>
            <li>একবার <b>SETUP.bat</b>-এ ডাবল-ক্লিক করুন (কয়েক মিনিট লাগবে)।</li>
            <li>এরপর প্রতিদিন <b>GIC_Start.bat</b> চালান। প্রথমবার স্ক্রিনের QR কোড WhatsApp → Linked Devices থেকে স্ক্যান করুন।</li>
          </ol>
        </details>
        <p class="note" style="color:var(--amber)">শুধু নিজের শিক্ষার্থী ও অভিভাবকদের মেসেজ পাঠান। অপরিচিত নম্বরে একসাথে অনেক মেসেজ গেলে WhatsApp নম্বর বন্ধ করে দিতে পারে।</p>
        <form method="POST" action="/api/bot" id="tp-bot-form" style="margin:0">
          <input type="hidden" name="token" value="">
          <button class="btn ghost" type="submit" onclick="this.form.elements.token.value = TP.tok()">GIC Bot ডাউনলোড করুন</button>
        </form>
        <p class="note" style="text-align:center">সমস্যা হলে WhatsApp করুন: <a href="https://wa.me/8801733017521" target="_blank" rel="noopener">01733-017521</a></p>
      </div>` : '<div class="card"><p class="sub" style="margin:0">প্রোফাইল ফিরিয়ে আনলে এখানের কোর্স আর টুল আবার পাবেন।</p></div>';

    // ── ফি ও সেটিং ──
    $('tpFee').innerHTML = `<div class="card">
        <h2>মাসিক মেইনটেইন ফি</h2>
        ${deleted ? '<p class="sub" style="margin:0">মুছে ফেলার অপেক্ষার সময় কোনো ফি নেই।</p>' : freeNow
          ? `<p class="sub" style="margin:0"><span class="pill free">ফ্রি সময় চলছে</span> ${esc(dateBn(lastFree))} পর্যন্ত কোনো ফি নেই। এরপর মাসে ১০০ টাকা।</p>`
          : `<p class="sub" style="margin:0 0 4px">প্রতি মাসে ১০০ টাকা। ${unpaid.length ? `<b style="color:var(--red)">বাকি: ${bn(unpaid.length)} মাস</b>` : '<b style="color:var(--green)">সব মাসের ফি দেওয়া আছে, জাযাকাল্লাহু খাইরান।</b>'}</p>${feeRows}`}
        ${!deleted && unpaid.length ? `<div id="tp-pay" class="paybox">
          <h3>ফি জমা দিন</h3><div id="tp-paynums" class="sub" style="margin:4px 0 0">নম্বর লোড হচ্ছে…</div>
          <label for="tp-pm">কোন মাসের</label>
          <select id="tp-pm">${unpaid.map(m => `<option value="${m}">${esc(monthName(m))}</option>`).join('')}</select>
          <label for="tp-pmeth">কোন মাধ্যমে পাঠিয়েছেন</label>
          <select id="tp-pmeth"><option value="bkash">বিকাশ</option><option value="nagad">নগদ</option></select>
          <label for="tp-ptrx">ট্রানজেকশন আইডি (TrxID)</label>
          <input id="tp-ptrx" style="text-transform:uppercase" placeholder="যেমন: 9JK2L4M8NP">
          <button class="btn" type="button" onclick="TP.pay()">জমা দিন</button>
          <div class="msg" id="tp-pay-msg"></div>
        </div>` : ''}
      </div>`;

    $('tpSet').innerHTML = `<div class="card">
        <h2>প্রোফাইল সেটিং</h2>
        ${deleted ? '<p class="sub" style="margin:0">প্রোফাইল ফিরিয়ে আনলে এখানের সেটিং আবার পাবেন।</p>' : `
        <label class="switch"><span>নতুন শিক্ষার্থী নিচ্ছি<small>বন্ধ করলে প্রোফাইলে লেখা থাকবে "এখন নতুন শিক্ষার্থী নিচ্ছেন না"।</small></span>
          <input type="checkbox" role="switch" id="tp-acc" ${d.not_accepting ? '' : 'checked'} onchange="TP.accept(this.checked)"></label>
        <div style="border-top:1px solid var(--line);margin-top:14px;padding-top:6px">
          ${d.is_active
            ? (pendingReq('hide') ? '<p class="note">প্রোফাইল লুকানোর অনুরোধ অ্যাডমিনের অনুমোদনের অপেক্ষায়।</p>' : '<button class="textlink" type="button" onclick="TP.req(\'hide\')">কিছুদিনের জন্য প্রোফাইল লুকাতে চাই</button>')
            : (pendingReq('unhide') ? '<p class="note">প্রোফাইল চালুর অনুরোধ অ্যাডমিনের অনুমোদনের অপেক্ষায়।</p>' : '<button class="textlink" type="button" onclick="TP.req(\'unhide\')">প্রোফাইল আবার চালু করতে চাই</button>')}
        </div>`}
        <div class="msg" id="tp-set-msg"></div>
      </div>`;

    // ── সবার নিচে: প্রোফাইল মোছা ──
    $('tpWipe').innerHTML = deleted ? '' : `<div class="wipe">
        <button class="textlink" type="button" onclick="TP.req('delete')">প্রোফাইল মুছে ফেলতে চাই</button>
        <p>চাপলে আগে আপনাকে জিজ্ঞেস করা হবে।</p>
        <div class="msg" id="tp-del-msg"></div>
      </div>`;

    if ($('ts-box') && window.GICTeacherShare) window.GICTeacherShare.mount($('ts-box'), { name: p.name, slug: r.slug || r.teacher_id, designation: p.designation, subjects: p.specializations, photo: p.photo_url, gender: ctx.gender });

    if ($('tp-paynums')) paymentInfo().then(i => {
      const el = $('tp-paynums'); if (!el) return;
      const nums = [i.bkash && `বিকাশ (Send Money): <b>${esc(i.bkash)}</b>`, i.nagad && `নগদ (Send Money): <b>${esc(i.nagad)}</b>`].filter(Boolean);
      el.innerHTML = nums.length ? nums.join('<br>') + '<br>১০০ টাকা পাঠিয়ে নিচে ট্রানজেকশন আইডি দিন।' : 'পেমেন্ট নম্বরের জন্য WhatsApp-এ অ্যাডমিনকে জানান।';
    });
  }

  async function reload() {
    try {
      const d = await rpc('teacher_dashboard', { p_token: token });
      if (!d || !d.success) return;
      ctx.d = d; render();
    } catch (e) {}
  }

  window.TP = {
    async reviewLink() {
      try {
        const r = await rpc('teacher_create_review_link', { p_token: token });
        if (!r.success) return msg('tp-rev-msg', r.message || 'আবার চেষ্টা করুন।');
        const url = 'https://globalislamiccare.com/review?k=' + r.key;
        const text = 'আসসালামু আলাইকুম। আমার পড়ানো নিয়ে আপনার মতামত জানালে খুশি হব, এক মিনিট লাগবে:\n' + url;
        if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
      } catch (e) { msg('tp-rev-msg', netErr); }
    },
    tok() { return token; },
    invite() {
      const r = ctx.r, p = ctx.p;
      const url = 'https://globalislamiccare.com/join/' + encodeURIComponent(r.slug || r.teacher_id);
      const text = 'আসসালামু আলাইকুম। আমি Global Islamic Care-এ শিক্ষক হিসেবে আছি। আপনিও যাচাইকৃত মুসলিম শিক্ষকদের এই প্ল্যাটফর্মে যোগ দিতে পারেন:';
      if (window.GICShare) return window.GICShare.open({ url, title: (p.name || '') + ' আপনাকে Global Islamic Care-এ শিক্ষক হিসেবে আমন্ত্রণ জানিয়েছেন', text, heading: 'আমন্ত্রণ লিংক শেয়ার করুন' });
      window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank', 'noopener');
    },
    async saveUsername() {
      const inp = $('tp-un'), btn = $('tp-un-btn');
      const v = String(inp.value || '').trim().toLowerCase();
      if (!/^[a-z0-9-]{4,30}$/.test(v)) return msg('tp-un-msg', 'শুধু ইংরেজি ছোট অক্ষর (a-z), সংখ্যা আর হাইফেন (-) দিয়ে ৪ থেকে ৩০ অক্ষর লিখুন।');
      btn.disabled = true;
      try {
        const r = await rpc('teacher_set_username', { p_token: token, p_username: v });
        if (!r.success) return msg('tp-un-msg', r.message || 'আবার চেষ্টা করুন।');
        ctx.r.slug = r.slug; inp.value = r.slug; $('tp-un-cur').textContent = r.slug;
        if ($('ts-box') && window.GICTeacherShare) window.GICTeacherShare.mount($('ts-box'), { name: p0().name, slug: r.slug, designation: p0().designation, subjects: p0().specializations, photo: p0().photo_url, gender: ctx.gender });
        msg('tp-un-msg', r.unchanged ? 'এটাই আপনার এখনকার ইউজারনেম।' : 'সেভ হয়েছে। নতুন লিংক: globalislamiccare.com/t/' + r.slug, true);
      } catch (e) { msg('tp-un-msg', netErr); } finally { btn.disabled = false; }
    },
    share(kind) {
      const r = ctx.r, p = ctx.p;
      const url = 'https://globalislamiccare.com/t/' + encodeURIComponent(r.slug || r.teacher_id) + '?s=1';
      const text = (p.name || '') + ' — Global Islamic Care-এর যাচাইকৃত শিক্ষক। অনলাইনে বা বাসায় এসে পড়াই। প্রোফাইল দেখুন:';
      if (kind === 'all' && window.GICShare) return window.GICShare.open({ url, title: (p.name || '') + ' | Global Islamic Care-এর যাচাইকৃত শিক্ষক', text, heading: 'প্রোফাইল শেয়ার করুন' });
      if (kind === 'wa' || kind === 'all') window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank', 'noopener');
      else if (kind === 'fb') window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url), '_blank', 'noopener');
      else { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => msg('tp-share-msg', 'লিংক কপি হয়েছে।', true), () => msg('tp-share-msg', url, true)); }
    },
    async month() {
      const v = parseInt(bnToEn($('tp-ns').value), 10);
      try { const r = await rpc('teacher_report_month', { p_token: token, p_new_students: isNaN(v) ? -1 : v }); if (!r.success) return msg('tp-ns-msg', r.message || 'আবার চেষ্টা করুন।'); await reload(); msg('tp-ns-msg', 'জাযাকাল্লাহু খাইরান, জানানো হয়েছে।', true); }
      catch (e) { msg('tp-ns-msg', netErr); }
    },
    async pay() {
      try {
        const r = await rpc('teacher_submit_fee', { p_token: token, p_month: $('tp-pm').value, p_method: $('tp-pmeth').value, p_trx: $('tp-ptrx').value });
        if (!r.success) return msg('tp-pay-msg', r.message || 'আবার চেষ্টা করুন।');
        await reload(); window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) { msg('tp-pay-msg', netErr); }
    },
    async accept(on) {
      try { await rpc('teacher_set_accepting', { p_token: token, p_accepting: on }); await reload(); } catch (e) { msg('tp-set-msg', netErr); }
    },
    async req(kind) {
      const q = {
        hide: { title: 'প্রোফাইল কিছুদিনের জন্য লুকাবেন?', text: 'অ্যাডমিন অনুমোদন দিলে প্রোফাইল ওয়েবসাইটে দেখা যাবে না।', yes: 'অনুরোধ পাঠান', reason: true },
        unhide: { title: 'প্রোফাইল আবার চালু করবেন?', text: 'অনুরোধটা অ্যাডমিনের কাছে যাবে।', yes: 'অনুরোধ পাঠান' },
        restore: { title: 'প্রোফাইল ফিরিয়ে আনবেন?', text: 'অ্যাডমিন অনুমোদন দিলে আবার লাইভ হবে।', yes: 'অনুরোধ পাঠান' },
        delete: { title: 'সত্যিই প্রোফাইল মুছে ফেলবেন?', text: 'এখনই ওয়েবসাইট থেকে লুকিয়ে যাবে। ৩০ দিনের মধ্যে লগইন করে ফিরিয়ে আনতে পারবেন। ৩০ দিন পর প্রোফাইল মুছে যাবে।', yes: 'হ্যাঁ, মুছে ফেলুন', no: 'না, প্রোফাইল থাকুক', danger: true, reason: true }
      }[kind];
      const box = { delete: 'tp-del-msg', restore: 'tp-res-msg' }[kind] || 'tp-set-msg';
      const a = await askBox(q);
      if (!a) return;
      try {
        const r = await rpc('teacher_request', { p_token: token, p_kind: kind, p_reason: a.reason || '' });
        if (!r.success) return msg(box, r.message || 'আবার চেষ্টা করুন।');
        await reload();
        if (kind === 'delete') goTab('home');   // ফিরিয়ে আনার বাটন প্রথম পাতায়
      } catch (e) { if (!e || e.message !== 'expired') msg(box, netErr); }
    }
  };

  window.gicTeacherPanel = async function (r, p) {
    ctx = { r, p, d: null };
    ['tpHome', 'tpLearn', 'tpFee', 'tpSet', 'tpWipe'].forEach(id => { $(id).innerHTML = ''; });
    renderHero();
    const fail = () => { $('tpHome').innerHTML = '<div class="card"><h2>হিসাব আনা যায়নি</h2><p class="sub">ইন্টারনেট চেক করে আবার চেষ্টা করুন। প্রোফাইল বদলাতে পারবেন।</p><button class="btn ghost" type="button" style="margin-top:0" onclick="openProfile()">আবার চেষ্টা করুন</button></div>'; };
    try {
      // কার্ডে "শিক্ষক" না "শিক্ষিকা" লেখা হবে; না এলে "শিক্ষক"
      const genderP = Promise.resolve(db.from('teachers').select('gender').eq('id', r.teacher_id).maybeSingle()).then(x => (x.data || {}).gender, () => null);
      const d = await rpc('teacher_dashboard', { p_token: token });
      if (!d || !d.success) return fail();
      ctx.gender = await genderP;
      ctx.d = d; render();
      if (location.hash === '#tools' && $('tools')) setTimeout(() => { history.replaceState(null, '', location.pathname + location.search); goTab('learn'); $('tools').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 200);
    } catch (e) { if (!e || e.message !== 'expired') fail(); }
  };
})();
