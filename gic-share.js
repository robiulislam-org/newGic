// Global Islamic Care — এক জায়গার শেয়ার বক্স
// ব্যবহার: GICShare.open({ url, title, text, heading })
// Facebook, WhatsApp, Messenger, LinkedIn, X, Telegram, লিংক কপি, আর ফোনের নিজের শেয়ার তালিকা।
// ব্যবহার: GICShare.open({ url, title, text, heading, image }) — image দিলে উপরে প্রিভিউ কার্ড দেখায়
// caption দিলে: Facebook, LinkedIn আর Messenger নিজে থেকে লেখা নেয় না, তাই আগে লেখাটা কপি করে রাখা হয়
// কোনো ব্যক্তিগত তথ্য (ইমেইল, ফোন) লিংকে যায় না; শুধু যা দেওয়া হয় তাই শেয়ার হয়।
(function () {
  if (window.GICShare) return;
  var BLUE = '#1a5f9e', NAVY = '#0a2a5e';
  var isPhone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ICON = {
    li: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M5.3 8.6h3v10.6h-3zM6.8 3.8a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM10.4 8.6h2.9V10h.1c.4-.8 1.4-1.7 3-1.7 3.1 0 3.7 2.1 3.7 4.8v6.1h-3v-5.4c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.5h-2.9z"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.4L1.9 3h6.4l4.4 5.9zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>',
    tg: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M21.4 4.1 2.9 11.3c-1.3.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.8c.3-1.3-.5-1.9-1.5-1.5zM9.6 14.1l8.6-5.4c.4-.3.8-.1.5.2l-7.1 6.4-.3 3.2z"/></svg>',
    fb: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M12 2.2a9.7 9.7 0 0 0-8.3 14.8L2.4 21.8l4.9-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2l-.4-.3z"/></svg>',
    ms: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M12 2.3C6.5 2.3 2.3 6.3 2.3 11.6c0 2.8 1.2 5.2 3.1 6.9v3.2l3-1.6c1.1.3 2.3.5 3.6.5 5.5 0 9.7-4 9.7-9.2S17.5 2.3 12 2.3zm1 12.4-2.5-2.6-4.8 2.6 5.3-5.6 2.5 2.6 4.7-2.6-5.2 5.6z"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>'
  };

  function css() {
    if (document.getElementById('gics-css')) return;
    var s = document.createElement('style');
    s.id = 'gics-css';
    s.textContent =
      '.gics-back{position:fixed;inset:0;background:rgba(2,12,30,.58);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;transition:opacity .18s}' +
      '.gics-back.open{opacity:1}' +
      '.gics-box{background:#fff;width:100%;max-width:460px;max-height:92vh;overflow-y:auto;border-radius:22px;padding:18px 18px 18px;box-shadow:0 20px 60px rgba(10,42,94,.3);font-family:inherit;color:#0f172a;transform:translateY(14px);transition:transform .2s ease}' +
      '.gics-back.open .gics-box{transform:none}' +
      '.gics-grab{width:44px;height:5px;border-radius:5px;background:#d6dde6;margin:-6px auto 12px;display:none}' +
      '.gics-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}' +
      '.gics-head h3{margin:0;font-size:19px;font-weight:800;color:' + NAVY + '}' +
      '.gics-x{border:0;background:#f1f5f9;color:#475569;width:40px;height:40px;border-radius:50%;font-size:22px;line-height:1;cursor:pointer;flex-shrink:0}' +
      '.gics-card{display:flex;gap:12px;align-items:center;border:1px solid #e2e8f0;border-radius:16px;padding:10px;margin-bottom:16px;background:#f8fafc}' +
      '.gics-card img{width:112px;aspect-ratio:1200/630;object-fit:cover;border-radius:10px;flex-shrink:0;background:#e2e8f0}' +
      '.gics-card b{display:block;font-size:15px;line-height:1.45;color:#0f172a;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
      '.gics-card small{display:block;font-size:12.5px;color:#64748b;margin-top:3px;direction:ltr;text-align:left}' +
      '.gics-sub{margin:0 0 16px;font-size:14.5px;color:#475569;line-height:1.6}' +
      '.gics-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 4px;margin-bottom:16px}' +
      '.gics-btn{display:flex;flex-direction:column;align-items:center;gap:7px;border:0;background:none;cursor:pointer;padding:8px 2px;border-radius:14px;font:inherit;font-size:12.5px;font-weight:600;color:#334155;text-decoration:none;min-height:0!important}' +
      '.gics-btn:hover{background:#f1f5f9}.gics-btn:focus-visible{outline:3px solid #e5b95c;outline-offset:1px}' +
      '.gics-ic{width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 3px 10px rgba(15,23,42,.14);transition:transform .15s}' +
      '.gics-btn:active .gics-ic{transform:scale(.92)}' +
      '.gics-fb .gics-ic{background:#1877f2}.gics-wa .gics-ic{background:#25d366}.gics-ms .gics-ic{background:linear-gradient(135deg,#0a7cff,#a033ff)}.gics-li .gics-ic{background:#0a66c2}.gics-xx .gics-ic{background:#0f1419}.gics-tg .gics-ic{background:#229ed9}.gics-mo .gics-ic{background:' + BLUE + '}.gics-cp .gics-ic{background:' + NAVY + '}' +
      '.gics-link{display:flex;align-items:center;gap:8px;border:1.5px solid #dbe4ee;border-radius:14px;padding:6px 6px 6px 12px;background:#f8fafc}' +
      '.gics-link input{flex:1;min-width:0;border:0;background:none;font:inherit;font-size:13.5px;color:#334155;outline:none;direction:ltr;min-height:0!important}' +
      '.gics-copy{border:0;background:' + BLUE + ';color:#fff;border-radius:10px;padding:11px 16px;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer;white-space:nowrap;min-height:0!important}' +
      '.gics-copy.ok{background:#15803d}' +
      '.gics-toast{position:fixed;left:50%;bottom:calc(26px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#0f172a;color:#fff;padding:11px 18px;border-radius:30px;font-size:14.5px;font-weight:600;z-index:100001;box-shadow:0 8px 24px rgba(0,0,0,.25);pointer-events:none}' +
      '.gics-dark .gics-box{background:#0f2137;color:#e6edf5}.gics-dark .gics-head h3{color:#fff}.gics-dark .gics-x{background:#1a3352;color:#dbe6f2}.gics-dark .gics-card,.gics-dark .gics-link{background:#13263f;border-color:#24456b}.gics-dark .gics-card b{color:#fff}.gics-dark .gics-card small,.gics-dark .gics-sub{color:#aebfd2}.gics-dark .gics-btn{color:#dbe6f2}.gics-dark .gics-btn:hover{background:#13263f}.gics-dark .gics-link input{color:#e6edf5}.gics-dark .gics-grab{background:#2c4c74}' +
      '@media (max-width:560px){.gics-back{align-items:flex-end;padding:0}.gics-box{max-width:none;border-radius:22px 22px 0 0;padding:16px 14px calc(18px + env(safe-area-inset-bottom))}.gics-grab{display:block}.gics-card img{width:96px}}';
    document.head.appendChild(s);
  }

  var back = null, lastFocus = null;
  function close() {
    if (!back) return;
    back.classList.remove('open');
    var b = back; back = null;
    document.removeEventListener('keydown', onKey);
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 180);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function pop(u) { var w = window.open(u, '_blank', 'noopener,width=640,height=560'); if (!w) location.href = u; }
  function copy(text, btn) {
    var done = function () { toast('লিংক কপি হয়েছে ✓'); if (btn) { btn.textContent = 'কপি হয়েছে'; btn.classList.add('ok'); setTimeout(function () { btn.textContent = 'কপি করুন'; btn.classList.remove('ok'); }, 1800); } };
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, function () { fallback(); }); }
    else fallback();
    function fallback() {
      var inp = back && back.querySelector('.gics-link input');
      if (inp) { inp.focus(); inp.select(); try { document.execCommand('copy'); done(); } catch (e) {} }
    }
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'gics-toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 1800);
  }

  function open(o) {
    o = o || {};
    var url = String(o.url || location.href);
    if (!/^https:\/\//.test(url)) url = location.origin + (url.charAt(0) === '/' ? url : '/' + url);
    var title = o.title || document.title;
    var text = o.text || title;
    css(); close();
    lastFocus = document.activeElement;
    back = document.createElement('div');
    back.className = 'gics-back';
    var dark = !!(document.querySelector('#page-course-viewer.cv-dark.active') || document.documentElement.classList.contains('gic-dark'));
    var btn = function (cls, a, icon, label) { return '<button type="button" class="gics-btn ' + cls + '" data-a="' + a + '" aria-label="' + esc(label) + '-এ শেয়ার"><span class="gics-ic">' + icon + '</span>' + esc(label) + '</button>'; };
    var shortUrl = url.replace(/^https:\/\/(www\.)?/, '');
    back.innerHTML =
      '<div class="gics-box" role="dialog" aria-modal="true" aria-labelledby="gics-h">' +
        '<div class="gics-grab" aria-hidden="true"></div>' +
        '<div class="gics-head"><h3 id="gics-h">' + esc(o.heading || 'শেয়ার করুন') + '</h3><button type="button" class="gics-x" aria-label="বন্ধ করুন">×</button></div>' +
        (o.image ? '<div class="gics-card"><img src="' + esc(o.image) + '" alt="" loading="lazy"><div><b>' + esc(title) + '</b><small>' + esc(shortUrl) + '</small></div></div>'
                 : '<p class="gics-sub">' + esc(title) + '</p>') +
        '<div class="gics-grid">' +
          btn('gics-fb', 'fb', ICON.fb, 'Facebook') +
          btn('gics-wa', 'wa', ICON.wa, 'WhatsApp') +
          btn('gics-ms', isPhone ? 'ms' : 'msweb', ICON.ms, 'Messenger') +
          btn('gics-li', 'li', ICON.li, 'LinkedIn') +
          btn('gics-xx', 'x', ICON.x, 'X') +
          btn('gics-tg', 'tg', ICON.tg, 'Telegram') +
          '<button type="button" class="gics-btn gics-cp" data-a="cp" aria-label="লিংক কপি করুন"><span class="gics-ic">' + ICON.link + '</span>লিংক কপি</button>' +
          (navigator.share ? '<button type="button" class="gics-btn gics-mo" data-a="more" aria-label="ফোনের অন্য অ্যাপে শেয়ার"><span class="gics-ic">' + ICON.more + '</span>আরও</button>' : '') +
        '</div>' +
        '<div class="gics-link"><input type="text" readonly aria-label="শেয়ার লিংক" value="' + esc(url) + '"><button type="button" class="gics-copy">কপি করুন</button></div>' +
      '</div>';
    if (dark) back.classList.add('gics-dark');
    document.body.appendChild(back);
    requestAnimationFrame(function () { if (back) back.classList.add('open'); });
    back.addEventListener('click', function (e) {
      if (e.target === back || (e.target.closest && e.target.closest('.gics-x'))) return close();
      var b = e.target.closest && e.target.closest('[data-a]');
      if (b) {
        var a = b.getAttribute('data-a');
        if (o.caption && (a === 'fb' || a === 'li' || a === 'ms') && navigator.clipboard) navigator.clipboard.writeText(String(o.caption)).then(function () { toast('লেখা কপি হয়েছে, পোস্টে পেস্ট করুন'); }, function () {});
        if (a === 'fb') pop('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url));
        else if (a === 'wa') pop('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url));
        else if (a === 'ms') location.href = 'fb-messenger://share/?link=' + encodeURIComponent(url);
        else if (a === 'msweb') { copy(url, back.querySelector('.gics-copy')); pop('https://www.messenger.com/'); }
        else if (a === 'li') pop('https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url));
        else if (a === 'x') pop('https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url));
        else if (a === 'tg') pop('https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text));
        else if (a === 'cp') copy(url, back.querySelector('.gics-copy'));
        else if (a === 'more') navigator.share({ title: title, text: text, url: url }).catch(function () {});
        if (typeof o.onShare === 'function') try { o.onShare(a); } catch (er) {}
        return;
      }
      if (e.target.closest && e.target.closest('.gics-copy')) copy(url, e.target.closest('.gics-copy'));
    });
    document.addEventListener('keydown', onKey);
    var x = back.querySelector('.gics-x'); if (x) x.focus();
  }

  window.GICShare = { open: open, close: close };
})();
