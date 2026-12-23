// Global Islamic Care — শেয়ারের প্রিভিউ ছবি (১২০০×৬৩০ PNG)
// বাংলা লেখা ঠিকভাবে জোড়া লাগাতে HarfBuzz দিয়ে আকার বানিয়ে SVG পাথ করা হয়, তারপর resvg দিয়ে PNG।
import * as hb from 'harfbuzzjs';
import { Resvg } from '@resvg/resvg-js';
import fs from 'fs';

const here = (f) => new URL(f, import.meta.url);
const FONT = new hb.Font(new hb.Face(new hb.Blob(fs.readFileSync(here('./NotoSansBengali.ttf')))));
const UPEM = FONT.face.upem;
const LOGO = 'data:image/jpeg;base64,' + fs.readFileSync(here('./logo.jpg')).toString('base64');

export const W = 1200, H = 630;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// একটি লাইনের আকার (প্রস্থ ও পাথ)
function shapeLine(text, size, wght) {
  FONT.setVariations([new hb.Variation('wght', wght)]);
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(FONT, buf);
  const s = size / UPEM;
  let x = 0, d = '';
  for (const g of buf.getGlyphInfosAndPositions()) {
    const p = FONT.glyphToPath(g.codepoint);
    if (p) d += `<path transform="translate(${((x + (g.xOffset || 0)) * s).toFixed(1)} ${(-(g.yOffset || 0) * s).toFixed(1)}) scale(${s.toFixed(5)} ${(-s).toFixed(5)})" d="${p}"/>`;
    x += g.xAdvance || 0;
  }
  return { d, w: x * s };
}
const width = (t, size, wght) => shapeLine(t, size, wght).w;

// শব্দ ধরে লাইন ভাগ; বেশি হলে শেষে "…"
function wrap(text, size, wght, maxW, maxLines) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (!cur || width(t, size, wght) <= maxW) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  const cut = (l) => { let t = l; while (t.length > 1 && width(t + '…', size, wght) > maxW) t = t.slice(0, -1); return t + '…'; };
  const out = lines.slice(0, maxLines).map((l) => (width(l, size, wght) > maxW ? cut(l) : l));
  if (lines.length > maxLines) {
    let last = lines[maxLines - 1];
    while (last.includes(' ') && width(last + '…', size, wght) > maxW) last = last.slice(0, last.lastIndexOf(' '));
    out[maxLines - 1] = width(last + '…', size, wght) > maxW ? cut(last) : last + '…';
  }
  return out;
}

// বড় শিরোনাম: জায়গায় না আঁটলে ফন্ট ছোট হয়
function fitTitle(text, maxW, maxLines, sizes, wght) {
  for (const s of sizes) {
    const ls = wrap(text, s, wght, maxW, maxLines);
    if (!ls.some((l) => l.endsWith('…'))) return { size: s, lines: ls };
  }
  const s = sizes[sizes.length - 1];
  return { size: s, lines: wrap(text, s, wght, maxW, maxLines) };
}

function textBlock(lines, x, y, size, wght, fill, lh) {
  return lines.map((l, i) => `<g fill="${fill}" transform="translate(${x} ${(y + i * size * lh).toFixed(1)})">${shapeLine(l, size, wght).d}</g>`).join('');
}

function pill(text, x, y, size, bg, fg) {
  const w = width(text, size, 600) + size * 1.4, h = size * 1.9;
  return { w, svg: `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(h / 2).toFixed(1)}" fill="${bg}"/>` +
    `<g fill="${fg}" transform="translate(${(x + size * 0.7).toFixed(1)} ${(y + h * 0.68).toFixed(1)})">${shapeLine(text, size, 600).d}</g>` };
}

function frame(inner, accent) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a2a5e"/><stop offset="1" stop-color="#1a5f9e"/></linearGradient>
  <clipPath id="logoClip"><rect x="64" y="52" width="64" height="64" rx="16"/></clipPath>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<circle cx="1110" cy="-40" r="260" fill="#ffffff" opacity="0.05"/>
