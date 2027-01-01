// Global Islamic Care — শেয়ার লিংকের প্রিভিউ কার্ড (Facebook/WhatsApp/Messenger)
// /t/<username>  → শিক্ষকের প্রোফাইল
// /c/<id>        → কোর্স   (?k=done কোর্স শেষ, ?k=quiz কুইজের ফল)
// /join/<username> → শিক্ষকের পাঠানো "শিক্ষক হিসেবে যোগ দিন" আমন্ত্রণ
// ক্রলার এই পেজের og ট্যাগ পড়ে সুন্দর কার্ড দেখায়; মানুষ সাথে সাথে আসল পেজে চলে যায়।
// কোনো ইমেইল, ফোন বা ব্যক্তিগত তথ্য এখানে নেই।
const SUPA_URL = 'https://abpweawndpnaftkcsdcp.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFicHdlYXduZHBuYWZ0a2NzZGNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1Njc1ODMsImV4cCI6MjA5NTE0MzU4M30.B3rV8pp0HL9xYBhGDcJGJD3b1unjtNk1ChB_4_OgW9Y';
const SITE = 'https://www.globalislamiccare.com';
const DEFAULT_IMG = SITE + '/og-default.png';
const H = { apikey: SUPA_KEY, Authorization: 'Bearer ' + SUPA_KEY };
let COURSES = {};
try { COURSES = require('./_og/courses.json'); } catch (e) {}

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const isBot = ua => /facebookexternalhit|facebot|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|googlebot|bingbot|skypeuripreview|viber|pinterest|redditbot|embedly/i.test(ua || '');
const cleanSlug = v => String(v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
// ছোট সংস্করণ চিহ্ন: তথ্য বদলালে প্রিভিউ ছবিও নতুন হয়
const ver = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h.toString(36); };

function page({ title, desc, img, url, to, canon }) {
  return `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="bn_BD">
<meta property="og:site_name" content="Global Islamic Care">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta property="og:url" content="${esc(url)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
<link rel="canonical" href="${esc(canon || to)}">
<meta http-equiv="refresh" content="0;url=${esc(to)}">
<script>location.replace(${JSON.stringify(to)});</script>
</head><body style="font-family:sans-serif;text-align:center;padding:40px"><a href="${esc(to)}">${esc(title)}</a></body></html>`;
}

async function getJson(url, opts) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 4000);
  try { const r = await fetch(url, Object.assign({ headers: H, signal: ac.signal }, opts || {})); return r.ok ? r.json() : null; }
  catch (e) { return null; } finally { clearTimeout(t); }
}
async function findTeacher(slug) {
  const rows = await getJson(`${SUPA_URL}/rest/v1/teachers?select=id,name,designation,photo_url,bio,slug&is_active=eq.true&${/^\d{1,9}$/.test(slug) ? `or=(slug.eq.${slug},id.eq.${slug})` : 'slug=eq.' + encodeURIComponent(slug)}&limit=1`);
  return rows && rows[0] ? rows[0] : null;
}
// পুরনো ইউজারনেম হলে নতুনটা
async function movedTo(slug) {
  const r = await getJson(`${SUPA_URL}/rest/v1/rpc/gic_teacher_slug_redirect`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify({ p_slug: slug }) });
  return typeof r === 'string' && r ? r : null;
}
function logEvent(type, page) {
  return fetch(`${SUPA_URL}/rest/v1/analytics_events`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, H), body: JSON.stringify({ event_type: type, page }) }).catch(() => {});
}
function redirect(res, to, code) { res.statusCode = code || 302; res.setHeader('Location', to); res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300'); res.end(); }
function html(res, body, fresh) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', fresh ? 'private, no-store' : 'public, max-age=0, s-maxage=600');
  res.end(body);
}

