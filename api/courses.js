// Global Islamic Care — প্রতিটা কোর্সের খোলা পরিচিতি পাতা (গুগল ও মানুষ, দুজনেই একই পাতা দেখে)
// /courses              → সব কোর্সের তালিকা
// /courses/<slug>-<id>  → একটা কোর্সের পাতা (ভুল বা পুরোনো slug হলে ঠিক ঠিকানায় ৩০১)
// /sitemap.xml          → সার্চ ইঞ্জিনের জন্য সাইটের তালিকা
// সব তথ্য courses-public.js থেকে আসে, তাই কোর্স বদলালে বা নতুন কোর্স এলে পাতা নিজে থেকেই বদলায়।
// courses-public.js-এ পেইড কোর্সের প্রথম পার্ট ছাড়া কোনো লেখা নেই, তাই এখানে পেইড লেখা আসার সুযোগ নেই।
const fs = require('fs'), path = require('path');
const SITE = 'https://www.globalislamiccare.com';
const ROOT = [path.join(__dirname, '..'), process.cwd()].find(d => fs.existsSync(path.join(d, 'courses-public.js'))) || path.join(__dirname, '..');

let DATA = null;
function load() {
  if (DATA) return DATA;
  const o = {};
  new Function('o', fs.readFileSync(path.join(ROOT, 'courses-public.js'), 'utf8') + '\n;o.cats=categoriesData;o.cat=GIC_CATALOG;o.list=miniCoursesData;')(o);
  let seo = {};
  try { seo = JSON.parse(fs.readFileSync(path.join(ROOT, 'course-seo.json'), 'utf8')); } catch (e) {}
  const byId = new Map(o.list.map(c => [c.id, c]));
  DATA = { list: o.list, byId, cats: o.cats || {}, prices: (o.cat && o.cat.courses) || {}, moved: (o.cat && o.cat.moved) || {}, bundle: (o.cat && o.cat.bundle) || null, seo };
  return DATA;
}

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const en = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; s = s.slice(0, n - 1); return s.slice(0, Math.max(s.lastIndexOf(' '), n - 25)) + '…'; };
const decode = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
const urlOf = c => '/courses/' + (c.slug ? c.slug + '-' : '') + c.id;
const catName = (d, k) => String(d.cats[k] || 'কোর্স').replace(/^[^\u0980-\u09FFA-Za-z]+/, '');
const partName = t => String(t || '').replace(/^পার্ট\s+\S+\s+[—-]\s+/, '');
const partsOf = c => (c.chapters || []).length;

function price(d, c) {
  const p = d.prices[c.id] || {};
  if (p.access !== 'paid') return { free: true, amount: 0, label: 'ফ্রি' };
  const amount = Number(p.offer || p.price) || 0;
  return { free: false, amount, label: '৳' + bn(amount), premium: !!p.premium };
}
// "প্রায় ২ ঘণ্টা" / "১৫ মিনিট" → PT2H / PT15M
function isoDuration(s) {
  const t = en(s || ''), h = t.match(/(\d+)\s*ঘণ্টা/), m = t.match(/(\d+)\s*মিনিট/);
  return h || m ? 'PT' + (h ? h[1] + 'H' : '') + (m ? m[1] + 'M' : '') : '';
}

// ফ্রি কোর্সের প্রশ্নোত্তর: course-faq.json { "<id>": [[প্রশ্ন, উত্তর, সূত্র]] }
let FAQ = null;
function faqOf(id) {
  if (!FAQ) { try { FAQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'course-faq.json'), 'utf8')); } catch (e) { FAQ = {}; } }
  return FAQ[id] || [];
}

