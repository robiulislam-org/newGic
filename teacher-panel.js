/* Global Islamic Care — শিক্ষকের নিজের পাতা (teacher-login.html)
   স্বাগত, অবস্থা, প্রোফাইল সম্পূর্ণতা, আগ্রহের হিসাব, মাসিক প্রশ্ন, মেইনটেইন ফি, প্রোফাইল সেটিং। */
(function () {
  'use strict';
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const monthName = d => { const x = new Date(d); return MONTHS[x.getMonth()] + ' ' + bn(x.getFullYear()); };
  const dateBn = d => { try { return new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } };
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01';

  const CSS = `
  .tp-hero{display:flex;gap:14px;align-items:center}
  .tp-ph{width:68px;height:68px;border-radius:50%;object-fit:cover;border:2px solid var(--gold);flex:0 0 68px;background:var(--gold-soft);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:26px;color:var(--navy)}
  .tp-hero h1{margin:0 0 4px;font-size:20px;line-height:1.35}
  .tp-chip{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;padding:3px 10px;border-radius:99px}
  .tp-chip i{width:8px;height:8px;border-radius:50%;display:inline-block}
  .tp-meta{color:var(--muted);font-size:13.5px;margin-top:4px}
  .tp-bar{height:9px;background:#efe9dd;border-radius:99px;overflow:hidden;margin:8px 0 6px}
  .tp-bar b{display:block;height:100%;background:linear-gradient(90deg,var(--gold),var(--gold-light));border-radius:99px}
  .tp-tips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
  .tp-tip{font-size:12.5px;background:var(--amber-bg);color:var(--amber);border-radius:99px;padding:3px 10px}
  .tp-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  .tp-stat{background:#faf8f3;border:1px solid var(--border);border-radius:14px;padding:12px 8px;text-align:center}
  .tp-stat b{display:block;font-size:24px;color:var(--navy);line-height:1.2}
  .tp-stat span{font-size:12.5px;color:var(--muted);line-height:1.35;display:block;margin-top:2px}
  .tp-arrow{color:var(--gold);font-weight:800}
  .tp-row{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid #f1ece2;font-size:15px}
  .tp-row:last-child{border-bottom:0}
  .tp-pill{font-size:12.5px;font-weight:700;padding:3px 10px;border-radius:99px;white-space:nowrap}
  .tp-ok{background:var(--green-bg);color:var(--green)}
  .tp-wait{background:var(--amber-bg);color:var(--amber)}
  .tp-due{background:var(--red-bg);color:var(--red)}
  .tp-free{background:#eef2ff;color:#3730a3}
  .tp-switch{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 0}
  .tp-switch input{width:46px;height:26px;accent-color:var(--gold)}
  .tp-link{background:none;border:0;color:var(--navy-mid);font:inherit;font-weight:700;cursor:pointer;padding:8px 0;text-decoration:underline;text-underline-offset:3px}
  .tp-danger{color:var(--red)}
  .tp-in{width:100%;padding:12px 14px;border:1.5px solid var(--border);border-radius:12px;font:inherit;font-size:16px;margin-top:6px;background:#fff}
  `;
  function addCss() { if ($('tp-css')) return; const s = document.createElement('style'); s.id = 'tp-css'; s.textContent = CSS; document.head.appendChild(s); }

  function completeness(p) {
    const parts = [
      ['ছবি', 30, !!(p.photo_url && String(p.photo_url).trim())],
      ['নিজের সম্পর্কে', 15, (p.bio || '').trim().length > 40],
      ['যোগ্যতা', 15, Array.isArray(p.qualifications) ? p.qualifications.length > 0 : !!p.qualifications],
      ['যা পড়ান', 10, Array.isArray(p.specializations) ? p.specializations.length > 0 : !!p.specializations],
      ['পদবি', 10, !!(p.designation || '').trim()],
      ['পরিচিতি ভিডিও', 10, !!(p.demo_video_url || '').trim()],
      ['অভিজ্ঞতা', 5, +p.experience_years > 0],
      ['মাসিক ফি', 5, !!(p.monthly_fee || '').trim()]
    ];
    const score = parts.reduce((a, x) => a + (x[2] ? x[1] : 0), 0);
    return { score, missing: parts.filter(x => !x[2]) };
  }

  let ctx = null, payInfo = null;

  async function paymentInfo() {
    if (payInfo) return payInfo;
    try { const { data } = await db.rpc('gic_course_public_info'); payInfo = data || {}; } catch (e) { payInfo = {}; }
    return payInfo;
  }

  function render() {
    const { r, d, p } = ctx;
    const box = $('tp-panel');
    const comp = completeness(p);
    const joined = new Date(d.joined_at);
    const days = Math.max(0, Math.floor((Date.now() - joined.getTime()) / 86400000));
    const deleted = !!d.deleted_at;
    const shown = d.is_active && d.is_verified !== false;   // শিক্ষার্থীরা প্রোফাইল দেখছে কি না
    const status = deleted ? ['মুছে ফেলার অপেক্ষায়', '#b91c1c', '#fef2f2'] : d.is_active && !shown ? ['শিক্ষার্থীরা এখনো দেখছে না', '#92400e', '#fffbeb'] : d.is_active ? ['ওয়েবসাইটে লাইভ', '#047857', '#ecfdf5'] : ['ওয়েবসাইটে লুকানো', '#92400e', '#fffbeb'];
    const photo = p.photo_url && String(p.photo_url).trim() ? `<img class="tp-ph" src="${esc(p.photo_url)}" alt="">` : `<div class="tp-ph">${esc((p.name || 'শ').charAt(0))}</div>`;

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
      const pill = !f ? '<span class="tp-pill tp-due">বাকি</span>' : f.status === 'approved' ? '<span class="tp-pill tp-ok">পরিশোধিত</span>' : '<span class="tp-pill tp-wait">যাচাই চলছে</span>';
      return `<div class="tp-row"><span>${esc(monthName(m))}</span>${pill}</div>`;
    }).join('');

    const monthly = d.monthly;
    const reqs = d.requests || [];
    const pendingReq = k => reqs.find(x => x.kind === k && x.status === 'pending');

    box.innerHTML = `
      <div class="card">
        <div class="tp-hero">${photo}<div style="min-width:0">
          <h1>আসসালামু আলাইকুম, ${esc(p.name || '')}</h1>
          <span class="tp-chip" style="color:${status[1]};background:${status[2]}"><i style="background:${status[1]}"></i>${status[0]}</span>
          ${d.not_accepting && !deleted ? ' <span class="tp-chip" style="color:#3730a3;background:#eef2ff">এখন নতুন শিক্ষার্থী নিচ্ছেন না</span>' : ''}
          <div class="tp-meta">যোগ দিয়েছেন ${esc(dateBn(joined))} · ${bn(days)} দিন ধরে আমাদের সাথে</div>
        </div></div>
        <div style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;font-size:14.5px"><b>প্রোফাইল সম্পূর্ণ</b><b style="color:var(--gold)">${bn(comp.score)}%</b></div>
          <div class="tp-bar"><b style="width:${comp.score}%"></b></div>
          ${comp.missing.length ? `<div class="tp-tips">${comp.missing.slice(0, 4).map(m => `<span class="tp-tip">${esc(m[0])} দিলে +${bn(m[1])}%</span>`).join('')}</div>` : '<div style="font-size:13.5px;color:var(--green)">মাশাআল্লাহ, প্রোফাইল পুরো সম্পূর্ণ।</div>'}
        </div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:14px">
          ${shown ? `<a href="/teachers?id=${encodeURIComponent(r.slug || r.teacher_id)}" target="_blank" rel="noopener" style="font-weight:600;font-size:15px">ওয়েবসাইটে আমার প্রোফাইল ↗</a>` : ''}
          <a href="/policy#teacher-code" target="_blank" rel="noopener" style="font-weight:600;font-size:15px">শিক্ষকের আচরণবিধি ↗</a>
        </div>
      </div>

      ${deleted ? `<div class="card" style="border-color:#fecaca">
        <h2 style="margin-top:0">প্রোফাইল মুছে ফেলার অনুরোধ করা হয়েছে</h2>
        <p class="sub">আপনার প্রোফাইল এখন ওয়েবসাইটে দেখা যাচ্ছে না। ${esc(dateBn(new Date(new Date(d.deleted_at).getTime() + 30 * 86400000)))} পর্যন্ত চাইলে ফিরিয়ে আনতে পারবেন। এ সময় কোনো ফি লাগবে না।</p>
        ${pendingReq('restore') ? '<p style="color:var(--amber);font-weight:700">ফিরিয়ে আনার অনুরোধ অ্যাডমিনের অনুমোদনের অপেক্ষায়।</p>' : '<button class="btn" type="button" onclick="TP.req(\'restore\')">প্রোফাইল ফিরিয়ে আনুন</button>'}
      </div>` : ''}

      <div class="card">
        <h2 style="margin-top:0">আপনার প্রতি আগ্রহ</h2>
        <div class="tp-stats">
          <div class="tp-stat"><b>${bn(d.views_30)}</b><span>জন প্রোফাইল দেখেছেন<br>(৩০ দিনে)</span></div>
          <div class="tp-stat"><b>${bn(d.contacts_30)}</b><span>বার যোগাযোগে চেপেছেন<br>(৩০ দিনে)</span></div>
          <div class="tp-stat"><b>${bn(d.students_confirmed)}</b><span>জন শিক্ষার্থী পেয়েছেন<br>(GIC থেকে)</span></div>
        </div>
        <p class="sub" style="margin:10px 0 0;font-size:13.5px">শুরু থেকে মোট: ${bn(d.views_all)} জন দেখেছেন, ${bn(d.contacts_all)} বার যোগাযোগ। ভালো ছবি আর সম্পূর্ণ প্রোফাইলে বেশি অভিভাবক যোগাযোগ করেন।</p>
      </div>

      ${!deleted ? `<div class="card" id="tp-user-card">
        <h2 style="margin-top:0">আপনার প্রোফাইল লিংক</h2>
        <p class="sub" style="margin-bottom:10px">নিজের পছন্দের ইংরেজি ইউজারনেম দিন। এটাই আপনার প্রোফাইলের লিংক হবে, পুরনো লিংকও কাজ করবে।</p>
        <div style="font-size:15px;margin-bottom:10px;direction:ltr;text-align:left;word-break:break-all"><b>globalislamiccare.com/t/<span id="tp-un-cur">${esc(r.slug || '')}</span></b></div>
        <label for="tp-un" style="font-weight:700;font-size:14px">নতুন ইউজারনেম</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
          <input id="tp-un" type="text" inputmode="url" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="30" placeholder="যেমন: hafez-abdur-rahman" value="${esc(r.slug || '')}" style="flex:1;min-width:180px;padding:12px 14px;border:1.5px solid var(--border,#e2e8f0);border-radius:12px;font:inherit;font-size:16px;direction:ltr" oninput="this.value=this.value.toLowerCase().replace(/\s+/g,'-')">
          <button class="btn" type="button" id="tp-un-btn" style="margin-top:0;width:auto;padding:12px 18px;font-size:15px" onclick="TP.saveUsername()">সেভ করুন</button>
        </div>
        <div style="font-size:13px;color:var(--muted,#64748b);margin-top:8px;line-height:1.7">শুধু ইংরেজি ছোট অক্ষর (a-z), সংখ্যা আর হাইফেন (-), ৪ থেকে ৩০ অক্ষর। সপ্তাহে একবারের বেশি বদলানো যায় না।</div>
        <div class="msg" id="tp-un-msg"></div>
      </div>` : ''}

      ${!deleted && shown ? `<div class="card" style="background:linear-gradient(150deg,#0f2744,#1e3d6e);color:#fff;border:0">
        <h2 style="margin-top:0;color:#fff">আপনার প্রোফাইল শেয়ার করুন</h2>
        <p style="margin:0 0 12px;color:rgba(255,255,255,.82);font-size:14.5px;line-height:1.7">পরিচিত অভিভাবকদের গ্রুপে বা নিজের Facebook-এ শেয়ার করুন। শেয়ার করলে আপনার ছবি আর নামসহ সুন্দর প্রিভিউ দেখা যায়। সম্পূর্ণ প্রোফাইল, বেশি শেয়ার আর অভিভাবকদের আগ্রহ থাকলে শিক্ষক তালিকায় আপনার প্রোফাইল উপরের দিকে আসে।</p>
        <div style="font-size:14px;color:#e5b95c;font-weight:700;margin-bottom:12px">আপনার লিংক থেকে এসেছেন: ${bn(d.share_visits || 0)} জন</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn" type="button" style="margin-top:0;flex:1;min-width:140px;font-size:15px;padding:12px" onclick="TP.share('all')">প্রোফাইল শেয়ার করুন</button>
          <button class="btn ghost" type="button" style="margin-top:0;flex:1;min-width:140px" onclick="TP.share('copy')">লিংক কপি করুন</button>
        </div>
        <div class="msg" id="tp-share-msg"></div>
      </div>

      <div class="card">
        <h2 style="margin-top:0">অন্য শিক্ষকদের আমন্ত্রণ জানান</h2>
        <p class="sub" style="margin-bottom:12px">পরিচিত ভালো শিক্ষক থাকলে আপনার আমন্ত্রণ লিংক পাঠান। লিংকে আপনার নাম আর ছবিসহ আমন্ত্রণ দেখা যাবে, আর সেখান থেকে সরাসরি শিক্ষক হওয়ার আবেদন করতে পারবেন।</p>
        <button class="btn ghost" type="button" style="margin-top:0" onclick="TP.invite()">আমন্ত্রণ লিংক শেয়ার করুন</button>
        <div style="border-top:1px solid rgba(255,255,255,.15);margin-top:14px;padding-top:12px">
          <b style="color:#fff">অভিভাবকের মতামত নিন</b>
          <p style="margin:4px 0 10px;color:rgba(255,255,255,.8);font-size:14px;line-height:1.6">আপনার শিক্ষার্থীর অভিভাবককে একটা লিংক পাঠান। তিনি তারকা দিয়ে মতামত দেবেন, যাচাইয়ের পর প্রোফাইলে দেখাবে। প্রতিটি লিংক একবারই কাজ করে।</p>
          <button class="btn ghost" type="button" style="margin-top:0;background:#fff" onclick="TP.reviewLink()">মতামতের লিংক বানিয়ে পাঠান</button>
          <div class="msg" id="tp-rev-msg"></div>
        </div>
      </div>` : ''}

      <div class="card">
        <h2 style="margin-top:0">${esc(monthName(d.this_month))}: GIC থেকে কয়জন নতুন শিক্ষার্থী পেয়েছেন?</h2>
        ${monthly ? `<p class="sub" style="margin-bottom:6px">আপনি লিখেছেন: <b>${bn(monthly.new_students)} জন</b> ${monthly.confirmed ? '<span class="tp-pill tp-ok">নিশ্চিত</span>' : '<span class="tp-pill tp-wait">অ্যাডমিন দেখবেন</span>'}</p>` : '<p class="sub" style="margin-bottom:6px">মাসে একবার জানালেই হবে। এই হিসাব শুধু আপনার আর অ্যাডমিনের জন্য।</p>'}
        <div style="display:flex;gap:10px;align-items:flex-end">
          <input id="tp-ns" class="tp-in" type="number" min="0" max="100" inputmode="numeric" placeholder="যেমন: ২" style="max-width:140px" value="${monthly ? esc(monthly.new_students) : ''}">
          <button class="btn small" type="button" style="margin-top:0" onclick="TP.month()">${monthly ? 'বদলান' : 'জানান'}</button>
        </div>
        <div class="msg" id="tp-ns-msg"></div>
      </div>

      <div class="card">
        <h2 style="margin-top:0">মাসিক মেইনটেইন ফি</h2>
        ${deleted ? '<p class="sub">মুছে ফেলার অপেক্ষার সময় কোনো ফি নেই।</p>' : freeNow
          ? `<p class="sub"><span class="tp-pill tp-free">ফ্রি সময় চলছে</span> ${esc(dateBn(lastFree))} পর্যন্ত কোনো ফি নেই। এরপর মাসে ১০০ টাকা।</p>`
          : `<p class="sub" style="margin-bottom:4px">প্রতি মাসে ১০০ টাকা। ${unpaid.length ? `<b style="color:var(--red)">বাকি: ${bn(unpaid.length)} মাস</b>` : '<b style="color:var(--green)">সব মাসের ফি দেওয়া আছে, জাযাকাল্লাহু খাইরান।</b>'}</p>${feeRows}`}
        ${!deleted && unpaid.length ? `<div id="tp-pay" style="margin-top:14px;background:#faf8f3;border:1px solid var(--border);border-radius:14px;padding:14px">
          <b>ফি জমা দিন</b><div id="tp-paynums" class="sub" style="margin:4px 0 0;font-size:14px">নম্বর লোড হচ্ছে…</div>
          <label style="display:block;margin-top:10px;font-weight:600;font-size:14px">কোন মাসের</label>
          <select id="tp-pm" class="tp-in">${unpaid.map(m => `<option value="${m}">${esc(monthName(m))}</option>`).join('')}</select>
          <label style="display:block;margin-top:10px;font-weight:600;font-size:14px">কোন মাধ্যমে পাঠিয়েছেন</label>
          <select id="tp-pmeth" class="tp-in"><option value="bkash">বিকাশ</option><option value="nagad">নগদ</option></select>
          <label style="display:block;margin-top:10px;font-weight:600;font-size:14px">ট্রানজেকশন আইডি (TrxID)</label>
          <input id="tp-ptrx" class="tp-in" style="text-transform:uppercase" placeholder="যেমন: 9JK2L4M8NP">
          <button class="btn" type="button" onclick="TP.pay()">জমা দিন</button>
          <div class="msg" id="tp-pay-msg"></div>
        </div>` : ''}
      </div>

      ${!deleted ? `<div class="card" id="tools">
        <h2 style="margin-top:0">শিক্ষক টুল (GIC Bot)</h2>
        <p class="sub" style="margin-bottom:10px">বিনামূল্যে, শুধু GIC শিক্ষকদের জন্য। আপনার Windows কম্পিউটারে চলে।</p>
        <div class="tp-row"><span>ক্লাসের আগে শিক্ষার্থীর WhatsApp-এ Meet লিংক নিজে যায়</span></div>
        <div class="tp-row"><span>অভিভাবককে প্রতিদিনের রিপোর্ট পাঠান</span></div>
        <div class="tp-row"><span>মাসিক রসিদ আর কার বেতন বাকি, এক নজরে</span></div>
        <details style="margin-top:12px;background:#faf8f3;border:1px solid var(--border);border-radius:14px;padding:12px 14px">
          <summary style="font-weight:700;cursor:pointer;color:var(--navy)">কীভাবে চালু করবেন (৪ ধাপ)</summary>
          <ol style="margin:10px 0 0 20px;font-size:15px;line-height:1.8">
            <li><a href="https://nodejs.org" target="_blank" rel="noopener">nodejs.org</a> থেকে Node.js (LTS) ইন্সটল করুন।</li>
            <li>নিচের বাটন থেকে ZIP নামিয়ে <b>C:\\GIC_Bot</b> ফোল্ডারে Extract করুন।</li>
            <li>একবার <b>SETUP.bat</b>-এ ডাবল-ক্লিক করুন (কয়েক মিনিট লাগবে)।</li>
            <li>এরপর প্রতিদিন <b>GIC_Start.bat</b> চালান। প্রথমবার স্ক্রিনের QR কোড WhatsApp → Linked Devices থেকে স্ক্যান করুন।</li>
          </ol>
        </details>
        <p style="margin:12px 0 0;font-size:13.5px;color:var(--amber);line-height:1.6">শুধু নিজের শিক্ষার্থী ও অভিভাবকদের মেসেজ পাঠান। অপরিচিত নম্বরে একসাথে অনেক মেসেজ গেলে WhatsApp নম্বর বন্ধ করে দিতে পারে।</p>
        <form method="POST" action="/api/bot" id="tp-bot-form" style="margin:0">
          <input type="hidden" name="token" value="">
          <button class="btn" type="submit" onclick="this.form.elements.token.value = TP.tok()">GIC Bot ডাউনলোড করুন</button>
        </form>
        <p class="sub" style="margin:8px 0 0;font-size:13px;text-align:center">সমস্যা হলে WhatsApp করুন: <a href="https://wa.me/8801733017521" target="_blank" rel="noopener">01733-017521</a></p>
      </div>` : ''}

      <div class="card">
        <h2 style="margin-top:0">প্রোফাইল সেটিং</h2>
        ${deleted ? '<p class="sub">প্রোফাইল ফিরিয়ে আনলে এখানের সেটিং আবার পাবেন।</p>' : `
        <div class="tp-switch"><div><b>নতুন শিক্ষার্থী নিচ্ছি</b><div class="sub" style="font-size:13px;margin:0">বন্ধ করলে প্রোফাইলে লেখা থাকবে "এখন নতুন শিক্ষার্থী নিচ্ছেন না"।</div></div>
          <input type="checkbox" id="tp-acc" ${d.not_accepting ? '' : 'checked'} onchange="TP.accept(this.checked)" aria-label="নতুন শিক্ষার্থী নিচ্ছি"></div>
        <div style="border-top:1px solid #f1ece2;margin-top:8px;padding-top:6px">
          ${d.is_active
            ? (pendingReq('hide') ? '<p class="sub" style="color:var(--amber)">প্রোফাইল লুকানোর অনুরোধ অ্যাডমিনের অনুমোদনের অপেক্ষায়।</p>' : '<button class="tp-link" type="button" onclick="TP.req(\'hide\')">কিছুদিনের জন্য প্রোফাইল লুকাতে চাই</button>')
            : (pendingReq('unhide') ? '<p class="sub" style="color:var(--amber)">প্রোফাইল চালুর অনুরোধ অ্যাডমিনের অনুমোদনের অপেক্ষায়।</p>' : '<button class="tp-link" type="button" onclick="TP.req(\'unhide\')">প্রোফাইল আবার চালু করতে চাই</button>')}
          <br><button class="tp-link tp-danger" type="button" onclick="TP.req('delete')">প্রোফাইল মুছে ফেলতে চাই</button>
        </div>`}
        <div class="msg" id="tp-set-msg"></div>
      </div>`;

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
        await reload(); window.scrollTo({ top: $('tp-panel').offsetTop, behavior: 'smooth' });
      } catch (e) { msg('tp-pay-msg', netErr); }
    },
    async accept(on) {
      try { await rpc('teacher_set_accepting', { p_token: token, p_accepting: on }); await reload(); } catch (e) { msg('tp-set-msg', netErr); }
    },
    async req(kind) {
      const text = {
        hide: 'প্রোফাইল কিছুদিনের জন্য লুকানোর অনুরোধ পাঠাবেন? অ্যাডমিন অনুমোদন দিলে প্রোফাইল ওয়েবসাইটে দেখা যাবে না।',
        unhide: 'প্রোফাইল আবার চালুর অনুরোধ পাঠাবেন?',
        restore: 'প্রোফাইল ফিরিয়ে আনার অনুরোধ পাঠাবেন? অ্যাডমিন অনুমোদন দিলে আবার লাইভ হবে।',
        delete: 'প্রোফাইল মুছে ফেলতে চান?\n\nএখনই ওয়েবসাইট থেকে লুকিয়ে যাবে। ৩০ দিনের মধ্যে লগইন করে ফিরিয়ে আনতে পারবেন। ৩০ দিন পর প্রোফাইল মুছে যাবে।'
      }[kind];
      if (!confirm(text)) return;
      let reason = '';
      if (kind === 'hide' || kind === 'delete') { reason = prompt('কারণ লিখুন (ঐচ্ছিক):', '') || ''; }
      try { const r = await rpc('teacher_request', { p_token: token, p_kind: kind, p_reason: reason }); if (!r.success) return msg('tp-set-msg', r.message || 'আবার চেষ্টা করুন।'); await reload(); }
      catch (e) { msg('tp-set-msg', netErr); }
    }
  };

  window.gicTeacherPanel = async function (r, p) {
    addCss();
    let box = $('tp-panel');
    if (!box) {
      box = document.createElement('div'); box.id = 'tp-panel';
      const first = document.querySelector('#profileView > .card');
      if (first) { first.style.display = 'none'; first.parentNode.insertBefore(box, first.nextSibling); }
      else $('profileView').prepend(box);
    }
    ctx = { r, p, d: null };
    try {
      const d = await rpc('teacher_dashboard', { p_token: token });
      if (!d || !d.success) { const f = document.querySelector('#profileView > .card'); if (f) f.style.display = ''; return; }
      ctx.d = d; render();
      if (location.hash === '#tools' && $('tools')) setTimeout(() => $('tools').scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
    } catch (e) { const f = document.querySelector('#profileView > .card'); if (f) f.style.display = ''; }
  };
})();