<circle cx="1180" cy="640" r="220" fill="#ffffff" opacity="0.04"/>
<circle cx="-60" cy="600" r="180" fill="#ffffff" opacity="0.035"/>
<rect x="0" y="${H - 10}" width="${W}" height="10" fill="${accent || '#7cc4ff'}"/>
<image x="64" y="52" width="64" height="64" clip-path="url(#logoClip)" href="${LOGO}" xlink:href="${LOGO}"/>
<g fill="#ffffff" transform="translate(146 95)">${shapeLine('Global Islamic Care', 30, 700).d}</g>
${inner}
</svg>`;
}

const domain = (path) => `<g fill="#bfdbfe" transform="translate(64 572)">${shapeLine('globalislamiccare.com' + (path || ''), 24, 500).d}</g>`;

// ছবিকে গোল করে বসানো; ছবি না থাকলে নামের প্রথম অক্ষর
function avatar(photo, name, cx, cy, r) {
  const ring = `<circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="#ffffff" opacity="0.95"/><circle cx="${cx}" cy="${cy}" r="${r + 22}" fill="none" stroke="#7cc4ff" stroke-width="3" opacity="0.6"/>`;
  if (photo) {
    return ring + `<clipPath id="av"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>` +
      `<image x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMin slice" clip-path="url(#av)" href="${photo}" xlink:href="${photo}"/>`;
  }
  const words = String(name || 'G').replace(/[,:.]/g, ' ').trim().split(/\s+/);
  const first = firstCluster(words[words.length - 1] || 'G');
  const sz = r * 0.85, l = shapeLine(first, sz, 700);
  return ring + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#1a5f9e"/><g fill="#ffffff" transform="translate(${(cx - l.w / 2).toFixed(1)} ${(cy + sz * 0.34).toFixed(1)})">${l.d}</g>`;
}
function firstCluster(word) {
  FONT.setVariations([new hb.Variation('wght', 700)]);
  const buf = new hb.Buffer(); buf.addText(word); buf.guessSegmentProperties(); hb.shape(FONT, buf);
  const info = buf.getGlyphInfos();
  const next = info.find((g) => g.cluster > 0);
  return Array.from(word).length ? word.slice(0, next ? next.cluster : word.length) : 'G';
}

function bookIcon(cx, cy, color) {
  return `<g transform="translate(${cx - 120} ${cy - 120})">
  <circle cx="120" cy="120" r="150" fill="#ffffff" opacity="0.08"/>
  <circle cx="120" cy="120" r="118" fill="#ffffff" opacity="0.95"/>
  <path d="M52 78 Q90 64 118 84 L118 176 Q90 158 52 170 Z" fill="${color}"/>
  <path d="M188 78 Q150 64 122 84 L122 176 Q150 158 188 170 Z" fill="${color}" opacity="0.8"/>
  <path d="M60 96 Q88 88 110 100 M60 116 Q88 108 110 120 M60 136 Q88 128 110 140" stroke="#ffffff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.85"/>
</g>`;
}

const bnNum = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

export function teacherCard({ name, designation, photo, path, verified }) {
  const tx = 64, maxW = 640;
  const t = fitTitle(name || 'ইসলামিক শিক্ষক', maxW, 2, [66, 58, 50, 44], 700);
  const des = wrap(designation || 'ইসলামিক শিক্ষক', 32, 500, maxW, 2);
  const hTitle = t.lines.length * t.size * 1.3, hDes = des.length * 32 * 1.4, hPill = 46;
  const total = hTitle + hDes + 18 + hPill;
  let y = Math.max(150, 340 - total / 2) + t.size * 0.95;
  let s = textBlock(t.lines, tx, y, t.size, 700, '#ffffff', 1.3);
  y += (t.lines.length - 1) * t.size * 1.3 + t.size * 0.35 + 32 * 1.15 + 12;
  s += textBlock(des, tx, y, 32, 500, '#dbeafe', 1.4);
  y += (des.length - 1) * 32 * 1.4 + 32;
  const p1 = pill(verified === false ? 'Global Islamic Care শিক্ষক' : 'যাচাইকৃত শিক্ষক', tx, y, 24, '#ffffff', '#0a2a5e');
  const p2 = pill('অনলাইন ও বাসায়', tx + p1.w + 14, y, 24, 'rgba(255,255,255,0.16)', '#ffffff');
  s += p1.svg + p2.svg;
  return frame(s + avatar(photo, name, 930, 330, 190) + domain(path));
}

