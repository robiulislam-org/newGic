// প্রতিটি কোর্সের কভার ছবি বানায়: images/courses/<id>.webp (৬৪০×৩৬০)
// মানুষ বা প্রাণীর ছবি নেই; বিষয় অনুযায়ী রঙের ইসলামিক জ্যামিতিক নকশা, মিহরাবের আকার আর বিষয়ের চিহ্ন।
// চালাতে: node tools/build_course_covers.mjs  (তারপর python3 দিয়ে webp করা হয়)
import fs from 'fs';
import vm from 'vm';
import { execFileSync } from 'child_process';
import { wrap, fitTitle, textBlock, shapeLine, width } from '../api/_og/render.mjs';
import { Resvg } from '@resvg/resvg-js';

const root = new URL('..', import.meta.url).pathname;
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(root + 'courses-public.js', 'utf8') + ';this.__d=miniCoursesData;this.__k=categoriesData;', ctx);

const W = 640, H = 360;
// বিষয় অনুযায়ী রং: [গাঢ়, হালকা, নিচের দাগ, লেবেলের লেখা]
const PAL = {
  pillars: ['#0b4d2c', '#15803d', '#6ee7a0', '#dcfce7'],
  money: ['#5c3d06', '#a87409', '#fcd34d', '#fef3c7'],
  communication: ['#7a1d47', '#c2416f', '#f9a8d4', '#fce7f3'],
  health: ['#04535a', '#0f9488', '#5eead4', '#ccfbf1'],
  mindset: ['#3b1f78', '#7044d1', '#c4b5fd', '#ede9fe'],
  sales: ['#7a2e0b', '#c75a12', '#fdba74', '#ffedd5'],
  history: ['#4a2a16', '#8a5a2b', '#e7c39a', '#f5e6d3'],
  skills: ['#0d3561', '#2160c4', '#7cc4ff', '#dbeafe']
};
const ICON = {
  pillars: 'M3 21h18M5 21v-6.5a7 7 0 0 1 14 0V21M12 3.5v4M10.5 21v-3.5a1.5 1.5 0 0 1 3 0V21M2 21V11M2 11l0-2M22 21V11M22 11l0-2',
  health: 'M12 20.5s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.4-7.5 10.4zM7 12h2.6l1.4-2.6 2 5 1.4-2.4H17',
  communication: 'M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM19 9h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v3l-3-3h-4',
  money: 'M12 7.5c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 4.5v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5M4 9.5v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5M4 14.5v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5',
  mindset: 'M9 18h6M10 21.5h4M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.6.5 1 1.2 1 2V17h5.6v-.7c0-.8.4-1.5 1-2A6.5 6.5 0 0 0 12 2.5z',
  sales: 'M3 21h18M5 17l5-5 3.5 3.5L20 9M15 9h5v5',
  history: 'M6 3h11a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6V3zM6 3a3 3 0 0 0-3 3v1h3M10 8h6M10 12h6M10 16h4',
  skills: 'M3 8h18v12H3zM9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M3 13h18M11 13v2h2v-2'
};

function star(cx, cy, r) {
  // আট কোণা তারা (রুবুল হিযব নকশা)
  const pts = [];
  for (let i = 0; i < 16; i++) { const a = Math.PI / 8 * i - Math.PI / 2; const rr = i % 2 ? r * 0.72 : r; pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1)); }
  return `<polygon points="${pts.join(' ')}"/>`;
}
function pattern(seed) {
  const step = 64, off = (seed * 17) % step;
  let s = '';
  for (let y = -step; y < H + step; y += step) for (let x = -step; x < W + step; x += step) {
    s += star(x + off + ((y / step) % 2 ? step / 2 : 0), y + off / 2, 22);
  }
  return `<g fill="none" stroke="#ffffff" stroke-width="1.4" opacity="0.1">${s}</g>`;
}
function cover(c, catName) {
  const [a, b, bar, lab] = PAL[c.category] || PAL.pillars;
  const ang = (c.id * 37) % 60;
  const icon = ICON[c.category] || ICON.pillars;
  // মিহরাব (খিলান) আকৃতির ফ্রেম, ডান দিকে
  const ax = 470, aw = 132, ay = 58, ah = 244;
  const arch = `M${ax} ${ay + ah} V${ay + 66} Q${ax} ${ay} ${ax + aw / 2} ${ay - 6} Q${ax + aw} ${ay} ${ax + aw} ${ay + 66} V${ay + ah} Z`;
  const t = fitTitle(c.title, 380, 3, [36, 32, 29, 26], 700);
  const lh = t.size * 1.3, block = t.lines.length * lh;
  const y0 = Math.max(70, 180 - block / 2) + t.size * 0.9;
  const label = String(catName || '').replace(/[^\u0980-\u09FF\s&,a-zA-Z0-9-]/g, '').replace(/\s+/g, ' ').trim();
  const lw = width(label, 17, 600) + 26;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><linearGradient id="g" gradientTransform="rotate(${ang} .5 .5)"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#g)"/>
${pattern(c.id)}
<circle cx="${ax + aw / 2}" cy="${ay + ah / 2}" r="150" fill="#ffffff" opacity="0.05"/>
<path d="${arch}" fill="#ffffff" fill-opacity="0.13" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2"/>
<g transform="translate(${ax + aw / 2 - 42} ${ay + ah / 2 - 30}) scale(3.5)" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}"/></g>
${textBlock(t.lines, 36, y0, t.size, 700, '#ffffff', 1.3)}
<rect x="36" y="${H - 62}" width="${lw.toFixed(1)}" height="32" rx="16" fill="#ffffff" fill-opacity="0.16"/>
<g fill="${lab}" transform="translate(49 ${H - 40})">${shapeLine(label, 17, 600).d}</g>
<rect y="${H - 6}" width="${W}" height="6" fill="${bar}" opacity="0.85"/>
</svg>`;
}

const tmp = '/tmp/gic-covers';
fs.mkdirSync(tmp, { recursive: true });
for (const c of ctx.__d) {
  const png = new Resvg(cover(c, ctx.__k[c.category]), { font: { loadSystemFonts: false } }).render().asPng();
  fs.writeFileSync(`${tmp}/${c.id}.png`, png);
}
execFileSync('python3', ['-c', `
import glob,os
from PIL import Image
for f in glob.glob('${tmp}/*.png'):
    i=os.path.basename(f)[:-4]
    Image.open(f).convert('RGB').save('${root}images/courses/'+i+'.webp','WEBP',quality=78,method=6)
`]);
console.log('covers:', ctx.__d.length);
