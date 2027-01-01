/* Global Islamic Care — শিক্ষকের শেয়ার বাক্স (teacher-login.html)
   আগে থেকে লেখা ক্যাপশন, নাম-ছবি-বিষয়সহ শেয়ার কার্ড (চারকোনা ও স্টোরি), আর এক চাপে শেয়ার।
   কার্ড শিক্ষকের ফোনেই তৈরি হয়, কোথাও পাঠানো হয় না। teacher-panel.js থেকে ডাকা হয়। */
(function () {
  'use strict';
  const SITE = 'https://globalislamiccare.com/t/';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const list = v => (Array.isArray(v) ? v : String(v || '').split(/[\n,]/)).map(clean).filter(Boolean);
  // কার্ডে মানায় এমন বিষয়: এলাকার নাম আর লম্বা বাক্য বাদ
  const subjectsOf = v => list(v).map(t => t.replace(/[।.\s]+$/, '')).filter(t => t && t.length <= 30 && !/হোম টিউশন/.test(t)).filter((t, i, a) => a.indexOf(t) === i);
  let S = null;   // চলতি শিক্ষকের তথ্য ও কার্ডের অবস্থা

  const joinBn = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' ও ' + a[a.length - 1];
  function captions() {
    const { name, subjects, url, role } = S;
    const sub = joinBn(subjects.slice(0, 3)) || 'কুরআন ও দ্বীনি শিক্ষা';
    return [
      ['অভিভাবকদের জন্য', `আসসালামু আলাইকুম।\nআপনার সন্তান বা পরিবারের কারও জন্য দ্বীনি শিক্ষক খুঁজছেন?\n\nআমি ${name}। যা পড়াই: ${sub}।\nপ্রথম ক্লাস ফ্রি। ক্লাস করে দেখুন, ভালো লাগলে তবেই নিয়মিত শুরু করবেন।\n\nআমার যোগ্যতা ও বিস্তারিত এখানে দেখুন:\n${url}`],
      ['পেশাদার (LinkedIn)', `আমি ${name}, Global Islamic Care-এর একজন যাচাইকৃত ${role}।\n\nপড়ানোর বিষয়: ${sub}।\nআমার যোগ্যতা, অভিজ্ঞতা ও পড়ানোর বিষয় এক জায়গায় দেখা যাবে এই প্রোফাইলে:\n${url}\n\nপরিচিত কারও শিক্ষক প্রয়োজন হলে লিংকটা পাঠিয়ে দিতে পারেন।`],
      ['ছোট করে', `${sub} শিখতে চান? প্রথম ক্লাস ফ্রি।\nআমার প্রোফাইল: ${url}`]
    ];
  }

  // ── কার্ড আঁকা ──
  const F = (w, px) => `${w} ${px}px "Hind Siliguri", sans-serif`;
  const T = px => `700 ${px}px "Noto Serif Bengali", "Hind Siliguri", serif`;
  function wrap(x, text, max, lines) {
    const out = []; let cur = '';
    for (const w of clean(text).split(' ')) {
      const t = cur ? cur + ' ' + w : w;
      if (!cur || x.measureText(t).width <= max) cur = t; else { out.push(cur); cur = w; }
    }
    if (cur) out.push(cur);
    return out.length <= lines ? out : null;
  }
  function fit(x, text, max, lines, sizes, font) {
    for (const s of sizes) {
      x.font = font(s);
      const l = wrap(x, text, max, lines);
      if (l && l.every(i => x.measureText(i).width <= max)) return { s, l };
    }
    const s = sizes[sizes.length - 1]; x.font = font(s);
    let t = clean(text);
    while (t.length > 2 && !(wrap(x, t + '…', max, lines) || []).length) t = t.slice(0, -2);
    return { s, l: wrap(x, t + '…', max, lines) || [t] };
  }
  const rr = (x, a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  function star(x, cx, cy, r) {   // আট কোনা নকশা
    x.beginPath();
    for (let q = 0; q < 2; q++) { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + q * Math.PI / 4; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); }
    x.stroke();
  }
  function draw() {
    const W = 1080, story = S.fmt === 'story', H = story ? 1920 : 1080;
    const c = S.canvas; c.width = W; c.height = H;
    const x = c.getContext('2d');
    let g = x.createLinearGradient(0, 0, W * .55, H); g.addColorStop(0, '#0f45cf'); g.addColorStop(.5, '#0a2a86'); g.addColorStop(1, '#061547');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 3;
    for (let j = 0; j * 180 < H + 180; j++) for (let i = 0; i < 7; i++) star(x, i * 180, j * 180, 90);
    // লোগো
    const top = story ? 190 : 64;
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.font = F(700, 42);
    const bw = 76 + 20 + x.measureText('Global Islamic Care').width, bx = (W - bw) / 2;
    if (S.logo) { x.save(); rr(x, bx, top, 76, 76, 20); x.clip(); x.drawImage(S.logo, bx, top, 76, 76); x.restore(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 3; rr(x, bx, top, 76, 76, 20); x.stroke(); }
    x.fillStyle = '#fff'; x.fillText('Global Islamic Care', bx + 96, top + 53);
    // ছবি
    const r = story ? 255 : 165, cy = top + 76 + (story ? 110 : 44) + r, cx = W / 2;
    x.beginPath(); x.arc(cx, cy, r + 14, 0, 7); x.fillStyle = '#f0c75e'; x.fill();
    x.beginPath(); x.arc(cx, cy, r + 5, 0, 7); x.fillStyle = '#fff'; x.fill();
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
    if (S.photo) { const s = Math.max(2 * r / S.photo.width, 2 * r / S.photo.height), w = S.photo.width * s, h = S.photo.height * s; x.drawImage(S.photo, cx - w / 2, cy - r - (h - 2 * r) * .22, w, h); }
    else { x.fillStyle = '#e9effc'; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); x.fillStyle = '#123fb4'; x.textAlign = 'center'; x.font = T(r); x.fillText(S.name.charAt(0), cx, cy + r * .34); }
    x.restore();
    // যাচাইকৃত
    x.textAlign = 'center'; x.font = F(700, story ? 38 : 32);
    const vt = 'যাচাইকৃত ' + S.role, vw = x.measureText(vt).width + (story ? 112 : 96), vh = story ? 72 : 60, vy = cy + r - vh / 2 + 6;
    x.fillStyle = '#047857'; rr(x, cx - vw / 2, vy, vw, vh, vh / 2); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
    const tx = cx - vw / 2 + (story ? 42 : 36), ty = vy + vh / 2;
    x.lineWidth = 6; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(tx - 11, ty + 1); x.lineTo(tx - 3, ty + 10); x.lineTo(tx + 13, ty - 10); x.stroke();
    x.fillStyle = '#fff'; x.fillText(vt, cx + (story ? 20 : 17), vy + vh / 2 + (story ? 13 : 11));
    // নাম, পদবি, বিষয়
    let y = vy + vh + (story ? 46 : 20);
    const n = fit(x, S.name, W - 130, 2, story ? [96, 84, 72, 62] : [72, 64, 56, 48], T);
    x.fillStyle = '#fff'; n.l.forEach(l => { y += n.s * 1.28; x.fillText(l, cx, y); });
    y += story ? 26 : 12;
    if (S.designation) {
      const d = fit(x, S.designation, W - 150, story ? 2 : 1, story ? [46, 40, 36] : [36, 32, 28], s => F(500, s));
      x.fillStyle = '#d5e0ff'; d.l.forEach(l => { y += d.s * 1.4; x.fillText(l, cx, y); });
    }
    const foot = H - (story ? 330 : 128);
    const subs = S.subjects.slice(0, story ? 4 : 3), ps = story ? 42 : 34, ph = story ? 82 : 64, gap = 16;
    x.font = F(700, ps);
    const rows = [[]]; let rw = 0;
    subs.forEach(t => { const w = Math.min(W - 120, x.measureText(t).width + 56); if (rw && rw + gap + w > W - 110) { rows.push([]); rw = 0; } rows[rows.length - 1].push([t, w]); rw += (rw ? gap : 0) + w; });
    const show = []; let py = y + (story ? 54 : 26);
    for (const row of rows) { if (!row.length || py + show.length * (ph + gap) + ph > foot - 16) break; show.push(row); }
    show.forEach(row => {
      let px = cx - (row.reduce((a, b) => a + b[1], 0) + gap * (row.length - 1)) / 2;
      row.forEach(([t, w]) => { x.fillStyle = 'rgba(255,255,255,.14)'; rr(x, px, py, w, ph, 18); x.fill(); x.strokeStyle = 'rgba(240,199,94,.75)'; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#fff'; x.fillText(t, px + w / 2, py + ph / 2 + ps * .34, w - 30); px += w + gap; });
      py += ph + gap;
    });
    // নিচের পট্টি: প্রথম ক্লাস ফ্রি ও লিংক
    const fh = story ? 168 : 100;
    x.fillStyle = '#f0c75e'; x.fillRect(0, foot, W, fh);
    x.fillStyle = '#0a1f5c';
    const link = SITE.replace('https://', '') + S.slug;
    if (story) { x.font = F(700, 54); x.fillText('প্রথম ক্লাস ফ্রি', cx, foot + 70); x.font = F(600, 40); x.fillText(link, cx, foot + 130, W - 80); }
    else { x.font = F(700, 38); x.textAlign = 'left'; x.fillText('প্রথম ক্লাস ফ্রি', 46, foot + 63); const lw = x.measureText('প্রথম ক্লাস ফ্রি').width; x.font = F(600, 30); x.textAlign = 'right'; x.fillText(link, W - 46, foot + 61, W - 130 - lw); }
  }

  const img = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const blob = () => new Promise(res => { try { S.canvas.toBlob(res, 'image/png'); } catch (e) { res(null); } });
  const say = (t, ok) => { const m = document.getElementById('ts-msg'); if (!m) return; m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'err'); };
  const caption = () => document.getElementById('ts-cap').value.trim();
  async function copyCap() {
    const el = document.getElementById('ts-cap');
    try { await navigator.clipboard.writeText(caption()); return true; } catch (e) {}
    try { el.focus(); el.select(); return document.execCommand('copy'); } catch (e) { return false; }
  }

  window.GICTeacherShare = {
    // box: যেখানে বসবে, t: {name, slug, designation, subjects, photo}
    async mount(box, t) {
      const slug = encodeURIComponent(t.slug);
      const s = S = { name: clean(t.name), slug: t.slug, designation: clean(t.designation), subjects: subjectsOf(t.subjects), role: t.gender === 'female' ? 'শিক্ষিকা' : 'শিক্ষক', url: SITE + slug + '?s=1', fmt: 'square', cap: 0 };
      box.innerHTML = `
        <div class="ts-grid">
          <div>
            <canvas id="ts-canvas" class="ts-canvas" width="1080" height="1080" role="img" aria-label="${esc(s.name)}-এর শেয়ার কার্ড"></canvas>
            <div class="ts-seg" role="group" aria-label="কার্ডের মাপ">
              <button type="button" data-f="square" aria-pressed="true">পোস্টের জন্য</button><button type="button" data-f="story" aria-pressed="false">স্টোরির জন্য</button>
            </div>
          </div>
          <div>
            <label for="ts-cap" style="margin-top:0">লেখা তৈরি আছে, চাইলে বদলে নিন</label>
            <div class="ts-seg" role="group" aria-label="লেখার ধরন">${captions().map((c, i) => `<button type="button" data-c="${i}" aria-pressed="${i === 0}">${esc(c[0])}</button>`).join('')}</div>
            <textarea id="ts-cap" rows="9">${esc(captions()[0][1])}</textarea>
            <button class="btn" type="button" id="ts-go">ছবি আর লেখাসহ শেয়ার করুন</button>
            <div class="pair"><button class="btn ghost" type="button" id="ts-save">ছবি নামান</button><button class="btn ghost" type="button" id="ts-copy">লেখা কপি</button></div>
            <button class="textlink" type="button" id="ts-link">শুধু লিংক শেয়ার করুন: Facebook, LinkedIn, X ও অন্যান্য</button>
            <div class="msg" id="ts-msg" role="status"></div>
          </div>
        </div>`;
      s.canvas = document.getElementById('ts-canvas');
      box.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        const press = k => box.querySelectorAll(`[data-${k}]`).forEach(i => i.setAttribute('aria-pressed', String(i === b)));
        if (b.dataset.f) { press('f'); s.fmt = b.dataset.f; draw(); return; }
        if (b.dataset.c) { press('c'); document.getElementById('ts-cap').value = captions()[+b.dataset.c][1]; return; }
        if (b.id === 'ts-copy') return say(await copyCap() ? 'লেখা কপি হয়েছে। এবার পোস্টে পেস্ট করুন।' : 'কপি হয়নি। লেখাটা চেপে ধরে কপি করুন।', true);
        if (b.id === 'ts-save') return this.save();
        if (b.id === 'ts-link') return this.link();
        if (b.id === 'ts-go') return this.go();
      };
      try { await Promise.all([document.fonts.load('700 40px "Hind Siliguri"', 'কGi'), document.fonts.load('500 40px "Hind Siliguri"', 'কGi'), document.fonts.load('600 40px "Hind Siliguri"', 'কGi'), document.fonts.load('700 40px "Noto Serif Bengali"', 'ক')]); } catch (e) {}
      const [photo, logo] = await Promise.all([img(t.photo), img('/logo.jpg')]);
      if (S !== s || !document.body.contains(s.canvas)) return;
      s.photo = photo; s.logo = logo; draw();
      s.ready = true;
    },
    async save() {
      const b = await blob(); if (!b) return say('ছবি তৈরি হয়নি। আবার চেষ্টা করুন।');
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `GIC-${S.slug}-${S.fmt}.png`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      say('ছবি নামানো হয়েছে। পোস্টে ছবিটা দিয়ে লেখা পেস্ট করুন।', true);
    },
    // ফোনে ছবি আর লেখা একসাথে যায়। কিছু অ্যাপ (যেমন Facebook) লেখা নেয় না, তাই লেখা কপিও করে রাখা হয়।
    async go() {
      const text = caption(), copied = copyCap();
      const b = await blob();
      const file = b && window.File ? new File([b], `GIC-${S.slug}.png`, { type: 'image/png' }) : null;
      await Promise.race([copied, new Promise(r => setTimeout(r, 500))]);
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        say('লেখা কপি করা আছে। কোনো অ্যাপে লেখা না গেলে পোস্টে পেস্ট করে দিন।', true);
        try { await navigator.share({ files: [file], text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      this.link();
    },
    link() {
      const url = S.url, title = S.name + ' | Global Islamic Care-এর যাচাইকৃত ' + S.role;
      const text = clean(caption().split(url).join(' ')) || title;
      if (window.GICShare) return window.GICShare.open({ url, title, text, caption: caption(), heading: 'প্রোফাইল শেয়ার করুন' });
      window.open('https://wa.me/?text=' + encodeURIComponent(caption()), '_blank', 'noopener');
    }
  };
})();
