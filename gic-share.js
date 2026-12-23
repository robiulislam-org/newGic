// Global Islamic Care — এক জায়গার শেয়ার বক্স
// ব্যবহার: GICShare.open({ url, title, text, heading })
// Facebook, WhatsApp, Messenger (ফোনে), লিংক কপি, আর ফোনের নিজের শেয়ার তালিকা।
// কোনো ব্যক্তিগত তথ্য (ইমেইল, ফোন) লিংকে যায় না; শুধু যা দেওয়া হয় তাই শেয়ার হয়।
(function () {
  if (window.GICShare) return;
  var BLUE = '#1a5f9e', NAVY = '#0a2a5e';
  var isPhone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ICON = {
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
      '.gics-back{position:fixed;inset:0;background:rgba(2,12,30,.55);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;transition:opacity .18s}' +
      '.gics-back.open{opacity:1}' +
      '.gics-box{background:#fff;width:100%;max-width:440px;border-radius:20px;padding:20px 20px 18px;box-shadow:0 20px 60px rgba(10,42,94,.3);font-family:inherit;color:#0f172a;transform:translateY(12px);transition:transform .18s}' +
      '.gics-back.open .gics-box{transform:none}' +
      '.gics-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px}' +
      '.gics-head h3{margin:0;font-size:18px;font-weight:800;color:' + NAVY + '}' +
      '.gics-x{border:0;background:#f1f5f9;color:#475569;width:34px;height:34px;border-radius:50%;font-size:20px;line-height:1;cursor:pointer}' +
      '.gics-sub{margin:0 0 16px;font-size:14px;color:#64748b;line-height:1.6}' +
      '.gics-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}' +
      '.gics-btn{display:flex;flex-direction:column;align-items:center;gap:7px;border:0;background:none;cursor:pointer;padding:6px 2px;border-radius:14px;font:inherit;font-size:12.5px;color:#334155;text-decoration:none}' +
      '.gics-btn:hover{background:#f1f5f9}' +
      '.gics-ic{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff}' +
      '.gics-fb .gics-ic{background:#1877f2}.gics-wa .gics-ic{background:#25d366}.gics-ms .gics-ic{background:#0a7cff}.gics-mo .gics-ic{background:' + BLUE + '}.gics-cp .gics-ic{background:' + NAVY + '}' +
      '.gics-link{display:flex;align-items:center;gap:8px;border:1.5px solid #dbe4ee;border-radius:12px;padding:6px 6px 6px 12px;background:#f8fafc}' +
      '.gics-link input{flex:1;min-width:0;border:0;background:none;font:inherit;font-size:13.5px;color:#334155;outline:none;direction:ltr}' +
      '.gics-copy{border:0;background:' + BLUE + ';color:#fff;border-radius:9px;padding:9px 14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap}' +
      '.gics-copy.ok{background:#15803d}' +
      '@media (max-width:560px){.gics-back{align-items:flex-end;padding:0}.gics-box{max-width:none;border-radius:20px 20px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}}';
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
    var done = function () { if (btn) { btn.textContent = 'কপি হয়েছে'; btn.classList.add('ok'); setTimeout(function () { btn.textContent = 'কপি করুন'; btn.classList.remove('ok'); }, 1800); } };
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, function () { fallback(); }); }
    else fallback();
    function fallback() {
      var inp = back && back.querySelector('.gics-link input');
      if (inp) { inp.focus(); inp.select(); try { document.execCommand('copy'); done(); } catch (e) {} }
    }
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
    back.innerHTML =
      '<div class="gics-box" role="dialog" aria-modal="true" aria-labelledby="gics-h">' +
        '<div class="gics-head"><h3 id="gics-h">' + esc(o.heading || 'শেয়ার করুন') + '</h3><button type="button" class="gics-x" aria-label="বন্ধ করুন">×</button></div>' +
        '<p class="gics-sub">' + esc(title) + '</p>' +
        '<div class="gics-grid">' +
          '<button type="button" class="gics-btn gics-fb" data-a="fb"><span class="gics-ic">' + ICON.fb + '</span>Facebook</button>' +
          '<button type="button" class="gics-btn gics-wa" data-a="wa"><span class="gics-ic">' + ICON.wa + '</span>WhatsApp</button>' +
          (isPhone ? '<button type="button" class="gics-btn gics-ms" data-a="ms"><span class="gics-ic">' + ICON.ms + '</span>Messenger</button>'
                   : '<button type="button" class="gics-btn gics-cp" data-a="cp"><span class="gics-ic">' + ICON.link + '</span>লিংক কপি</button>') +
          (navigator.share ? '<button type="button" class="gics-btn gics-mo" data-a="more"><span class="gics-ic">' + ICON.more + '</span>আরও</button>'
                           : '<button type="button" class="gics-btn gics-ms" data-a="msweb"><span class="gics-ic">' + ICON.ms + '</span>Messenger</button>') +
        '</div>' +
        '<div class="gics-link"><input type="text" readonly aria-label="শেয়ার লিংক" value="' + esc(url) + '"><button type="button" class="gics-copy">কপি করুন</button></div>' +
      '</div>';
    document.body.appendChild(back);
    requestAnimationFrame(function () { if (back) back.classList.add('open'); });
    back.addEventListener('click', function (e) {
      if (e.target === back || (e.target.closest && e.target.closest('.gics-x'))) return close();
      var b = e.target.closest && e.target.closest('[data-a]');
      if (b) {
        var a = b.getAttribute('data-a');
        if (a === 'fb') pop('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url));
        else if (a === 'wa') pop('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url));
        else if (a === 'ms') location.href = 'fb-messenger://share/?link=' + encodeURIComponent(url);
        else if (a === 'msweb') { copy(url, back.querySelector('.gics-copy')); pop('https://www.messenger.com/'); }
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