module.exports = async (req, res) => {
  const q = Object.assign({}, req.query || {});
  if (Array.isArray(q.id)) q.id = q.id[0];   // /teachers?id=... থেকে এলে id দুইবার আসতে পারে
  const ua = req.headers['user-agent'] || '';
  const ref = typeof q.ref === 'string' ? q.ref.replace(/[^\w-]/g, '').slice(0, 40) : '';
  try {
    if (q.type === 't' || q.type === 'j') {
      const slug = cleanSlug(q.id);
      const base = q.type === 't' ? '/t/' : '/join/';
      const t = slug ? await findTeacher(slug) : null;
      if (!t) {
        const to = slug ? await movedTo(slug) : null;
        if (to) return redirect(res, base + encodeURIComponent(to) + (q.s === '1' ? '?s=1' : ''), 301);
        return redirect(res, q.type === 't' ? '/teachers' : '/?apply=teacher');
      }
      const v = ver([t.name, t.designation, t.photo_url, 'photo2'].join('|'));
      if (q.type === 't') {
        const to = `${SITE}/teachers?id=${encodeURIComponent(t.slug)}`;
        // শিক্ষকের নিজের শেয়ার লিংক থেকে আসা মানুষ গোনা (ক্রলার বাদ)
        // একই ফোন থেকে দিনে একবারই গোনা হয়; জমা (cache) রাখা হয় না, নইলে মাঝের ভিজিট বাদ পড়ে
        const mine = q.s === '1', seen = new RegExp('(?:^|;\\s*)gts_' + t.id + '=1').test(req.headers.cookie || '');
        if (!isBot(ua) && mine && !seen) {
          await logEvent('teacher_share_visit', 'teacher-' + t.id);
          res.setHeader('Set-Cookie', `gts_${t.id}=1; Max-Age=86400; Path=/t/; Secure; HttpOnly; SameSite=Lax`);
        }
        const desc = short(t.bio, 150) || 'যাচাইকৃত ইসলামিক শিক্ষক। অনলাইনে বা বাসায় এসে কুরআন ও দ্বীনি শিক্ষা।';
        return html(res, page({ title: `${t.name} — ${t.designation || 'ইসলামিক শিক্ষক'} | Global Islamic Care`, desc,
          img: `${SITE}/api/og?type=t&id=${encodeURIComponent(t.slug)}&v=${v}`, url: `${SITE}/t/${t.slug}`, to }), mine);
      }
      const to = `${SITE}/?apply=teacher&ref=${encodeURIComponent(t.slug)}`;
      if (!isBot(ua)) await logEvent('teacher_invite_visit', 'teacher-' + t.id);
      return html(res, page({ title: `${t.name} আপনাকে Global Islamic Care-এ শিক্ষক হিসেবে আমন্ত্রণ জানিয়েছেন`,
        desc: 'যাচাইকৃত মুসলিম শিক্ষকদের প্ল্যাটফর্মে নিজের প্রোফাইল খুলুন। অনলাইনে বা বাসায় পড়ান, নতুন শিক্ষার্থী পান।',
        img: `${SITE}/api/og?type=j&id=${encodeURIComponent(t.slug)}&v=${v}`, url: `${SITE}/join/${t.slug}`, to }));
    }
    if (q.type === 'c') {
      const id = parseInt(q.id, 10);
      const c = COURSES[id] || null;
      const k = q.k === 'done' || q.k === 'quiz' ? q.k : '';
      const to = `${SITE}/?course=${id || ''}${ref ? '&ref=' + ref : ''}`;
      const name = c ? c.t : '';
      const title = !name ? 'Global Islamic Care — ইসলামিক কোর্স'
        : k === 'done' ? `আমি "${name}" কোর্সটি শেষ করেছি, আলহামদুলিল্লাহ`
        : k === 'quiz' ? `"${name}" কোর্সের কুইজে আমি সঠিক উত্তর দিয়েছি। আপনি পারবেন?`
        : `${name} | Global Islamic Care কোর্স`;
      const desc = (c && c.g && !k) ? short(c.g, 150) : 'সহজ ভাষায় ছোট ছোট পাঠ, প্রতিটি পার্টে কুইজ, শেষে সার্টিফিকেট। প্রথম পার্ট ফ্রি পড়ে দেখুন।';
      const img = c ? `${SITE}/api/og?type=c&id=${id}${k ? '&k=' + k : ''}&v=${ver([name, c.g, c.p].join('|'))}` : DEFAULT_IMG;
      return html(res, page({ title, desc, img, url: `${SITE}/c/${id}${k ? '?k=' + k : ''}`, to,
        canon: c ? `${SITE}/courses/${c.s ? c.s + '-' : ''}${id}` : `${SITE}/courses` }));
    }
  } catch (e) {}
  redirect(res, '/');
};
