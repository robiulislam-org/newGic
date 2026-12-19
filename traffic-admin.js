// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — ভিজিটর অ্যানালিটিক্স (YouTube/Google Analytics-এর মতো সহজ)
// "ভিজিটর ও প্ল্যাটফর্ম ট্রাফিক" ট্যাবের একেবারে উপরে বসে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const SRC = {
    direct: ['সরাসরি', '#94a3b8'], facebook: ['Facebook', '#3b82f6'], google: ['Google', '#22c55e'], youtube: ['YouTube', '#ef4444'],
    whatsapp: ['WhatsApp', '#10b981'], 'chatgpt.com': ['ChatGPT', '#a78bfa'], instagram: ['Instagram', '#ec4899'], linkedin: ['LinkedIn', '#0ea5e9'],
    tiktok: ['TikTok', '#f472b6'], other: ['অন্যান্য সাইট', '#f59e0b']
  };
  const srcName = (s) => (SRC[s] || [s, '#64748b'])[0];
  const srcColor = (s) => (SRC[s] || [s, '#64748b'])[1];
  const PAGE = { home: 'হোম', teachers: 'শিক্ষক খুঁজুন', 'free-courses': 'কোর্স', courses: 'কোর্স', 'course-viewer': 'কোর্স পড়া', about: 'আমাদের সম্পর্কে', contact: 'যোগাযোগ', reviews: 'রিভিউ', 'privacy-policy': 'নীতিমালা', 'payment-policy': 'পেমেন্ট নীতি' };
  const DEV = { Mobile: 'ফোন', Desktop: 'কম্পিউটার', Tablet: 'ট্যাবলেট' };
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dhakaToday = () => { const n = new Date(Date.now() + (new Date().getTimezoneOffset() + 360) * 60000); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const dayLabel = (s) => { const d = new Date(s + 'T00:00:00'); return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' }); };

  let range = 7, chart = null, data = null;

  function mount() {
    const tab = $('tab-analytics');
    if (!tab || $('ta-card')) return;
    const hdr = tab.querySelector('.page-hdr');
    const st = document.createElement('style');
    st.textContent = `
      #ta-card{background:var(--card,#0f1b2d);border:1px solid var(--card-border,#1e2d45);border-radius:18px;padding:18px;margin-bottom:20px}
      .ta-live{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--text-muted);margin-bottom:14px}
      .ta-live i{width:9px;height:9px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.18);display:inline-block}
      .ta-live b{color:#22c55e}
      .ta-today{display:grid;grid-template-columns:minmax(160px,220px) 1fr;gap:18px;align-items:center;border-bottom:1px solid var(--card-border,#1e2d45);padding-bottom:16px;margin-bottom:14px}
      @media(max-width:640px){.ta-today{grid-template-columns:1fr}}
      .ta-big{font-size:44px;font-weight:900;line-height:1;color:#fff}
      .ta-src{display:flex;align-items:center;gap:8px;font-size:13px;margin:5px 0}
      .ta-src span{min-width:96px;color:var(--text,#e2e8f0)}
      .ta-src em{flex:1;height:8px;border-radius:99px;background:rgba(255,255,255,.06);overflow:hidden;font-style:normal}
      .ta-src em b{display:block;height:100%;border-radius:99px}
      .ta-src small{min-width:34px;text-align:right;color:var(--text-muted)}
      .ta-range{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
      .ta-range button{background:rgba(255,255,255,.05);border:1px solid var(--card-border,#1e2d45);color:var(--text,#e2e8f0);border-radius:99px;padding:6px 14px;font:inherit;font-size:13px;cursor:pointer}
      .ta-range button.on{background:var(--gold,#c8972a);color:#0a1628;border-color:transparent;font-weight:800}
      .ta-range input{background:#0b1424;border:1px solid var(--card-border,#1e2d45);color:var(--text);border-radius:9px;padding:5px 8px;font:inherit;font-size:13px}
      .ta-sum{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:6px}
      .ta-sum b{font-size:26px;color:#fff}
      .ta-up{color:#22c55e;font-weight:700;font-size:13.5px}.ta-down{color:#ef4444;font-weight:700;font-size:13.5px}
      .ta-grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-top:16px}
      .ta-box{background:rgba(255,255,255,.03);border:1px solid var(--card-border,#1e2d45);border-radius:14px;padding:12px 14px}
      .ta-box h4{margin:0 0 8px;font-size:14px;color:var(--text,#e2e8f0)}
    `;
    document.head.appendChild(st);
    const c = document.createElement('div');
    c.id = 'ta-card';
    c.innerHTML = `
      <div class="ta-live"><i></i>এখন সাইটে আছেন <b id="ta-live">০</b> জন</div>
      <div class="ta-today">
        <div><div style="font-size:13px;color:var(--text-muted)" id="ta-today-date">আজ</div><div class="ta-big" id="ta-today-n">—</div><div style="font-size:13px;color:var(--text-muted);margin-top:4px">জন ভিজিটর আজ</div></div>
        <div><div style="font-size:13px;color:var(--text-muted);margin-bottom:4px">আজ কোথা থেকে এসেছেন</div><div id="ta-today-src"></div></div>
      </div>
      <div class="ta-range" id="ta-range">
        <button data-r="1">আজ</button><button data-r="7" class="on">গত ৭ দিন</button><button data-r="28">২৮ দিন</button><button data-r="90">৯০ দিন</button>
        <span style="font-size:12.5px;color:var(--text-muted);margin-left:6px">অথবা</span>
        <input type="date" id="ta-from" aria-label="শুরুর তারিখ"><span style="color:var(--text-muted)">–</span><input type="date" id="ta-to" aria-label="শেষ তারিখ">
      </div>
      <div class="ta-sum"><b id="ta-total">—</b><span style="color:var(--text-muted);font-size:13.5px">জন ভিজিটর এই সময়ে</span><span id="ta-cmp"></span></div>
      <div style="position:relative;height:240px"><canvas id="ta-chart" aria-label="প্রতিদিনের ভিজিটর"></canvas></div>
      <div class="ta-grid3">
        <div class="ta-box"><h4>কোথা থেকে এসেছেন</h4><div id="ta-src"></div></div>
        <div class="ta-box"><h4>বেশি দেখা পেজ</h4><div id="ta-pages"></div></div>
        <div class="ta-box"><h4>এলাকা ও ডিভাইস</h4><div id="ta-places"></div><div id="ta-dev" style="margin-top:10px"></div></div>
      </div>`;
    if (hdr) hdr.parentNode.insertBefore(c, hdr.nextSibling); else tab.prepend(c);
    $('ta-range').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-r]'); if (!b) return;
      range = +b.dataset.r; document.querySelectorAll('#ta-range button').forEach((x) => x.classList.toggle('on', x === b));
      load();
    });
    const onDate = () => { if ($('ta-from').value && $('ta-to').value) { document.querySelectorAll('#ta-range button').forEach((x) => x.classList.remove('on')); load($('ta-from').value, $('ta-to').value); } };
    $('ta-from').addEventListener('change', onDate); $('ta-to').addEventListener('change', onDate);
    // লাইভ সংখ্যা সাইডবারের সাথে মিলিয়ে
    const sync = () => { const s = $('sb-live'); if (s && $('ta-live')) $('ta-live').textContent = bn(s.textContent.trim() || '0'); };
    sync(); const sb = $('sb-live'); if (sb) new MutationObserver(sync).observe(sb, { childList: true, characterData: true, subtree: true });
  }

  const bars = (rows, total, nameFn, colorFn) => rows.length ? rows.map((r) => {
    const pct = total ? Math.round(r.n / total * 100) : 0;
    return `<div class="ta-src"><span>${esc(nameFn(r))}</span><em><b style="width:${Math.max(3, pct)}%;background:${colorFn(r)}"></b></em><small>${bn(r.n)}</small></div>`;
  }).join('') : '<div style="color:var(--text-muted);font-size:13px">এখনো কিছু নেই</div>';

  async function call(fn, args) {
    const { data, error } = await client().rpc(fn, Object.assign({ pass_code: pwd() }, args || {}));
    if (error) throw new Error(error.message);
    return data;
  }

  async function loadToday() {
    const t = iso(dhakaToday());
    try {
      const d = await call('admin_traffic', { p_from: t, p_to: t });
      $('ta-today-date').textContent = 'আজ, ' + new Date(t + 'T00:00:00').toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long' });
      $('ta-today-n').textContent = bn(d.total || 0);
      const tot = (d.sources || []).reduce((a, x) => a + x.n, 0);
      $('ta-today-src').innerHTML = bars((d.sources || []).slice(0, 6), tot, (r) => srcName(r.s), (r) => srcColor(r.s));
    } catch (e) { $('ta-today-src').textContent = e.message; }
  }

  async function load(from, to) {
    const today = dhakaToday();
    if (!from) { const f = new Date(today); f.setDate(f.getDate() - (range - 1)); from = iso(f); to = iso(today); }
    try {
      data = await call('admin_traffic', { p_from: from, p_to: to });
      // সব দিন (শূন্য দিনসহ)
      const days = []; for (let d = new Date(from + 'T00:00:00'); iso(d) <= to; d.setDate(d.getDate() + 1)) days.push(iso(d));
      const byDay = {}; (data.days || []).forEach((x) => { byDay[String(x.d).slice(0, 10)] = x; });
      const srcByDay = {}; (data.day_sources || []).forEach((x) => { const k = String(x.d).slice(0, 10); (srcByDay[k] = srcByDay[k] || []).push(x); });
      $('ta-total').textContent = bn(data.total || 0);
      const prev = data.prev_total || 0, cur = data.total || 0;
      $('ta-cmp').innerHTML = prev ? (cur >= prev ? `<span class="ta-up">আগের একই সময়ের চেয়ে ${bn(Math.round((cur - prev) / prev * 100))}% বেশি</span>` : `<span class="ta-down">আগের একই সময়ের চেয়ে ${bn(Math.round((prev - cur) / prev * 100))}% কম</span>`) : '';
      const ctx = $('ta-chart');
      if (window.Chart && ctx) {
        if (chart) chart.destroy();
        chart = new Chart(ctx, {
          type: days.length > 1 ? 'line' : 'bar',
          data: { labels: days.map(dayLabel), datasets: [{ label: 'ভিজিটর', data: days.map((d) => (byDay[d] ? byDay[d].visitors : 0)), borderColor: '#e5b95c', backgroundColor: 'rgba(229,185,92,.15)', fill: true, tension: .3, pointRadius: days.length > 40 ? 0 : 3, pointHoverRadius: 6, borderWidth: 2.5 }] },
          options: {
            responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
            plugins: { legend: { display: false }, tooltip: { callbacks: {
              label: (c) => ' ' + bn(c.parsed.y) + ' জন ভিজিটর',
              afterBody: (items) => { const k = days[items[0].dataIndex]; return (srcByDay[k] || []).sort((a, b) => b.n - a.n).slice(0, 5).map((x) => srcName(x.s) + ': ' + bn(x.n)); }
            } } },
            scales: { x: { grid: { display: false }, ticks: { color: '#94a3b8', maxTicksLimit: 10 } }, y: { beginAtZero: true, grid: { color: 'rgba(148,163,184,.12)' }, ticks: { color: '#94a3b8', precision: 0 } } }
          }
        });
      }
      const st = (data.sources || []).reduce((a, x) => a + x.n, 0);
      $('ta-src').innerHTML = bars((data.sources || []).slice(0, 7), st, (r) => srcName(r.s), (r) => srcColor(r.s));
      const pt = (data.pages || []).reduce((a, x) => a + x.n, 0);
      $('ta-pages').innerHTML = bars(data.pages || [], pt, (r) => PAGE[r.p] || r.p, () => '#60a5fa');
      const plt = (data.places || []).reduce((a, x) => a + x.n, 0);
      $('ta-places').innerHTML = bars((data.places || []).slice(0, 5), plt, (r) => r.pl, () => '#a78bfa');
      const dt = (data.devices || []).reduce((a, x) => a + x.n, 0);
      $('ta-dev').innerHTML = bars(data.devices || [], dt, (r) => DEV[r.t] || r.t, () => '#34d399');
    } catch (e) { $('ta-total').textContent = '—'; $('ta-cmp').textContent = e.message; }
  }

  window.TA = { load: () => { mount(); loadToday(); load(); } };
  let tries = 0;
  const t = setInterval(() => { tries++; if (pwd() && client() && $('tab-analytics')) { clearInterval(t); window.TA.load(); } else if (tries > 120) clearInterval(t); }, 1500);
})();
