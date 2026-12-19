// Global Islamic Care — শেয়ার লিংকের প্রিভিউ কার্ড (Facebook/WhatsApp)
// /t/<slug>  → শিক্ষকের প্রোফাইল   ·   /c/<id> → কোর্স
// ক্রলার এই পেজের og ট্যাগ পড়ে সুন্দর কার্ড দেখায়; মানুষ সাথে সাথে আসল পেজে চলে যায়।
const SUPA_URL = 'https://abpweawndpnaftkcsdcp.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFicHdlYXduZHBuYWZ0a2NzZGNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1Njc1ODMsImV4cCI6MjA5NTE0MzU4M30.B3rV8pp0HL9xYBhGDcJGJD3b1unjtNk1ChB_4_OgW9Y';
const SITE = 'https://globalislamiccare.com';
const DEFAULT_IMG = SITE + '/og-image.jpg';
const H = { apikey: SUPA_KEY, Authorization: 'Bearer ' + SUPA_KEY };

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const isBot = ua => /facebookexternalhit|facebot|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|googlebot|bingbot|skypeuripreview|viber/i.test(ua || '');

function page({ title, desc, img, url, to }) {
  return `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Global Islamic Care">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:url" content="${esc(url)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${esc(to)}">
<meta http-equiv="refresh" content="0;url=${esc(to)}">
<script>location.replace(${JSON.stringify(to)});</script>
</head><body style="font-family:sans-serif;text-align:center;padding:40px"><a href="${esc(to)}">${esc(title)}</a></body></html>`;
}

module.exports = async (req, res) => {
  const q = req.query || {};
  const ua = req.headers['user-agent'] || '';
  const ref = typeof q.ref === 'string' ? q.ref.replace(/[^\w-]/g, '').slice(0, 40) : '';
  try {
    if (q.type === 't') {
      const slug = String(q.id || '').replace(/[^\w-]/g, '').slice(0, 80);
      const r = await fetch(`${SUPA_URL}/rest/v1/teachers?select=id,name,designation,photo_url,bio,slug&is_active=eq.true&slug=eq.${encodeURIComponent(slug)}&limit=1`, { headers: H });
      const t = r.ok ? (await r.json())[0] : null;
      if (!t) { res.statusCode = 302; res.setHeader('Location', '/teachers'); return res.end(); }
      const to = `${SITE}/teachers?id=${encodeURIComponent(t.slug)}`;
      // শিক্ষকের নিজের শেয়ার লিংক থেকে আসা মানুষ গোনা (ক্রলার বাদ)
      if (!isBot(ua) && q.s === '1') {
        fetch(`${SUPA_URL}/rest/v1/analytics_events`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, H), body: JSON.stringify({ event_type: 'teacher_share_visit', page: 'teacher-' + t.id }) }).catch(() => {});
      }
      const ph = String(t.photo_url || '');
      const img = /^https?:\/\//.test(ph) ? ph : (/^\/?images\//.test(ph) ? SITE + '/' + ph.replace(/^\//, '') : DEFAULT_IMG);
      const desc = short(t.bio, 150) || 'যাচাইকৃত ইসলামিক শিক্ষক। অনলাইনে বা বাসায় এসে কুরআন ও দ্বীনি শিক্ষা।';
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600');
      return res.end(page({ title: `${t.name} — ${t.designation || 'ইসলামিক শিক্ষক'} | Global Islamic Care`, desc, img, url: `${SITE}/t/${t.slug}`, to }));
    }
    if (q.type === 'c') {
      const id = parseInt(q.id, 10);
      let title = '';
      try {
        const r = await fetch(`${SUPA_URL}/rest/v1/rpc/gic_course_public_info`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: '{}' });
        const d = r.ok ? await r.json() : {};
        title = (d && d.prices && d.prices[id] && d.prices[id].title) || '';
      } catch (e) {}
      const to = `${SITE}/?course=${id || ''}${ref ? '&ref=' + ref : ''}`;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600');
      return res.end(page({ title: title ? `${title} | Global Islamic Care কোর্স` : 'Global Islamic Care — ইসলামিক কোর্স', desc: 'সহজ ভাষায় ছোট ছোট পাঠ, প্রতিটি পার্টে কুইজ, শেষে সার্টিফিকেট। প্রথম পার্ট ফ্রি পড়ে দেখুন।', img: DEFAULT_IMG, url: `${SITE}/c/${id}`, to }));
    }
  } catch (e) {}
  res.statusCode = 302; res.setHeader('Location', '/'); res.end();
};
