// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন — সনদ, NID, পাসপোর্ট ও ছবি ড্যাশবোর্ডের ভেতরেই বড় করে দেখা
// আবেদনের ছবিগুলো data: লিংক হিসেবে আসে; ব্রাউজার এগুলো নতুন ট্যাবে খুলতে দেয় না
// (ফাঁকা পাতা দেখায়)। তাই ছবির লিংকে চাপলে এখানেই একটা বড় ভিউয়ার খোলে।
// ছবি কোথাও পাঠানো বা সেভ হয় না, শুধু এই পাতায় দেখানো হয়।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  const isImg = (u) => /^data:image\//i.test(u || '') || /^https?:\/\/[^?#]+\.(jpe?g|png|webp|gif)(\?|#|$)/i.test(u || '');
  let list = [], idx = 0, zoom = false, rot = 0, box = null;

  function css() {
    if (document.getElementById('dv-css')) return;
    const st = document.createElement('style');
    st.id = 'dv-css';
    st.textContent = `
      #dv-box{position:fixed;inset:0;z-index:2147483000;background:rgba(2,6,14,.93);display:none;flex-direction:column}
      #dv-box.on{display:flex}
      #dv-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;color:#fff;font:600 15px/1.3 inherit}
      #dv-bar .g{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      #dv-box button{min-width:46px;min-height:46px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff;font:700 16px/1 inherit;cursor:pointer;padding:0 14px}
      #dv-box button:hover{background:rgba(255,255,255,.18)}
      #dv-stage{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;padding:6px 10px 14px}
      #dv-stage.zoom{display:block;text-align:center}
      #dv-img{max-width:96vw;max-height:calc(100vh - 90px);object-fit:contain;border-radius:8px;background:#fff;box-shadow:0 10px 40px rgba(0,0,0,.5);transition:transform .15s}
      #dv-stage.zoom #dv-img{max-width:none;max-height:none;width:auto;cursor:zoom-out}
      #dv-stage:not(.zoom) #dv-img{cursor:zoom-in}
      #dv-prev,#dv-next{position:fixed;top:50%;transform:translateY(-50%);font-size:24px!important}
      #dv-prev{left:10px}#dv-next{right:10px}
      #dv-cap{color:#cbd5e1;font-size:13px;font-weight:600}
    `;
    document.head.appendChild(st);
  }

  function build() {
    if (box) return;
    css();
    box = document.createElement('div');
    box.id = 'dv-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'ছবি বড় করে দেখা');
    box.innerHTML = `
      <div id="dv-bar">
        <div class="g"><span id="dv-count"></span><span id="dv-cap"></span></div>
        <div class="g">
          <button type="button" id="dv-zoom" title="বড় / ছোট">🔍 বড় করুন</button>
          <button type="button" id="dv-rot" title="ঘোরান">⟳ ঘোরান</button>
          <button type="button" id="dv-close" title="বন্ধ করুন" aria-label="বন্ধ করুন">✕</button>
        </div>
      </div>
      <div id="dv-stage"><img id="dv-img" alt=""></div>
      <button type="button" id="dv-prev" aria-label="আগেরটা">‹</button>
      <button type="button" id="dv-next" aria-label="পরেরটা">›</button>`;
    document.body.appendChild(box);
    box.querySelector('#dv-close').onclick = close;
    box.querySelector('#dv-prev').onclick = () => go(-1);
    box.querySelector('#dv-next').onclick = () => go(1);
    box.querySelector('#dv-zoom').onclick = toggleZoom;
    box.querySelector('#dv-img').onclick = toggleZoom;
    box.querySelector('#dv-rot').onclick = () => { rot = (rot + 90) % 360; apply(); };
    box.querySelector('#dv-stage').addEventListener('click', (e) => { if (e.target.id === 'dv-stage') close(); });
    document.addEventListener('keydown', (e) => {
      if (!box.classList.contains('on')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    }, true);
  }

  function toggleZoom() { zoom = !zoom; apply(); }

  function apply() {
    const it = list[idx]; if (!it) return;
    const img = box.querySelector('#dv-img');
    if (img.getAttribute('src') !== it.src) img.src = it.src;
    img.style.transform = rot ? `rotate(${rot}deg)` : '';
    box.querySelector('#dv-stage').classList.toggle('zoom', zoom);
    box.querySelector('#dv-zoom').textContent = zoom ? '🔍 ছোট করুন' : '🔍 বড় করুন';
    box.querySelector('#dv-count').textContent = list.length > 1 ? `${bn(idx + 1)} / ${bn(list.length)}` : '';
    box.querySelector('#dv-cap').textContent = it.cap || '';
    const many = list.length > 1;
    box.querySelector('#dv-prev').style.display = many ? '' : 'none';
    box.querySelector('#dv-next').style.display = many ? '' : 'none';
  }

  function go(d) { if (list.length < 2) return; idx = (idx + d + list.length) % list.length; zoom = false; rot = 0; apply(); }

  function open(items, start) {
    build();
    list = items; idx = Math.max(0, start); zoom = false; rot = 0;
    box.classList.add('on');
    document.documentElement.style.overflow = 'hidden';
    apply();
    box.querySelector('#dv-close').focus();
  }

  function close() {
    if (!box) return;
    box.classList.remove('on');
    box.querySelector('#dv-img').removeAttribute('src');
    document.documentElement.style.overflow = '';
  }

  // একই কার্ড বা মডালের সব ছবি একসাথে, যাতে আগে-পরে যাওয়া যায়
  function groupOf(a) {
    const scope = a.closest('.modal, [role="dialog"], .card, .tab-page') || document.body;
    const links = [...scope.querySelectorAll('a[href]')].filter((x) => isImg(x.getAttribute('href')));
    return links.length ? links : [a];
  }

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || (box && box.contains(a))) return;
    const href = a.getAttribute('href');
    if (!isImg(href)) return;
    e.preventDefault();
    const links = groupOf(a);
    const items = links.map((x) => { const im = x.querySelector('img'); return { src: x.getAttribute('href'), cap: (im && im.getAttribute('alt')) || '' }; });
    open(items, links.indexOf(a));
  }, true);

  window.GICDocViewer = { open, close };
})();
