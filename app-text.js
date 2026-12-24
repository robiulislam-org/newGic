/* Global Islamic Care — অ্যাপে বড় লেখা আর বড় বাটন
 * অ্যাপ হিসেবে খোলা হলে (হোম স্ক্রিনের আইকন থেকে, বা পরীক্ষার জন্য ?app=1) আর ফোনের ব্রাউজারে চালু হয়।
 * কম্পিউটারের ব্রাউজারে কিছুই বদলায় না।
 * কাজ: সাইটের প্রতিটি লেখার মাপ এক ধাপ বড় করে (ছোট লেখা অন্তত ১৪px),
 * আর বাটন, চিপ ও ইনপুট আঙুলে চাপার মতো বড় করে। রং আর নকশা আগের মতোই থাকে।
 */
(function () {
  'use strict';
  var force = /[?&]app=1\b/.test(location.search);
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  // ফোনের ব্রাউজারে খুললেও (অ্যাপ ইনস্টল না করেও) একই বড় লেখা আর বাটন
  var phone = /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent || '') ||
    (window.matchMedia && window.matchMedia('(pointer: coarse) and (max-width: 820px)').matches);
  if (!standalone && !force && !phone) return;
  var root = document.documentElement;
  if (root.classList.contains('gic-big')) return;
  root.classList.add('gic-big');

  // পুরোনো মাপ (px) থেকে অ্যাপের নতুন মাপ। খুব বড় শিরোনাম (২৬px-এর বেশি) আগের মতো থাকে।
  function scale(px) {
    if (!(px > 0)) return 0;
    if (px > 26) return 0;
    if (px <= 12.5) return 15;
    if (px <= 13) return 15.5;
    if (px <= 13.5) return 16;
    if (px <= 14) return 16.5;
    if (px <= 14.5) return 17;
    if (px <= 15) return 17.5;
    if (px <= 15.5) return 18;
    if (px <= 16) return 18.5;
    if (px <= 17) return 19;
    if (px <= 18) return 20;
    if (px <= 20) return 22;
    if (px <= 22) return 24;
    if (px <= 24) return 26;
    return 27;
  }

  // কমা দিয়ে আলাদা সিলেক্টর ভাগ করা (বন্ধনীর ভেতরের কমা বাদ দিয়ে)
  function splitSel(s) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function prefix(sel) {
    if (/^html(?![\w-])/i.test(sel)) return sel.replace(/^html/i, 'html.gic-big');
    if (/^:root(?![\w-])/.test(sel)) return sel.replace(/^:root/, ':root.gic-big');
    return 'html.gic-big ' + sel;
  }

  var done = typeof WeakSet === 'function' ? new WeakSet() : null;
  var out = document.createElement('style');
  out.id = 'gic-big-css';

  function walk(rules, acc) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.type === 1 && r.style) {                       // সাধারণ নিয়ম
        var fs = r.style.getPropertyValue('font-size');
        var m = /^\s*([0-9.]+)px\s*$/.exec(fs || '');
        if (!m) continue;
        var n = scale(parseFloat(m[1]));
        if (!n || n <= parseFloat(m[1])) continue;
        var imp = r.style.getPropertyPriority('font-size') === 'important' ? '!important' : '';
        var sels = splitSel(r.selectorText || '').filter(function (x) { return x && x.indexOf('gic-big') < 0 && !/#gic-(tabbar|splash)/.test(x); }); // নিচের মেনুর লেখা আগের মাপেই, যাতে ছোট ফোনেও এক লাইনে থাকে
        if (!sels.length) continue;
        acc.push(sels.map(prefix).join(',') + '{font-size:' + n + 'px' + imp + '}');
      } else if (r.cssRules && (r.type === 4 || r.type === 12)) { // @media, @supports
        var inner = [];
        walk(r.cssRules, inner);
        if (inner.length) acc.push((r.type === 4 ? '@media ' + r.media.mediaText : '@supports ' + r.conditionText) + '{' + inner.join('') + '}');
      }
    }
  }

  var generated = [];
  function scan() {
    var sheets = document.styleSheets, added = false;
    for (var i = 0; i < sheets.length; i++) {
      var sh = sheets[i];
      if (sh.ownerNode === out) continue;
      if (done && done.has(sh)) continue;
      var rules;
      try { rules = sh.cssRules; } catch (e) { if (done) done.add(sh); continue; } // অন্য সাইটের ফন্ট ফাইল পড়া যায় না
      if (!rules) continue;
      if (done) done.add(sh);
      var acc = [];
      walk(rules, acc);
      if (acc.length) { generated.push(acc.join('')); added = true; }
    }
    if (added || !out.parentNode) {
      out.textContent = INLINE + FIXED + generated.join('');
      document.head.appendChild(out);                      // সবশেষে রাখা, যাতে এটাই খাটে
    }
  }

  // জাভাস্ক্রিপ্টে লেখা অংশের ভেতরের মাপ (style="font-size:13px")
  var INLINE = (function () {
    var s = '';
    for (var v = 9; v <= 26; v += 0.5) {
      var n = scale(v); if (!n) continue;
      var a = 'font-size:' + v + 'px', b = 'font-size: ' + v + 'px';
      s += 'html.gic-big [style*="' + a + '"],html.gic-big [style*="' + b + '"]{font-size:' + n + 'px!important}';
    }
    return s;
  })();

  // বাটন, চিপ আর ইনপুট: আঙুলে আরামে চাপার মাপ
  var FIXED =
    // বাটন: আঙুলে আরামে চাপার মাপ। #gic-none কোথাও নেই; শুধু নিয়মটাকে জোরালো রাখে, যাতে পাতার অন্য নিয়ম বাটন ছোট করতে না পারে
    'html.gic-big :is(.btn,.social-btn,.ga-btn,.btn-google,.pfilter-btn-main,.pfilter-btn-ghost,#cv-btn-prev,#cv-btn-next,.btn-retry-quiz,.btn-next-ayah,.sp-btn,.sp-out,#sf-btn,#go-btn,#gc-btn,#gr-btn,#gf-btn,.gna-opt,.gna-item,.faq-q,.mc-floating-cta,.gc3-more,.gc3-back,#gic-none){min-height:52px;box-sizing:border-box;align-items:center}' +
    'html.gic-big :is(.btn,#cv-btn-prev,#cv-btn-next,.pfilter-btn-main,.pfilter-btn-ghost,#gic-none){font-size:17px}' +
    // শিক্ষকের প্রোফাইল পাতার উপরের "শিক্ষক হোন" আর "লগইন": দুটোই বড় আর সমান মাপের
    'html.gic-big .top-nav-right>:is(a.btn,a[href="/teacher-login"],#gic-none){min-height:46px!important;display:inline-flex;align-items:center;justify-content:center;padding:8px 18px!important;box-sizing:border-box;font-size:16px!important}' +
    'html.gic-big .quiz-opt-btn{min-height:56px;padding-top:14px!important;padding-bottom:14px!important;line-height:1.5}' +
    'html.gic-big :is(.category-tab-btn,.sugg-chip,.sugg-chip-sm,.pfilter-pill,.toggle-pill,.ga-chip,.pub-chip,.sp-sm,.cv-back-btn,.gc3-all){min-height:46px;box-sizing:border-box}' +
    'html.gic-big :is(.pfilter-x,.gna-x,.sp-x){min-width:44px;min-height:44px}' +
    'html.gic-big :is(input[type=text],input[type=tel],input[type=email],input[type=search],input[type=number],input[type=password],input:not([type]),select){min-height:52px;font-size:17px;box-sizing:border-box}' +
    'html.gic-big #cv-chapter-content{line-height:1.9}' +
    'html.gic-big body{overflow-wrap:break-word}';

  scan();
  // পরে যোগ হওয়া স্টাইল (কোর্সের পাতা, পপআপ) ধরতে
  var t = null;
  function later() { clearTimeout(t); t = setTimeout(scan, 60); }
  try {
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        for (var j = 0; j < ms[i].addedNodes.length; j++) {
          var nd = ms[i].addedNodes[j];
          if (nd === out) continue;
          if (nd.tagName === 'STYLE' || nd.tagName === 'LINK') { if (nd.tagName === 'LINK') nd.addEventListener('load', later); later(); return; }
        }
      }
    }).observe(document.head || document.documentElement, { childList: true });
  } catch (e) {}
  document.addEventListener('DOMContentLoaded', later);
  window.addEventListener('load', later);
  window.__gicBigScan = scan;
})();
