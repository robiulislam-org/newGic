/* Global Islamic Care — সার্টিফিকেট শেয়ার কার্ড (চারকোনা / স্টোরি), যাচাই নম্বরসহ।
   ছবি শুধু শিক্ষার্থীর ফোনেই থাকে, কোথাও পাঠানো হয় না। */
(function () {
  'use strict';
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  let photo = null, fmt = 'square';

  window.gicAddCardButton = function () {
    const box = document.getElementById('gic-certificate-view-container');
    if (!box || box.querySelector('#gcc-open')) return;
    const b = document.createElement('button');
    b.id = 'gcc-open'; b.type = 'button';
    b.textContent = 'শেয়ার কার্ড বানান (Facebook/WhatsApp)';
    b.style.cssText = 'margin-top:14px;background:#0f2744;color:#fff;border:1.5px solid #c8972a;border-radius:12px;padding:12px 18px;font:inherit;font-weight:800;font-size:14.5px;cursor:pointer;width:100%;max-width:420px';
    b.onclick = open;
    box.appendChild(b);
  };

  function draw() {
    const W = 1080, H = fmt === 'story' ? 1920 : 1080;
    const c = document.getElementById('gcc-canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0a1628'); g.addColorStop(1, '#1e3d6e');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#c8972a'; x.lineWidth = 10; x.strokeRect(36, 36, W - 72, H - 72);
    x.lineWidth = 2; x.strokeRect(58, 58, W - 116, H - 116);
    const cy = fmt === 'story' ? 330 : 120;
    x.textAlign = 'center'; x.fillStyle = '#e5b95c';
    x.font = '700 40px "Hind Siliguri", sans-serif'; x.fillText('Global Islamic Care', W / 2, cy + 40);
    x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '500 34px "Hind Siliguri", sans-serif';
    x.fillText('কোর্স সম্পন্নের সনদ', W / 2, cy + 100);
    let y = cy + 160;
    if (photo) {
      const r = fmt === 'story' ? 170 : 130;
      x.save(); x.beginPath(); x.arc(W / 2, y + r, r, 0, Math.PI * 2); x.closePath(); x.clip();
      const s = Math.max((2 * r) / photo.width, (2 * r) / photo.height);
      x.drawImage(photo, W / 2 - photo.width * s / 2, y + r - photo.height * s / 2, photo.width * s, photo.height * s);
      x.restore(); x.strokeStyle = '#c8972a'; x.lineWidth = 8; x.beginPath(); x.arc(W / 2, y + r, r, 0, Math.PI * 2); x.stroke();
      y += 2 * r + 70;
    } else { y += fmt === 'story' ? 260 : 150; }
    x.fillStyle = '#fff'; x.font = '800 72px "Hind Siliguri", sans-serif';
    x.fillText(String(window.__gicCertName || '').slice(0, 30), W / 2, y + 40);
    x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '500 36px "Hind Siliguri", sans-serif';
    x.fillText('সফলভাবে সম্পন্ন করেছেন', W / 2, y + 110);
    // কোর্সের নাম (দুই লাইনে ভাঙে)
    x.fillStyle = '#e5b95c'; x.font = '700 48px "Hind Siliguri", sans-serif';
    const words = String(window.__gicCertCourse || '').split(' '); let line = '', lines = [];
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > W - 200 && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, i) => x.fillText(l, W / 2, y + 190 + i * 64));
    const id = window.__gicCertId || (document.getElementById('cert-id') || {}).innerText || '';
    const by = H - 150;
    x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '500 28px "Hind Siliguri", sans-serif';
    x.fillText('তত্ত্বাবধানে: রবিউল ইসলাম', W / 2, by - 100);
    x.fillStyle = 'rgba(255,255,255,.7)'; x.font = '500 30px "Hind Siliguri", sans-serif';
    x.fillText(new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, by - 50);
    x.fillStyle = '#e5b95c'; x.font = '600 28px sans-serif';
    x.fillText('যাচাই: globalislamiccare.com/verify  ·  ' + id, W / 2, by);
  }

  function caption() {
    const id = window.__gicCertId || (document.getElementById('cert-id') || {}).innerText || '';
    return `আলহামদুলিল্লাহ! Global Islamic Care-এর "${window.__gicCertCourse || ''}" কোর্সটি শেষ করেছি।\nআপনিও ফ্রিতে শুরু করতে পারেন: https://globalislamiccare.com/free-courses\nসনদ যাচাই: https://globalislamiccare.com/verify?id=${encodeURIComponent(id)}`;
  }

  function open() {
    let m = document.getElementById('gcc-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'gcc-modal';
      m.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(5,12,24,.85);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px';
      m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'শেয়ার কার্ড');
      m.innerHTML = `<div style="background:#fff;border-radius:20px;max-width:460px;width:100%;padding:18px;font-family:inherit">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:18px;color:#0f2744">আপনার শেয়ার কার্ড</b><button type="button" id="gcc-x" aria-label="বন্ধ করুন" style="width:36px;height:36px;border-radius:50%;border:0;background:#f3efe6;font-size:20px;cursor:pointer">×</button></div>
        <div style="display:flex;gap:8px;margin-bottom:10px"><button type="button" data-f="square" class="gcc-f" style="flex:1;padding:9px;border-radius:10px;border:1.5px solid #0f2744;background:#0f2744;color:#fff;font:inherit;font-weight:700;cursor:pointer">চারকোনা (পোস্ট)</button><button type="button" data-f="story" class="gcc-f" style="flex:1;padding:9px;border-radius:10px;border:1.5px solid #0f2744;background:#fff;color:#0f2744;font:inherit;font-weight:700;cursor:pointer">লম্বা (স্টোরি)</button></div>
        <label style="display:block;margin-bottom:10px;font-size:14px;color:#334155">নিজের ছবি দিতে চাইলে (ঐচ্ছিক, ছবি আপনার ফোনেই থাকে): <input type="file" id="gcc-photo" accept="image/*" style="display:block;margin-top:6px;font-size:13px"></label>
        <canvas id="gcc-canvas" style="width:100%;border-radius:12px;display:block;background:#0a1628"></canvas>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
          <button type="button" id="gcc-share" style="flex:1;min-width:140px;padding:12px;border-radius:12px;border:0;background:linear-gradient(135deg,#c8972a,#e5b95c);color:#0a1628;font:inherit;font-weight:800;cursor:pointer">শেয়ার করুন</button>
          <button type="button" id="gcc-dl" style="flex:1;min-width:140px;padding:12px;border-radius:12px;border:1.5px solid #0f2744;background:#fff;color:#0f2744;font:inherit;font-weight:800;cursor:pointer">ছবি নামিয়ে নিন</button>
        </div>
        <p style="font-size:12.5px;color:#64748b;margin:10px 0 0;line-height:1.6">শেয়ারের সাথে লেখা যাবে: ${caption().split('\n')[0]}</p>
      </div>`;
      document.body.appendChild(m);
      m.addEventListener('click', e => { if (e.target === m || e.target.id === 'gcc-x') m.style.display = 'none'; });
      m.querySelectorAll('.gcc-f').forEach(b => b.onclick = () => { fmt = b.dataset.f; m.querySelectorAll('.gcc-f').forEach(z => { const on = z === b; z.style.background = on ? '#0f2744' : '#fff'; z.style.color = on ? '#fff' : '#0f2744'; }); draw(); });
      m.querySelector('#gcc-photo').onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { photo = im; draw(); }; im.src = r.result; }; r.readAsDataURL(f); };
      m.querySelector('#gcc-dl').onclick = () => { const a = document.createElement('a'); a.download = 'GIC-certificate.png'; a.href = document.getElementById('gcc-canvas').toDataURL('image/png'); a.click(); };
      m.querySelector('#gcc-share').onclick = async () => {
        const c = document.getElementById('gcc-canvas');
        try {
          const blob = await new Promise(r => c.toBlob(r, 'image/png'));
          const file = new File([blob], 'GIC-certificate.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: caption() }); return; }
        } catch (e) { if (e && e.name === 'AbortError') return; }
        window.open('https://wa.me/?text=' + encodeURIComponent(caption()), '_blank', 'noopener');
      };
    }
    m.style.display = 'flex';
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw); else draw();
  }
  window.gicOpenCertCard = open;
})();
