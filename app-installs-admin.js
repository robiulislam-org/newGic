// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — কতজন সাইটটা ফোনে অ্যাপ হিসেবে ইনস্টল করেছেন আর খুলছেন
// "ভিজিটর ও প্ল্যাটফর্ম ট্রাফিক" ট্যাবে, ভিজিটর কার্ডের ঠিক নিচে বসে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const $ = (id) => document.getElementById(id);
  const pwd = () => { try { return authPwd; } catch (e) { return null; } };
  const client = () => { try { return db; } catch (e) { return null; } };
  const bn = (n) => String(n ?? 0).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

  function mount() {
    const tab = $('tab-analytics');
    if (!tab || $('ai-card')) return !!$('ai-card');
    const st = document.createElement('style');
    st.textContent = `
      #ai-card{background:var(--card,#0f1b2d);border:1px solid var(--card-border,#1e2d45);border-radius:18px;padding:18px;margin-bottom:20px}
      #ai-card h3{margin:0 0 4px;font-size:17px;color:var(--text,#e2e8f0)}
      #ai-card .ai-sub{font-size:12.5px;color:var(--text-muted,#94a3b8);margin-bottom:14px}
      .ai-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
      .ai-box{background:rgba(255,255,255,.03);border:1px solid var(--card-border,#1e2d45);border-radius:14px;padding:12px 14px}
      .ai-box b{display:block;font-size:30px;font-weight:900;color:#fff;line-height:1.1}
      .ai-box span{font-size:13px;color:var(--text-muted,#94a3b8)}
      .ai-box small{display:block;margin-top:4px;font-size:12px;color:#22c55e}
      .ai-plat{margin-top:12px;font-size:13px;color:var(--text,#e2e8f0)}
      .ai-note{margin-top:10px;font-size:12px;color:var(--text-muted,#94a3b8);line-height:1.6}
    `;
    document.head.appendChild(st);
    const c = document.createElement('div');
    c.id = 'ai-card';
    c.innerHTML = `
      <h3>📱 অ্যাপ হিসেবে ব্যবহার</h3>
      <div class="ai-sub">যাঁরা সাইটটা ফোনে অ্যাপ হিসেবে রেখেছেন</div>
      <div class="ai-grid">
        <div class="ai-box"><b id="ai-users">—</b><span>জন অ্যাপ হিসেবে খুলেছেন</span><small id="ai-users7"></small></div>
        <div class="ai-box"><b id="ai-active7">—</b><span>জন গত ৭ দিনে খুলেছেন</span><small id="ai-today"></small></div>
        <div class="ai-box"><b id="ai-inst">—</b><span>বার ইনস্টল (Android)</span><small id="ai-inst7"></small></div>
      </div>
      <div class="ai-plat" id="ai-plat"></div>
      <div class="ai-note">হিসাব শুরু হয়েছে এই ফিচার চালুর দিন থেকে, তাই আগের ইনস্টল এতে নেই। iPhone ইনস্টলের খবর জানায় না, তাই iPhone-এর মানুষ গোনা হয় প্রথমবার অ্যাপ খোলার সময়। কেউ অ্যাপ মুছে দিলে সেটা জানা যায় না, তাই "গত ৭ দিনে খুলেছেন" সংখ্যাটাই আসল ব্যবহারকারী বোঝায়।</div>`;
    const ta = $('ta-card');
    if (ta) ta.parentNode.insertBefore(c, ta.nextSibling);
    else { const hdr = tab.querySelector('.page-hdr'); if (hdr) hdr.parentNode.insertBefore(c, hdr.nextSibling); else tab.prepend(c); }
    return true;
  }

  async function load() {
    if (!mount()) return;
    try {
      const { data, error } = await client().rpc('admin_app_installs', { pass_code: pwd() });
      if (error) throw new Error(error.message);
      const d = data || {};
      $('ai-users').textContent = bn(d.app_users);
      $('ai-users7').textContent = d.new_users_7d ? '+' + bn(d.new_users_7d) + ' নতুন, গত ৭ দিনে' : '';
      $('ai-active7').textContent = bn(d.active_7d);
      $('ai-today').textContent = 'আজ ' + bn(d.active_today) + ' জন';
      $('ai-inst').textContent = bn(d.installs_total);
      $('ai-inst7').textContent = d.installs_7d ? '+' + bn(d.installs_7d) + ', গত ৭ দিনে' : '';
      $('ai-plat').textContent = 'Android ' + bn(d.android) + ' · iPhone ' + bn(d.ios) + ' · কম্পিউটার ' + bn(d.desktop);
    } catch (e) {
      $('ai-users').textContent = '—';
      $('ai-plat').textContent = 'তথ্য আনা যায়নি: ' + e.message;
    }
  }

  window.GIC_APP_INSTALLS = { load };
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (pwd() && client() && $('tab-analytics') && ($('ta-card') || tries > 6)) { clearInterval(t); load(); }
    else if (tries > 120) clearInterval(t);
  }, 1500);
})();
