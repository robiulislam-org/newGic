// Global Islamic Care — শিক্ষকের প্রোফাইল পাতা: /teachers/<username>
// teachers.html-ই পাঠানো হয়, কিন্তু শিক্ষকের নাম, পদবি, বিষয়, যোগ্যতা শুরু থেকেই পাতায় লেখা থাকে,
// যাতে গুগল বা অন্য সার্চ ইঞ্জিন সাথে সাথে পড়তে পারে। পাতার স্ক্রিপ্ট চালু হলে একই তথ্য দিয়ে পুরো প্রোফাইল দেখায়।
// শুধু পাবলিক তথ্য (RLS: লাইভ ও যাচাইকৃত শিক্ষক)। ফোন, ইমেইল বা পরিচয়পত্র এখানে আসে না।
const fs = require('fs'), path = require('path');
const SUPA_URL = 'https://abpweawndpnaftkcsdcp.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFicHdlYXduZHBuYWZ0a2NzZGNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1Njc1ODMsImV4cCI6MjA5NTE0MzU4M30.B3rV8pp0HL9xYBhGDcJGJD3b1unjtNk1ChB_4_OgW9Y';
const SITE = 'https://www.globalislamiccare.com';
const H = { apikey: SUPA_KEY, Authorization: 'Bearer ' + SUPA_KEY };
const ROOT = [path.join(__dirname, '..'), process.cwd()].find(d => fs.existsSync(path.join(d, 'teachers.html'))) || process.cwd();
let TPL = null;
const tpl = () => TPL || (TPL = fs.readFileSync(path.join(ROOT, 'teachers.html'), 'utf8'));

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = s => String(s || '').replace(/<!--[\s\S]*?-->/g, '').replace(/[ \t]+/g, ' ').trim();
const one = s => clean(s).replace(/\s+/g, ' ');
const short = (s, n) => { s = one(s); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const arr = v => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map(one).filter(Boolean);
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');

async function api(p, opts) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 4000);
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/' + p, Object.assign({ headers: H, signal: ac.signal }, opts || {}));
    if (!r.ok) throw new Error('db ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

// পাতার মাথার অংশ আর শুরুর লেখা বসানো
function build(html, t) {
  const url = `${SITE}/teachers/${t.slug}`, img = `${SITE}/api/og?type=t&id=${encodeURIComponent(t.slug)}`;
  const name = one(t.name), role = one(t.designation) || (t.gender === 'female' ? 'ইসলামিক শিক্ষিকা' : 'ইসলামিক শিক্ষক');
  const specs = arr(t.specializations).filter(s => !/^হোম টিউশন/.test(s)), quals = arr(t.qualifications), bio = clean(t.bio);
  const title = `${name} — ${short(role, 60)} | Global Islamic Care`;
  const desc = short(`${name}, ${role}। ${specs.length ? 'পড়ান: ' + specs.slice(0, 4).join(', ') + '। ' : ''}${bio}`, 158);
  const person = { '@type': 'Person', '@id': url + '#person', name, jobTitle: role, description: short(bio || desc, 300), image: img, url,
    worksFor: { '@type': 'EducationalOrganization', '@id': SITE + '/#organization', name: 'Global Islamic Care', url: SITE + '/' } };
  if (specs.length) person.knowsAbout = specs;
  if (quals.length) person.hasCredential = quals.map(q => ({ '@type': 'EducationalOccupationalCredential', name: q }));
  if (t.gender === 'female' || t.gender === 'male') person.gender = t.gender === 'female' ? 'https://schema.org/Female' : 'https://schema.org/Male';
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'ProfilePage', '@id': url, url, name: title, inLanguage: 'bn-BD', isPartOf: { '@id': SITE + '/#website' }, mainEntity: { '@id': url + '#person' } }, person,
    { '@type': 'BreadcrumbList', itemListElement: [['হোম', SITE + '/'], ['শিক্ষক', SITE + '/teachers'], [name, url]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) }] };
  const li = a => '<ul>' + a.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
  const body = `<article id="gic-ssr" style="max-width:720px;margin:0 auto;padding:96px 20px 40px;line-height:1.8">
<nav><a href="/">হোম</a> › <a href="/teachers">শিক্ষক</a></nav>
<h1>${esc(name)}</h1>
<p>${esc(role)}, Global Islamic Care-এর যাচাইকৃত ${t.gender === 'female' ? 'শিক্ষিকা' : 'শিক্ষক'}${+t.experience_years > 0 ? '। অভিজ্ঞতা: ' + bn(+t.experience_years) + ' বছর' : ''}</p>
${bio ? `<h2>পরিচিতি</h2><p>${esc(bio).replace(/\n+/g, '<br>')}</p>` : ''}
${specs.length ? '<h2>যা পড়ান</h2>' + li(specs) : ''}
${quals.length ? '<h2>যোগ্যতা</h2>' + li(quals) : ''}
<p><a href="/teachers">সব শিক্ষক দেখুন</a></p>
</article>`;
  const set = (re, v) => { if (!re.test(html)) throw new Error('template ' + re); html = html.replace(re, (m, a, b) => a + v + (b || '')); };
  set(/(<title id="pg-title">)[\s\S]*?(<\/title>)/, esc(title));
  set(/(id="pg-desc" content=")[^"]*(")/, esc(desc));
  set(/(id="pg-kw" content=")[^"]*(")/, esc([name, role].concat(specs.slice(0, 6), 'Global Islamic Care').join(', ')));
  set(/(id="pg-canonical" href=")[^"]*(")/, url);
  html = html.replace(/<link rel="alternate" hreflang="[^"]*"[^>]*>\s*/g, '');
  set(/(id="og-title" content=")[^"]*(")/, esc(title));
  set(/(id="og-desc" content=")[^"]*(")/, esc(desc));
  set(/(id="og-img" content=")[^"]*(")/, esc(img));
  set(/(id="og-url" content=")[^"]*(")/, url);
  set(/(property="og:type" content=")[^"]*(")/, 'profile');
  set(/(name="twitter:title" content=")[^"]*(")/, esc(title));
  set(/(name="twitter:description" content=")[^"]*(")/, esc(desc));
  set(/(name="twitter:image" content=")[^"]*(")/, esc(img));
  set(/(id="structured-data">)[\s\S]*?(<\/script>)/, json(ld));
  // "শিক্ষক পাওয়া যায়নি" লেখাটা এই পাতায় থাকে না
  set(/(<div id="not-found"[^>]*>)[\s\S]*?(<\/div>\s*<!-- ── BOOKING)/, '<a href=\"\/teachers\">সব শিক্ষক</a>');
  set(/(<body>)()/, '\n' + body);
  return html;
}

function send(res, code, body, cache) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.end(body);
}
const noindex = h => h.replace(/(<meta name="(?:robots|googlebot)" content=")[^"]*(")/g, '$1noindex$2');

module.exports = async (req, res) => {
  const q = req.query || {};
  const raw = String(Array.isArray(q.slug) ? q.slug[0] : q.slug || '');
  const slug = raw.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
  try {
    if (slug) {
      const by = /^\d{1,9}$/.test(slug) ? `or=(slug.eq.${slug},id.eq.${slug})` : 'slug=eq.' + slug;
      const t = (await api(`teachers?select=id,slug,name,designation,bio,qualifications,specializations,experience_years,gender&is_active=eq.true&${by}&limit=1`))[0];
      if (t) {
        if (t.slug !== raw) { res.statusCode = 301; res.setHeader('Location', '/teachers/' + t.slug); res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600'); return res.end(); }
        return send(res, 200, build(tpl(), t), 'public, max-age=0, s-maxage=600');
      }
      const to = await api('rpc/gic_teacher_slug_redirect', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify({ p_slug: slug }) });
      if (typeof to === 'string' && /^[a-z0-9-]+$/.test(to) && to !== slug) { res.statusCode = 301; res.setHeader('Location', '/teachers/' + to); res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600'); return res.end(); }
    }
    // নেই বা লুকানো: আগের মতো "পাওয়া যায়নি" দেখায়, আর সার্চ ইঞ্জিন বাদ দেয়
    return send(res, 404, noindex(tpl()), 'public, max-age=0, s-maxage=60');
  } catch (e) {
    // ডাটাবেসে সাময়িক সমস্যা: পাতা নিজে চেষ্টা করবে; 503 দেখে গুগল পরে আবার আসে
    res.setHeader('Retry-After', '300');
    return send(res, 503, tpl(), 'no-store');
  }
};
module.exports._test = { build };
