// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — ব্যাকআপ: সব তথ্য এক ফাইলে নিজের কম্পিউটারে
// সেটিং > ব্যাকআপ। admin_backup ফাংশন দিয়ে একটু একটু করে পড়ে, কিছু বদলায় না।
// ══════════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const bn = (n) => String(n ?? 0).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const LAST = 'gic_last_backup';
  let busy = false;

  async function read(args) {
    const { data, error } = await db.rpc('admin_backup', Object.assign({ pass_code: authPwd }, args));
    if (error) throw new Error(error.message || 'তথ্য আনা যায়নি');
    return data;
  }

  function lastText() {
    let t = 0; try { t = Number(localStorage.getItem(LAST)) || 0; } catch (e) {}
    if (!t) return 'এই ব্রাউজার থেকে এখনো ব্যাকআপ নেওয়া হয়নি।';
    const days = Math.floor((Date.now() - t) / 86400000);
    return `শেষ ব্যাকআপ: ${new Date(t).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}` + (days > 7 ? `, ${bn(days)} দিন আগে। এখন আরেকটা নিন।` : '।');
  }

  function mount() {
    const tab = $('tab-teacherlogins');
    if (!tab) return;
    if (!$('bk-card')) {
      const c = document.createElement('div');
      c.id = 'bk-card'; c.className = 'card';
      c.innerHTML = `
        <h3 style="margin:0 0 8px;font-size:18px">সব তথ্যের ব্যাকআপ</h3>
        <p style="margin:0 0 6px;line-height:1.7;color:var(--text-muted)">শিক্ষক, আবেদন, শিক্ষার্থী, কোর্স, অর্ডার, রিভিউ আর ভিজিটরের হিসাব এক ফাইলে নামবে। সপ্তাহে একবার নিলেই যথেষ্ট।</p>
        <p id="bk-last" style="margin:0 0 14px;font-weight:700"></p>
        <label style="display:flex;gap:10px;align-items:flex-start;margin-bottom:16px;cursor:pointer;line-height:1.6">
          <input type="checkbox" id="bk-ids" style="width:20px;height:20px;margin-top:3px;flex:none">
          <span>শিক্ষকদের NID আর পাসপোর্টের ছবিও নিন। এগুলো খুব গোপন, তাই শুধু নিজের কম্পিউটারে দরকার হলে টিক দিন।</span></label>
        <button id="bk-go" type="button" class="btn btn-primary" style="min-height:48px;padding:12px 24px;font-size:16px;font-weight:700">ব্যাকআপ নামান</button>
        <p id="bk-msg" role="status" aria-live="polite" style="margin:14px 0 0;line-height:1.7"></p>
        <p style="margin:14px 0 0;font-size:13px;line-height:1.7;color:var(--text-muted)">ফাইলে মানুষের ফোন নম্বর আর ইমেইল থাকে, কাউকে পাঠাবেন না। পাসওয়ার্ড আর শিক্ষকের পিন ফাইলে থাকে না।</p>`;
      tab.appendChild(c);
      $('bk-go').onclick = run;
    }
    if (!busy) $('bk-last').textContent = lastText();
  }

  async function run() {
    if (busy) return;
    busy = true;
    const btn = $('bk-go'), msg = $('bk-msg'), ids = $('bk-ids').checked;
    btn.disabled = true; btn.textContent = 'নামছে...';
    const say = (t, col) => { msg.textContent = t; msg.style.color = col || ''; };
    try {
      say('তালিকা আনা হচ্ছে...');
      const tables = await read({});
      const total = tables.reduce((s, t) => s + t.rows, 0) || 1;
      const now = new Date();
      const parts = [`{"gic_backup":1,"created":${JSON.stringify(now.toISOString())},"with_ids":${ids},"tables":{`];
      let done = 0;
      for (let k = 0; k < tables.length; k++) {
        const t = tables[k];
        let got = 0, size = t.batch;
        parts.push((k ? ',' : '') + JSON.stringify(t.name) + ':[');
        while (got < t.rows) {
          let rows;
          try { rows = await read({ p_table: t.name, p_from: got, p_limit: size, p_ids: ids }); }
          catch (e) { if (size > 1) { size = Math.max(1, Math.floor(size / 3)); continue; } throw e; }
          if (!rows.length) break;
          parts.push((got ? ',' : '') + rows.map((r) => JSON.stringify(r)).join(','));
          got += rows.length; done += rows.length;
          say(`নামছে... ${bn(Math.min(99, Math.round(done * 100 / total)))}%। পাতাটা খোলা রাখুন।`);
        }
        // মাঝপথে কিছু মোছা না হলে সংখ্যা মিলবেই; না মিললে অসম্পূর্ণ ফাইল দেওয়া হয় না
        if (got < t.rows) throw new Error(t.name + ': সব সারি আসেনি');
        parts.push(']');
      }
      parts.push('}}');
      let blob = new Blob(parts, { type: 'application/json' }), ext = '.json';
      if (typeof CompressionStream === 'function') {
        say('ফাইল ছোট করা হচ্ছে...');
        blob = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
        ext = '.json.gz';
      }
      const d = new Date(now.getTime() + 6 * 3600000).toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'GIC-backup-' + d + ext;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      try { localStorage.setItem(LAST, String(Date.now())); } catch (e) {}
      say(`হয়ে গেছে। ${bn(tables.length)}টা তালিকার ${bn(done)}টা তথ্য, ${bn((blob.size / 1048576).toFixed(1))} এমবি। ফাইলটা ডাউনলোড ফোল্ডারে আছে, নিরাপদ জায়গায় রেখে দিন।`, '#22c55e');
    } catch (e) {
      say('ব্যাকআপ শেষ হয়নি, তাই কোনো ফাইল নামানো হয়নি। ইন্টারনেট দেখে আবার চাপুন। (' + (e && e.message || e) + ')', '#ef4444');
    }
    busy = false; btn.disabled = false; btn.textContent = 'ব্যাকআপ নামান';
    const l = $('bk-last'); if (l) l.textContent = lastText();
  }

  window.GBK = { mount };
  if (document.readyState !== 'loading') mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