// প্রথম পার্ট (সবার জন্য খোলা অংশ) থেকে শুরুর কয়েক লাইন
function excerpt(c) {
  let h = (c.chapters[0] && c.chapters[0].content) || '';
  if (!h) { try { h = JSON.parse(fs.readFileSync(path.join(ROOT, 'course-parts', String(c.id), '1.json'), 'utf8')).content || ''; } catch (e) {} }
  // ছবি-নির্ভর বড় পার্টে লেখা ছবির সাথে জোড়া, আলাদা করে তুললে খাপছাড়া লাগে; সেখানে পার্টের তালিকাই যথেষ্ট
  if (/class="gv/.test(h)) return [];
  const h0 = h;
  h = h.replace(/<(style|svg|script|details)[\s\S]*?<\/\1>/g, ' ').replace(/<span class="ls-(?:src|s)">[\s\S]*?<\/span>/g, ' ');
  const out = []; let words = 0;
  // শুধু শুরুর টানা অনুচ্ছেদ: মাঝের আয়াত বা তালিকা বাদ দিয়ে পরের লেখা তুললে কথার সূত্র কেটে যায়
  const p = [...h.matchAll(/<p(?:\s[^>]*)?>[\s\S]*?<\/p>/g)];
  let end = 0; const lead = [];
  for (const m of p) { if (lead.length && h.slice(end, m.index).trim()) break; lead.push(m[0]); end = m.index + m[0].length; }
  h = lead.join('');
  for (const m of h.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)) {
    const t = decode(m[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/ ([।,;:?!])/g, '$1').trim();
    if (t.split(' ').length < 6) continue;
    out.push(t); words += t.split(' ').length;
    if (words >= 60 || out.length >= 3) break;
  }
  // প্রথম পার্টের কল্পিত উদাহরণটা নিজেই সম্পূর্ণ, তাই আলাদা করে তুললেও অর্থ কাটে না (tools/first_parts.js)
  const story = h0.match(/<p class="fp-story">([\s\S]*?)<\/p>/);
  if (story) out.push('একটা কল্পিত উদাহরণ: ' + decode(story[1]).trim());
  return out;
}

const ORG = { '@type': 'EducationalOrganization', '@id': SITE + '/#organization', name: 'Global Islamic Care', url: SITE + '/', logo: SITE + '/logo.png',
  sameAs: ['https://web.facebook.com/globalislamiccare1', 'https://www.youtube.com/@Globalislamiccare', 'https://www.linkedin.com/company/global-islamic-care'] };
const crumbs = list => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + u })) });

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:'Noto Serif Bengali','Hind Siliguri','Nirmala UI',serif;background:#f6f8fb;color:#1c2b3a;line-height:1.75;font-size:17px}
a{color:#1a5f9e}img{max-width:100%;height:auto;display:block}.w{max-width:1040px;margin:0 auto;padding:0 18px}
.nv{background:#0a1628}.nv .w{min-height:62px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:8px;padding-bottom:8px}
.nv a{color:#dbe6f2;text-decoration:none;font-weight:700;font-size:15px;padding:8px 6px}.nv .lg{color:#e4b94a;font-size:18px;font-weight:800}.nv nav{display:flex;gap:8px;flex-wrap:wrap}
.bc{font-size:14.5px;color:#54687e;padding:14px 0 0}.bc a{color:#33597f;text-decoration:none}
.hd{display:grid;grid-template-columns:1.1fr .9fr;gap:30px;align-items:center;padding:18px 0 30px}.hd h1{font-size:clamp(25px,4.2vw,38px);line-height:1.35;color:#0a2a5e;margin:0 0 10px;font-weight:800}
.hd p.l{font-size:18.5px;color:#31475d;margin:0 0 14px}.hd img{width:100%;border-radius:18px;box-shadow:0 14px 34px rgba(10,42,94,.16)}
.ch{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0 0 18px}.ch li{background:#fff;border:1px solid #d9e3ee;border-radius:99px;padding:4px 13px;font-size:15px;font-weight:700;color:#0a2a5e}.ch li.f{background:#e7f6ef;border-color:#b5e0cb;color:#056145}
.bt{display:inline-block;background:#0a2a5e;color:#fff!important;text-decoration:none;font-weight:800;font-size:17.5px;border-radius:14px;padding:13px 28px}.bt:hover{background:#1a5f9e}.bt:focus-visible,a:focus-visible{outline:3px solid #e5b95c;outline-offset:2px}
.nt{font-size:14.5px;color:#54687e;margin:9px 0 0}section{background:#fff;border:1px solid #e1e8f0;border-radius:18px;padding:22px 24px;margin:0 0 20px}
h2{font-size:22px;color:#0a2a5e;margin:0 0 12px;line-height:1.4}section p{margin:0 0 12px}ol.pt{list-style:none;padding:0;margin:0}.pt li{display:flex;gap:13px;padding:11px 0;border-top:1px solid #edf1f6}.pt li:first-child{border-top:0}
.pt i{flex:0 0 34px;height:34px;border-radius:50%;background:#e8f0f9;color:#0a2a5e;font-style:normal;font-weight:800;font-size:15px;display:flex;align-items:center;justify-content:center}.pt h3{margin:0;font-size:17px;line-height:1.5;color:#12304f;font-weight:700}.pt p{margin:2px 0 0;font-size:15.5px;color:#54687e;line-height:1.65}
blockquote{margin:0;padding:2px 0 2px 16px;border-left:4px solid #c8972a}.qa h3{font-size:17px;margin:14px 0 2px;color:#12304f}.qa p{color:#3b5066;margin:0}
.gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px}.cd{background:#fff;border:1px solid #e1e8f0;border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;display:flex;flex-direction:column}.cd:hover{border-color:#9cc3e8;box-shadow:0 10px 26px rgba(10,42,94,.12)}
.cd img{width:100%;aspect-ratio:16/9;object-fit:cover}.cd div{padding:12px 14px 14px;display:flex;flex-direction:column;flex:1;gap:5px}.cd b{color:#0f2744;font-size:16.5px;line-height:1.45}.cd span{font-size:14.5px;line-height:1.6;color:#4a5f75}.cd small{margin-top:auto;padding-top:5px;font-size:14px;font-weight:700;color:#0a2a5e}.cd small.f{color:#056145}
.cs{margin:0 0 34px}.in{padding:26px 0 8px}.in h1{font-size:clamp(25px,4.4vw,38px);line-height:1.35;color:#0a2a5e;margin:0 0 8px;font-weight:800}.in p{margin:0 0 12px;max-width:760px}
.jm{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 24px}.jm a{background:#fff;border:1px solid #d9e3ee;border-radius:99px;padding:7px 15px;text-decoration:none;font-weight:700;font-size:15px;color:#0a2a5e}
footer{background:#0a1628;color:#a9b8c9;text-align:center;padding:26px 18px;margin-top:34px;font-size:14.5px}footer a{color:#dbe6f2;text-decoration:none;display:inline-block;padding:4px 8px}
@media(max-width:760px){.hd{grid-template-columns:1fr;gap:16px;padding-top:12px}.hd img{order:-1}.hd>div:last-child{order:-1}section{padding:18px 16px}.bt{display:block;text-align:center}.nv nav{gap:2px}}
@media(max-width:480px){.gr{grid-template-columns:1fr}}`;

function shell({ title, desc, url, img, ld, body, noindex }) {
  const u = SITE + url;
  return `<!DOCTYPE html>
<html lang="bn"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'}">
${noindex ? '' : `<link rel="canonical" href="${esc(u)}">
`}<meta property="og:type" content="website">
<meta property="og:locale" content="bn_BD">
<meta property="og:site_name" content="Global Islamic Care">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(u)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0A1628">
<link rel="icon" type="image/png" href="/icons/icon-192.png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;700;800&display=swap">
<style>${CSS}</style>
${ld ? `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': ld })}</script>` : ''}
<script async src="https://www.googletagmanager.com/gtag/js?id=G-8EEYP7ER25"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-8EEYP7ER25');</script>
<script src="/cookie-consent.js" defer></script>
</head><body>
<header class="nv"><div class="w"><a class="lg" href="/">Global Islamic Care</a><nav aria-label="মেনু"><a href="/courses">সব কোর্স</a><a href="/teachers">শিক্ষক</a><a href="/library">লাইব্রেরি</a></nav></div></header>
<main class="w">${body}</main>
<footer><a href="/">হোম</a><a href="/courses">সব কোর্স</a><a href="/teachers">শিক্ষক খুঁজুন</a><a href="/about">আমাদের সম্পর্কে</a><a href="/policy">নীতিমালা</a><a href="/contact">যোগাযোগ</a><p>© Global Islamic Care · তত্ত্বাবধানে: রবিউল ইসলাম</p></footer>
</body></html>`;
}

function cardHtml(d, c, tag) {
  const p = price(d, c);
  return `<a class="cd" href="${esc(urlOf(c))}"><img src="/images/courses/${c.id}.webp" alt="" width="640" height="360" loading="lazy" decoding="async"><div><b>${esc(c.title)}</b><span>${esc(c.tagline || '')}</span><small class="${p.free ? 'f' : ''}">${bn(partsOf(c))} পার্ট · ${p.label}</small></div></a>`;
}

function ownLine(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim();
  if (/^(পরের|শেষ) (পার্টে|পর্বে)\s*[—:-]/.test(t)) return '';
  t = t.replace(/(^|[।?!"])\s*পরের পাতা[^।?!"]*[।?!]/g, '$1').replace(/, কাল।$/, '।');
  // উদ্ধৃতির ভেতরের বাক্য ভাঙা হয় না
  const parts = t.match(/(?:"[^"]*"|[^।?!"])+(?:[।?!]+"?|$)/g) || [];
  const line = parts.map(x => x.trim()).filter(x => x &&
    !/(পরের|আগামী|শেষ|এই|এবারের) (পর্ব|পার্ট)|পরের (পাতা|ঘড়ি)|পর্ব আসছে|পাতাটা এরপর|^এবার (আসছে|নতুন)/.test(x)).join(' ');
  return line.split(' ').length > 2 ? line : '';
}

function coursePage(d, c) {
  const p = price(d, c), n = partsOf(c), s = d.seo[c.id] || {}, url = urlOf(c);
  const cat = catName(d, c.category), catUrl = '/courses#' + c.category;
  const title = `${c.title} | ${p.free ? 'ফ্রি বাংলা কোর্স' : 'বাংলা অনলাইন কোর্স'} – Global Islamic Care`;
  const facts = `${bn(n)}টি পার্ট${c.duration ? ', ' + c.duration : ''}, বাংলায়।`;
  const desc = clip(`${c.tagline || c.title} ${facts} ${p.free ? 'পুরো কোর্স ফ্রি।' : 'প্রথম পার্ট ফ্রি।'}`, 165);
  const start = '/?course=' + c.id;
  const fq = faqOf(c.id);
  const ex = excerpt(c), dur = isoDuration(c.duration);
  const same = d.list.filter(x => x.category === c.category && x.id !== c.id);
  const at = d.list.filter(x => x.category === c.category).findIndex(x => x.id === c.id);
  const rel = same.slice(at).concat(same.slice(0, at)).slice(0, 6);
  // teaser লেখা থাকে আগের পার্টের শেষে, কিন্তু বলে পরের পার্টের কথা। তাই i নম্বর পার্টের নিচে বসে আগের পার্টের teaser,
  // আর "পরের পর্বে…" ধরনের বাক্য বাদ যায় (নিজের পার্টের নিচে সেটা মানায় না)।
  const teaser = i => i ? ownLine(c.chapters[i - 1].teaser) : '';
  const ld = [{
    '@type': 'Course', '@id': SITE + url + '#course', name: c.title, description: clip(`${c.tagline || c.title} ${facts}`, 300), url: SITE + url,
    ...(s.en ? { alternateName: s.en } : {}), image: `${SITE}/images/courses/${c.id}.webp`, inLanguage: 'bn', provider: ORG, isAccessibleForFree: p.free,
    offers: { '@type': 'Offer', category: p.free ? 'Free' : 'Paid', price: p.amount, priceCurrency: 'BDT', url: SITE + url },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', ...(dur ? { courseWorkload: dur } : {}) },
    syllabusSections: c.chapters.map(ch => ({ '@type': 'Syllabus', name: partName(ch.title) }))
  }, crumbs([['হোম', '/'], ['সব কোর্স', '/courses'], [c.title, url]]),
  ...(fq.length ? [{ '@type': 'FAQPage', inLanguage: 'bn', mainEntity: fq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : [])];
  const body = `
<div class="bc"><a href="/">হোম</a> › <a href="/courses">সব কোর্স</a> › <a href="${esc(catUrl)}">${esc(cat)}</a></div>
<div class="hd"><div><h1>${esc(c.title)}</h1><p class="l">${esc(c.tagline || '')}</p>
<ul class="ch"><li class="${p.free ? 'f' : ''}">${p.free ? 'পুরো কোর্স ফ্রি' : p.label}</li><li>${bn(n)} পার্ট</li>${c.duration ? `<li>${esc(c.duration)}</li>` : ''}<li>বাংলায়</li></ul>
<a class="bt" href="${start}">${p.free ? 'ফ্রি কোর্স শুরু করুন' : 'প্রথম পার্ট ফ্রি পড়ুন'}</a><p class="nt">পড়তে Google অ্যাকাউন্ট দিয়ে লগইন করতে হয়। লগইন ফ্রি।</p></div>
<div><img src="/images/courses/${c.id}.webp" alt="${esc(c.title)} কোর্সের কভার" width="640" height="360" fetchpriority="high"></div></div>
<section><h2>এই কোর্সে যা যা আছে</h2><ol class="pt">${c.chapters.map((ch, i) => { const t = teaser(i); return `<li><i>${bn(i + 1)}</i><div><h3>${esc(partName(ch.title))}</h3>${t ? `<p>${esc(t)}</p>` : ''}</div></li>`; }).join('')}</ol></section>
${ex.length ? `<section><h2>প্রথম পার্ট থেকে একটু</h2><blockquote>${ex.map(t => `<p>${esc(t)}</p>`).join('')}</blockquote><p style="margin:14px 0 0"><a class="bt" href="${start}">বাকিটা পড়ুন</a></p></section>` : ''}
${fq.length ? `<section class="qa"><h2>যে প্রশ্নগুলো বেশি আসে</h2>
${fq.map(([q, a, src]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p><p class="nt">সূত্র: এই কোর্সের ${esc(src)}</p>`).join('\n')}
<p class="nt">উত্তরগুলো কোর্স থেকে সংক্ষেপে নেওয়া, মাসআলা মূলত হানাফি মত অনুযায়ী। নিজের বিশেষ অবস্থার জন্য কাছের নির্ভরযোগ্য আলেমকে জিজ্ঞেস করুন।</p></section>` : ''}
<section class="qa"><h2>জেনে রাখুন</h2>
<h3>কোর্সটা কি ফ্রি?</h3><p>${p.free ? 'হ্যাঁ, সব পার্ট ফ্রি। শুধু Google অ্যাকাউন্ট দিয়ে লগইন করতে হয়।' : `প্রথম পার্ট ফ্রি। পুরো কোর্সের দাম ${p.label}, একবারই দিতে হয়, বিকাশ বা নগদে।`}</p>
<h3>কীভাবে পড়ব?</h3><p>মোবাইল বা কম্পিউটারে, নিজের সময়মতো। ছোট ছোট পার্টে লেখা, সাথে কুইজ, আর শেষ করলে সনদ।</p>
<h3>বিদেশ থেকে পড়া যাবে?</h3><p>হ্যাঁ। কোর্সটা অনলাইনে আর বাংলায়, তাই যেকোনো দেশ থেকে পড়া যায়।</p>
${s.en ? `<p lang="en" style="margin-top:16px;color:#54687e;font-size:15.5px">In English: “${esc(s.en)}”. ${p.free ? 'A free' : 'An'} online course in Bengali (Bangla), ${n} short lessons, open to learners anywhere in the world.</p>` : ''}</section>
${rel.length ? `<h2>একই বিষয়ের আরও কোর্স</h2><div class="gr">${rel.map(x => cardHtml(d, x)).join('')}</div>` : ''}`;
  return shell({ title, desc, url, img: `${SITE}/api/og?type=c&id=${c.id}`, ld, body });
}

function hubPage(d) {
  const free = d.list.filter(c => price(d, c).free).length;
  const groups = Object.keys(d.cats).filter(k => k !== 'all').map(k => [k, d.list.filter(c => c.category === k)]).filter(g => g[1].length);
  const rest = d.list.filter(c => !d.cats[c.category]); if (rest.length) groups.push(['other', rest]);
  const ordered = groups.flatMap(g => g[1]);
  const title = 'সব অনলাইন কোর্স: নামাজ, কুরআন, দক্ষতা ও জীবন | Global Islamic Care';
  const desc = `বাংলায় ${bn(d.list.length)}টি অনলাইন কোর্স। নামাজ আর কুরআন শেখার ${bn(free)}টি পুরো ফ্রি। সাথে পরিবার, টাকা, সময়, ক্যারিয়ার আর ইতিহাস। যেকোনো দেশ থেকে পড়ুন।`;
  const ld = [{ '@type': 'CollectionPage', '@id': SITE + '/courses', url: SITE + '/courses', name: title, description: desc, inLanguage: 'bn', publisher: ORG },
    { '@type': 'ItemList', numberOfItems: ordered.length, itemListElement: ordered.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + urlOf(c) })) },
    crumbs([['হোম', '/'], ['সব কোর্স', '/courses']])];
  const body = `<div class="in"><h1>বাংলায় সব অনলাইন কোর্স</h1>
<p>মোট ${bn(d.list.length)}টি কোর্স। নামাজ আর কুরআন শেখার ${bn(free)}টি পুরো ফ্রি। বাকিগুলোর প্রথম পার্ট ফ্রি। ছোট ছোট পার্ট, নিজের সময়মতো, যেকোনো দেশ থেকে।</p>
<p lang="en" style="color:#54687e;font-size:15.5px">Online courses in Bengali (Bangla): prayer, Quran recitation, tajweed, Islamic life and practical skills, open to learners worldwide.</p>
<nav class="jm" aria-label="বিষয়">${groups.map(([k]) => `<a href="#${esc(k)}">${esc(k === 'other' ? 'আরও কোর্স' : catName(d, k))}</a>`).join('')}</nav></div>
${groups.map(([k, l]) => `<div class="cs" id="${esc(k)}"><h2>${esc(k === 'other' ? 'আরও কোর্স' : catName(d, k))}</h2><div class="gr">${l.map(c => cardHtml(d, c)).join('')}</div></div>`).join('')}`;
  return shell({ title, desc, url: '/courses', img: SITE + '/og-default.png', ld, body });
}

const PAGES = ['/', '/courses', '/teachers', '/library', '/about', '/contact', '/policy', '/tools', '/game-zone', '/ai-zone', '/learn-game', '/hijrah-game', '/typing-game', '/cv-maker', '/teacher-tools',
  '/services/quran-shikkha', '/services/hefz', '/services/nazera', '/services/tafseer', '/services/arabic-language', '/services/masla-masayel', '/services/dua-shikkha'];
// লাইভ ও যাচাইকৃত শিক্ষকদের ঠিকানা; না এলে null (তখন তালিকা বেশিক্ষণ জমা রাখা হয় না)
async function teacherSlugs() {
  const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFicHdlYXduZHBuYWZ0a2NzZGNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1Njc1ODMsImV4cCI6MjA5NTE0MzU4M30.B3rV8pp0HL9xYBhGDcJGJD3b1unjtNk1ChB_4_OgW9Y';
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 5000);
  try {
    const r = await fetch('https://abpweawndpnaftkcsdcp.supabase.co/rest/v1/teachers?select=slug&is_active=eq.true&order=id.asc&limit=40000', { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY }, signal: ac.signal });
    if (!r.ok) return null;
    return (await r.json()).map(x => x.slug).filter(s => /^[a-z0-9-]+$/.test(s || ''));
  } catch (e) { return null; } finally { clearTimeout(t); }
}
function sitemap(d, teachers) {
  const u = (loc, img) => `<url><loc>${esc(SITE + loc)}</loc>${img ? `<image:image><image:loc>${esc(SITE + img)}</image:loc></image:image>` : ''}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${PAGES.map(p => u(p)).join('\n')}
${d.list.map(c => u(urlOf(c), `/images/courses/${c.id}.webp`)).join('\n')}
${(teachers || []).map(s => u('/teachers/' + s)).join('\n')}
</urlset>
`;
}

function send(res, code, type, body, age) {
  res.statusCode = code;
  res.setHeader('Content-Type', type + '; charset=utf-8');
  // নতুন প্রকাশ হলেই Vercel এই ক্যাশ ফেলে দেয়, তাই পুরোনো লেখা আটকে থাকে না
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${age}`);
  res.end(body);
}

module.exports = async (req, res) => {
  const q = req.query || {};
  const d = load();
  if (q.type === 'sitemap') { const ts = await teacherSlugs(); return send(res, 200, 'application/xml', sitemap(d, ts), ts ? 3600 : 60); }
  const slug = typeof q.slug === 'string' ? q.slug : '';
  if (!slug) return send(res, 200, 'text/html', hubPage(d), 86400);
  const m = slug.match(/(?:^|-)(\d{1,6})$/);
  let id = m ? parseInt(m[1], 10) : 0;
  if (!d.byId.has(id) && d.moved[id]) id = d.moved[id];
  const c = d.byId.get(id);
  if (!c) return send(res, 404, 'text/html', shell({ title: 'কোর্সটি পাওয়া যায়নি | Global Islamic Care', desc: 'এই ঠিকানায় কোনো কোর্স নেই। সব কোর্সের তালিকা দেখুন।', url: '/courses', img: SITE + '/og-default.png', noindex: true,
    body: '<div class="in"><h1>এই ঠিকানায় কোনো কোর্স নেই</h1><p>হয়তো ঠিকানাটা বদলে গেছে।</p><p><a class="bt" href="/courses">সব কোর্স দেখুন</a></p></div>' }), 300);
  if ('/courses/' + slug !== urlOf(c)) {
    res.statusCode = 301; res.setHeader('Location', urlOf(c)); res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600'); return res.end();
  }
  return send(res, 200, 'text/html', coursePage(d, c), 86400);
};
module.exports._test = { load, urlOf, excerpt, coursePage, hubPage, sitemap, ownLine };
