// Global Islamic Care — শেয়ারের প্রিভিউ ছবি
// /api/og?type=t&id=<username>        শিক্ষক
// /api/og?type=c&id=<course>&k=done|quiz   কোর্স, কোর্স শেষ, কুইজ
// /api/og?type=j&id=<username>        শিক্ষকের আমন্ত্রণ
// শুধু ডাটাবেসের তথ্য দিয়ে ছবি হয়; বাইরের কোনো লেখা নেওয়া হয় না, যাতে কেউ GIC নামে ভুয়া ছবি বানাতে না পারে।
import fs from 'fs';
import { teacherCard, courseCard, inviteCard, siteCard, toPng } from './_og/render.mjs';

const SUPA_URL = 'https://abpweawndpnaftkcsdcp.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFicHdlYXduZHBuYWZ0a2NzZGNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1Njc1ODMsImV4cCI6MjA5NTE0MzU4M30.B3rV8pp0HL9xYBhGDcJGJD3b1unjtNk1ChB_4_OgW9Y';
const SITE = 'https://www.globalislamiccare.com';
const COURSES = JSON.parse(fs.readFileSync(new URL('./_og/courses.json', import.meta.url), 'utf8'));
const H = { apikey: SUPA_KEY, Authorization: 'Bearer ' + SUPA_KEY };
const MAX_PHOTO = 4 * 1024 * 1024;

async function fetchWithTimeout(url, opts = {}, ms = 4000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, Object.assign({ signal: ac.signal }, opts)); } finally { clearTimeout(t); }
}

// শুধু নিজের সাইট বা নিজের Supabase স্টোরেজের ছবি নেওয়া হয়
function photoUrl(raw) {
  const ph = String(raw || '').trim();
  if (!ph) return null;
  if (/^\/?images\/[\w./-]+(\?[\w=&.-]*)?$/.test(ph)) return SITE + '/' + ph.replace(/^\//, '');
  try {
    const u = new URL(ph);
    if (u.protocol !== 'https:') return null;
    if (u.hostname === 'globalislamiccare.com' || u.hostname === 'www.globalislamiccare.com') return u.href;
    if (u.hostname === 'abpweawndpnaftkcsdcp.supabase.co' && u.pathname.startsWith('/storage/v1/object/public/')) return u.href;
  } catch (e) {}
  return null;
}
const mimeOf = b => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png'
  : b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : null;
async function photoData(raw) {
  // ছবি সরাসরি ডাটাবেসে রাখা থাকলে (data:image/...)
  const inline = /^data:image\/(?:jpe?g|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(raw || '').trim());
  if (inline) {
    const b = Buffer.from(inline[1], 'base64');
    const m = b.length >= 100 && b.length <= MAX_PHOTO ? mimeOf(b) : null;
    return m ? `data:${m};base64,${b.toString('base64')}` : null;
  }
  const url = photoUrl(raw);
  if (!url) return null;
  try {
    const r = await fetchWithTimeout(url, { redirect: 'error' });
    if (!r.ok) return null;
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length < 100 || b.length > MAX_PHOTO) return null;
    const mime = mimeOf(b);
    return mime ? `data:${mime};base64,${b.toString('base64')}` : null;
  } catch (e) { return null; }
}

async function teacher(slug) {
  const r = await fetchWithTimeout(`${SUPA_URL}/rest/v1/teachers?select=name,designation,photo_url,slug,gender,is_verified&is_active=eq.true&slug=eq.${encodeURIComponent(slug)}&limit=1`, { headers: H });
  return r.ok ? (await r.json())[0] || null : null;
}

function send(res, png, maxAge) {
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', `public, max-age=3600, s-maxage=${maxAge}, stale-while-revalidate=604800`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(png);
}

export default async function handler(req, res) {
  const q = req.query || {};
  const type = String(q.type || '');
  try {
    if (type === 't' || type === 'j') {
      const slug = String(q.id || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
      const t = slug ? await teacher(slug) : null;
      if (!t) return send(res, toPng(siteCard()), 600);
      const photo = await photoData(t.photo_url);
      const svg = type === 't'
        ? teacherCard({ name: t.name, designation: t.designation, photo, verified: t.is_verified !== false, path: '/t/' + t.slug })
        : inviteCard({ name: t.name, photo, path: '/join/' + t.slug });
      return send(res, toPng(svg), 86400);
    }
    if (type === 'c') {
      const id = parseInt(q.id, 10);
      const c = COURSES[id];
      const kind = q.k === 'done' || q.k === 'quiz' ? q.k : '';
      if (!c) return send(res, toPng(siteCard()), 600);
      return send(res, toPng(courseCard({ title: c.t, tagline: c.g, parts: c.p, duration: c.d, paid: !!c.paid, kind, path: '/c/' + id })), 86400 * 7);
    }
  } catch (e) {}
  return send(res, toPng(siteCard()), 3600);
}
