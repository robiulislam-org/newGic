// পেইড কোর্সের লেখা JSON ফাইলে রপ্তানি — ড্যাশবোর্ডের "কোর্স কনটেন্ট আপলোড" থেকে তোলার জন্য।
// ফাইলটা গিটহাবে রাখা হয় না। ব্যবহার: node tools/export_content_json.js <output.json>
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = process.argv[2];
if (!OUT) { console.error('usage: node tools/export_content_json.js <output.json>'); process.exit(1); }
let src = fs.readFileSync(path.join(ROOT, 'courses-data.js'), 'utf8');
const PRIV = path.join(ROOT, 'private');
if (fs.existsSync(PRIV)) for (const f of fs.readdirSync(PRIV).filter(f => f.endsWith('.js')).sort()) src += '\n' + fs.readFileSync(path.join(PRIV, f), 'utf8');
const ctx = {};
new Function('ctx', src + '\nctx.courses = miniCoursesData;')(ctx);
const FREE = [1, 2, 3, 4, 5, 24, 45, 54];
const HIDDEN = [22, 30, 33, 39, 41, 42, 53, 60, 61, 63, 70, 72, 73, 79, 81];
const rows = [];
for (const c of ctx.courses) {
  if (HIDDEN.includes(c.id) || FREE.includes(c.id)) continue;
  c.chapters.forEach((ch, i) => { if (i > 0) rows.push({ c: c.id, i, d: ch }); });
}
fs.writeFileSync(OUT, JSON.stringify({ gic_course_content: 1, created: new Date().toISOString(), rows }));
console.log('rows:', rows.length, 'size KB:', (fs.statSync(OUT).size / 1024).toFixed(0));
