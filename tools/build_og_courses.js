// কোর্সের প্রিভিউ ছবির জন্য ছোট তালিকা বানায়: api/_og/courses.json
// courses-public.js বদলালে আবার চালান: node tools/build_og_courses.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'courses-public.js'), 'utf8') + ';this.__d=miniCoursesData;this.__c=(typeof GIC_CATALOG!=="undefined"?GIC_CATALOG:{courses:{}});', ctx);
const out = {};
for (const c of ctx.__d) {
  const m = (ctx.__c.courses || {})[c.id] || {};
  out[c.id] = { t: c.title, g: c.tagline || '', p: c.partsCount || (c.chapters || []).length, d: c.duration || '', paid: m.access === 'paid' ? 1 : 0, s: c.slug || '' };
}
fs.writeFileSync(path.join(root, 'api/_og/courses.json'), JSON.stringify(out));
// শিক্ষকের "মতামত দিন" বক্সের জন্য ছোট তালিকা: শুধু নম্বর আর নাম
fs.writeFileSync(path.join(root, 'course-list.json'), JSON.stringify(Object.entries(out).map(([id, c]) => [+id, c.t])));
console.log('courses:', Object.keys(out).length);