export function courseCard({ title, tagline, parts, duration, paid, kind, color, path }) {
  const tx = 64, maxW = 700;
  const label = kind === 'done' ? 'কোর্সটি শেষ করেছি, আলহামদুলিল্লাহ' : kind === 'quiz' ? 'কুইজে সঠিক উত্তর দিয়েছি' : (paid ? 'প্রিমিয়াম কোর্স' : 'ফ্রি কোর্স');
  const t = fitTitle(title || 'ইসলামিক কোর্স', maxW, 2, [62, 54, 48], 700);
  if (t.lines.some((l) => l.endsWith('…'))) Object.assign(t, fitTitle(title, maxW, 3, [44, 40], 700));
  const sub = kind === 'quiz' ? 'আপনি কি পারবেন? প্রথম পার্ট ফ্রি পড়ে দেখুন।'
    : kind === 'done' ? 'আপনিও পড়ুন: সহজ ভাষায় ছোট ছোট পাঠ, শেষে সার্টিফিকেট।'
    : (tagline || 'সহজ ভাষায় ছোট ছোট পাঠ, প্রতিটি পার্টে কুইজ, শেষে সার্টিফিকেট।');
  const sl = wrap(sub, 28, 500, maxW, 2);
  const meta = [parts ? bnNum(parts) + ' পার্ট' : '', duration || '', 'কুইজ ও সার্টিফিকেট'].filter(Boolean).join('  ·  ');
  const hTitle = t.lines.length * t.size * 1.3, hSub = sl.length * 28 * 1.45;
  const total = 46 + 26 + hTitle + hSub + 14 + 30;
  let y = Math.max(140, 330 - total / 2);
  let s = pill(label, tx, y, 24, kind ? '#fde68a' : '#ffffff', '#0a2a5e').svg;
  y += 46 + 26 + t.size * 0.95;
  s += textBlock(t.lines, tx, y, t.size, 700, '#ffffff', 1.3);
  y += (t.lines.length - 1) * t.size * 1.3 + t.size * 0.35 + 28 * 1.15 + 14;
  s += textBlock(sl, tx, y, 28, 500, '#dbeafe', 1.45);
  y += (sl.length - 1) * 28 * 1.45 + 46;
  if (y < 535) s += textBlock([meta], tx, y, 24, 600, '#93c5fd', 1);
  return frame(s + bookIcon(980, 320, color || '#1a5f9e') + domain(path), color);
}

export function inviteCard({ name, photo, path }) {
  const tx = 64, maxW = 640;
  let s = pill('শিক্ষকদের জন্য আমন্ত্রণ', tx, 156, 24, '#fde68a', '#0a2a5e').svg;
  const t = fitTitle('Global Islamic Care-এ শিক্ষক হিসেবে যোগ দিন', maxW, 2, [58, 52, 46], 700);
  s += textBlock(t.lines, tx, 270, t.size, 700, '#ffffff', 1.3);
  let y = 270 + t.lines.length * t.size * 1.3;
  const by = wrap((name ? name + ' আপনাকে আমন্ত্রণ জানিয়েছেন। ' : '') + 'যাচাইকৃত মুসলিম শিক্ষকদের প্ল্যাটফর্মে নিজের প্রোফাইল খুলুন।', 28, 500, maxW, 3);
  s += textBlock(by, tx, y, 28, 500, '#dbeafe', 1.45);
  return frame(s + avatar(photo, name, 930, 330, 180) + domain(path));
}

export function siteCard() {
  let s = `<clipPath id="bigLogo"><rect x="840" y="150" width="280" height="280" rx="56"/></clipPath><rect x="828" y="138" width="304" height="304" rx="66" fill="#ffffff" opacity="0.15"/>` +
    `<image x="840" y="150" width="280" height="280" clip-path="url(#bigLogo)" href="${LOGO}" xlink:href="${LOGO}"/>`;
  const t = fitTitle('বিশ্বস্ত মুসলিম শিক্ষক ও শিক্ষিকা প্ল্যাটফর্ম', 700, 2, [60, 54, 48], 700);
  s += textBlock(t.lines, 64, 250, t.size, 700, '#ffffff', 1.3);
  const y = 250 + t.lines.length * t.size * 1.3;
  s += textBlock(['কুরআন · হাদিস · তাফসীর · মাসলা-মাসায়েল'], 64, y, 32, 500, '#dbeafe', 1);
  s += textBlock(['অনলাইনে ও বাসায় · ফ্রি ইসলামিক কোর্স'], 64, y + 52, 28, 500, '#93c5fd', 1);
  return frame(s + domain(''));
}

export { shapeLine, wrap, fitTitle, textBlock, width };

export function toPng(svg) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: W }, font: { loadSystemFonts: false } }).render().asPng();
}
