// GIC Bot ডাউনলোড — শুধু লগইন করা (চালু অ্যাকাউন্টের) শিক্ষকদের জন্য।
// শিক্ষক লগইন পেজ থেকে POST করে টোকেন পাঠায়; টোকেন যাচাই হলে ZIP দেওয়া হয়।
const SUPA_URL = 'https://abpweawndpnaftkcsdcp.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFicHdlYXduZHBuYWZ0a2NzZGNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1Njc1ODMsImV4cCI6MjA5NTE0MzU4M30.B3rV8pp0HL9xYBhGDcJGJD3b1unjtNk1ChB_4_OgW9Y';

function readBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    let d = ''; req.on('data', (c) => { d += c; if (d.length > 4096) req.destroy(); });
    req.on('end', () => { const o = {}; new URLSearchParams(d).forEach((v, k) => { o[k] = v; }); resolve(o); });
    req.on('error', () => resolve({}));
  });
}
function deny(res, msg) {
  res.statusCode = 403;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;text-align:center;padding:48px 20px;color:#0f2744"><h2>${msg}</h2><p><a href="/teacher-login">শিক্ষক লগইনে ফিরে যান</a></p></body>`);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return deny(res, 'শিক্ষক লগইন করে ডাউনলোড করুন।');
  const body = await readBody(req);
  const token = String(body.token || '').replace(/[^a-f0-9]/gi, '').slice(0, 128);
  if (token.length < 32) return deny(res, 'আবার লগইন করে চেষ্টা করুন।');
  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/teacher_get_profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
      body: JSON.stringify({ p_token: token })
    });
    const d = r.ok ? await r.json() : null;
    if (!d || !d.success) return deny(res, 'আবার লগইন করে চেষ্টা করুন।');
  } catch (e) { return deny(res, 'এখন যাচাই করা যাচ্ছে না, একটু পরে আবার চেষ্টা করুন।'); }
  const buf = Buffer.from(require('./_bot-zip.js'), 'base64');
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="GIC-Bot-v3.1.zip"');
  res.setHeader('Content-Length', buf.length);
  res.setHeader('Cache-Control', 'no-store');
  res.end(buf);
};
