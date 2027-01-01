// GIC কোর্স বিল্ডার
// courses-data.js (মূল কোর্স, ওয়েবসাইটে প্রকাশ হয় না) থেকে তৈরি করে:
//   1) courses-public.js  — ফ্রি কোর্স পুরো, পেইড কোর্সের শুধু প্রথম পার্ট (প্রিভিউ) + বাকি পার্টের শিরোনাম
//   2) পেইড কোর্সের বাকি পার্টের SQL — শুধু Supabase-এ Run করার জন্য, গিটহাবে রাখা হয় না
// ব্যবহার: node tools/build_courses.js <sql-output-folder>
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT_SQL = process.argv[2];
if (!OUT_SQL) { console.error('usage: node tools/build_courses.js <sql-output-folder>'); process.exit(1); }

// মূল কোর্সের ফাইল এখন গিটহাবে থাকে না (পেইড লেখা গোপন রাখতে): private/courses-data.js-এ রাখুন
const MAIN = [path.join(ROOT, 'private', 'courses-data.js'), path.join(ROOT, 'courses-data.js')].find(f => fs.existsSync(f));
if (!MAIN) { console.error('courses-data.js পাওয়া যায়নি: private/ ফোল্ডারে রাখুন'); process.exit(1); }
let src = fs.readFileSync(MAIN, 'utf8');
// private/ ফোল্ডারের কোর্স (গিটহাবে থাকে না — পেইড কোর্সের লেখা গোপন রাখতে)
const PRIV = path.join(ROOT, 'private');
if (fs.existsSync(PRIV)) for (const f of fs.readdirSync(PRIV).filter(f => f.endsWith('.js') && f !== 'courses-data.js').sort()) src += '\n' + fs.readFileSync(path.join(PRIV, f), 'utf8');
const ctx = {};
new Function('ctx', src + '\nctx.cats = categoriesData; ctx.courses = miniCoursesData;')(ctx);
// নতুন লেখা (v2): courses-v2/course-<id>.json থাকলে সেই কোর্সের পাঠগুলো বদলে দেয় (মূল লেখা courses-data.js-এ অপরিবর্তিত থাকে)
// ফ্রি কোর্সের নতুন লেখা courses-v2/-এ (গিটহাবে থাকে); পেইড কোর্সের নতুন লেখা private/courses-v2/-এ (গিটহাবে থাকে না)
const V2_DIRS = [path.join(ROOT, 'courses-v2'), path.join(ROOT, 'private', 'courses-v2')].filter(d => fs.existsSync(d));
for (const [V2, f] of V2_DIRS.flatMap(d => fs.readdirSync(d).filter(f => /^course-\d+\.json$/.test(f)).map(f => [d, f]))) {
  const v = JSON.parse(fs.readFileSync(path.join(V2, f), 'utf8'));
  const c = ctx.courses.find(x => x.id === v.id);
  if (c && Array.isArray(v.chapters) && v.chapters.length) { c.chapters = v.chapters; c.v2 = true; if (v.meta) Object.assign(c, v.meta); if (v.meta && v.meta.tagline) c.__ownLine = true; if (v.split) c.split = true; console.log('v2 applied: course', v.id); }
  else if (!c && Array.isArray(v.chapters) && v.chapters.length) {
    // মূল ফাইলে নেই, শুধু সাইটে আছে (যেমন ১০৬-১০৮): আগের courses-public.js থেকে নাম-বিবরণ নিয়ে নতুন লেখা বসানো
    const prevPath = path.join(ROOT, 'courses-public.js');
    if (fs.existsSync(prevPath)) {
      const prev = {};
      new Function('ctx', fs.readFileSync(prevPath, 'utf8') + '\nctx.courses = miniCoursesData;')(prev);
      const pc = prev.courses.find(x => x.id === v.id);
      if (pc) { ctx.courses.push(Object.assign({}, pc, v.meta || {}, { chapters: v.chapters, v2: true }, v.meta && v.meta.tagline ? { __ownLine: true } : {})); console.log('v2 applied (site-only course): course', v.id); }
    }
  }
}

// কোর্সের পরিচয় লাইন আর খোলা পাতার ঠিকানা (/courses/<slug>-<id>): course-seo.json থেকে।
// v2 ফাইলের meta.tagline দেওয়া থাকলে সেটাই থাকে।
require('./course_seo.js').apply(ctx.courses);
// ৫ পার্টের কোর্সের খোলা প্রথম পার্টে উদাহরণ, নিজেকে যাচাই আর সামনের পার্টের তালিকা: first-parts.json থেকে
require('./first_parts.js').apply(ctx.courses);

// ── নীতিমালা ────────────────────────────────────────────────
// ফ্রি: নামাজ ও কুরআন শিক্ষার মৌলিক কোর্স
const FREE = [1, 2, 3, 4, 5, 24, 45, 54];
// সরিয়ে রাখা (মোছা নয়): ডুপ্লিকেট এবং বিশেষজ্ঞ যাচাই ছাড়া বিক্রি ঝুঁকিপূর্ণ স্বাস্থ্য/আর্থিক পরামর্শ
const HIDDEN = [22, 30, 33, 39, 41, 42, 53, 60, 61, 63, 70, 72, 73, 81];
// অন্য কোর্সে মিলিয়ে দেওয়া (Dec 2026, তাঁর সিদ্ধান্তে): পুরোনো কোর্স তালিকায় থাকে না, পুরোনো লিংক নতুন কোর্সে যায়।
// লেখা মোছা হয় না: মূল ফাইল আর ডেটাবেসে আগের মতোই থাকে, তাই চাইলে ফিরিয়ে আনা যায়।
const MOVED = { 22: 15, 53: 25, 50: 106, 66: 97, 105: 7, 11: 7, 64: 108, 60: 79, 39: 30, 58: 98, 78: 12, 56: 67 };
// বাদ দেওয়া (তালিকা থেকে সরানো, লেখা রাখা আছে)
const REMOVED = [72];
for (const id of [...Object.keys(MOVED).map(Number), ...REMOVED]) if (!HIDDEN.includes(id)) HIDDEN.push(id);
// বিশেষ প্রিমিয়াম: ওয়ার্কবুক, বাস্তব গল্প, বেশি অনুশীলন আর সোনালি সনদসহ
const PREMIUM = [109, 79, 106, 108];
const PREMIUM_PRICE = 99;
const OFFER_PRICE = 49;           // ৫ পার্টের কোর্স (শিক্ষার্থীরা যেন সহজে কিনতে পারে)
const OFFER_PRICE_BIG = 49;       // ৫ পার্টের বেশি
const BUNDLE = { id: 0, title: 'সব প্রিমিয়াম কোর্স (বান্ডেল)', price: 500, offer: 500 };
const OFFER_ENDS = '2027-01-17T23:59:59+06:00';
// আসল দাম আর অফারের দাম একই: কোনো বানানো "আগের দাম" দেখানো হয় না
const regularPrice = c => (c.chapters.length > 5 ? OFFER_PRICE_BIG : OFFER_PRICE);

const catalog = { offerEnds: OFFER_ENDS, courses: {}, bundle: BUNDLE, moved: MOVED };
const publicCourses = [];
const paidRows = [];

for (const c of ctx.courses) {
  if (HIDDEN.includes(c.id)) continue;
  if (FREE.includes(c.id)) {
    catalog.courses[c.id] = { access: 'free' };
    if (c.split) {
      // বড় ফ্রি কোর্স (v2 ফাইলে split: true): প্রতি পার্টের লেখা course-parts/<id>/<n>.json-এ, পার্ট খুললে নামে
      const dir = path.join(ROOT, 'course-parts', String(c.id));
      fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      const { split, ...meta } = c;
      publicCourses.push(Object.assign(meta, { chapters: c.chapters.map((ch, i) => {
        const body = JSON.stringify({ funFact: ch.funFact || '', content: ch.content });
        fs.writeFileSync(path.join(dir, (i + 1) + '.json'), body);
        const v = require('crypto').createHash('md5').update(body).digest('hex').slice(0, 8);
        return { title: ch.title, teaser: ch.teaser || '', funFact: '', content: '', quiz: ch.quiz, src: `/course-parts/${c.id}/${i + 1}.json?v=${v}` };
      }) }));
    } else publicCourses.push(c);
    continue;
  }
  catalog.courses[c.id] = PREMIUM.includes(c.id)
    ? { access: 'paid', price: PREMIUM_PRICE, offer: PREMIUM_PRICE, premium: true }
    : { access: 'paid', price: regularPrice(c), offer: c.chapters.length > 5 ? OFFER_PRICE_BIG : OFFER_PRICE };
  const pub = Object.assign({}, c, {
    chapters: c.chapters.map((ch, i) => {
      if (i === 0) return ch; // প্রথম পার্ট ফ্রি প্রিভিউ
      paidRows.push({ course_id: c.id, idx: i, data: ch });
      return { title: ch.title, teaser: ch.teaser || '', funFact: '', content: '', quiz: null, locked: true };
    })
  });
  publicCourses.push(pub);
}

// মূল ফাইলে নেই কিন্তু সাইটে আছে এমন কোর্স (যেমন ১০৬-১০৮, যাদের পেইড লেখা শুধু ডাটাবেসে):
// আগের courses-public.js থেকে যেমন ছিল তেমন রেখে দেওয়া হয়, যেন বিল্ডে হারিয়ে না যায়
{
  const prevPath = path.join(ROOT, 'courses-public.js');
  if (fs.existsSync(prevPath)) {
    const prev = {};
    new Function('ctx', fs.readFileSync(prevPath, 'utf8') + '\nctx.courses = miniCoursesData; ctx.cat = GIC_CATALOG; ctx.cats = categoriesData;')(prev);
    for (const k in prev.cats) if (!(k in ctx.cats)) ctx.cats[k] = prev.cats[k];
    const have = new Set(publicCourses.map(c => c.id));
    for (const c of prev.courses) {
      if (have.has(c.id) || HIDDEN.includes(c.id)) continue;
      publicCourses.push(c);
      catalog.courses[c.id] = prev.cat.courses[c.id];
      console.log('kept from previous courses-public.js: course', c.id);
    }
    // ক্রম আগের মতোই থাকে
    const pos = new Map(prev.courses.map((c, i) => [c.id, i]));
    const at = c => pos.has(c.id) ? pos.get(c.id) : 1e6 + publicCourses.indexOf(c);
    publicCourses.sort((a, b) => at(a) - at(b));
  }
}

// কুইজের সঠিক উত্তর ব্রাউজারে পাঠানো হয় না: সার্ভার (gic_quiz_keys) মিলিয়ে জানায় সঠিক না ভুল
const noKey = ch => (ch && ch.quiz && 'correct' in ch.quiz) ? Object.assign({}, ch, { quiz: Object.assign({}, ch.quiz, { correct: undefined }) }) : ch;
// প্রথম পার্টের লেখা আলাদা ফাইলে: হোম পেজ হালকা থাকে
require('./split_first.js').split(publicCourses);
const publicOut = publicCourses.map(c => Object.assign({}, c, { chapters: c.chapters.map(noKey) }));
const header = `/* GIC কোর্স (স্বয়ংক্রিয়ভাবে তৈরি — tools/build_courses.js) — সরাসরি এডিট করবেন না */\n`;
const js = header +
  `const categoriesData = ${JSON.stringify(ctx.cats, null, 1)};\n` +
  `const GIC_CATALOG = ${JSON.stringify(catalog)};\n` +
  `const miniCoursesData = ${JSON.stringify(publicOut)};\n`;
fs.writeFileSync(path.join(ROOT, 'courses-public.js'), js);

// SQL — কয়েকটা ছোট ফাইলে ভাগ করা (SQL Editor-এ সহজে পেস্ট করার জন্য)
fs.mkdirSync(OUT_SQL, { recursive: true });
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const CHUNK = 400 * 1024;
let part = 1, buf = '', files = [];
const flush = () => {
  if (!buf) return;
  const name = `gic_course_content_part${part}.sql`;
  fs.writeFileSync(path.join(OUT_SQL, name),
    `-- GIC পেইড কোর্সের লেখা — অংশ ${part}\n-- আগে gic_courses_setup.sql Run করুন, তারপর অংশগুলো একে একে Run করুন।\nBEGIN;\n` + buf + 'COMMIT;\nSELECT \'অংশ ' + part + ' সম্পন্ন ✅\' AS result;\n');
  files.push(name); part++; buf = '';
};
for (const r of paidRows) {
  buf += `INSERT INTO public.gic_course_content (course_id, chapter_index, data) VALUES (${r.course_id}, ${r.idx}, ${q(JSON.stringify(r.data))}::jsonb) ON CONFLICT (course_id, chapter_index) DO UPDATE SET data = EXCLUDED.data;\n`;
  if (Buffer.byteLength(buf) > CHUNK) flush();
}
flush();

// কুইজের সঠিক উত্তর (ইলম পয়েন্টের জন্য) — সার্ভারে থাকে, গিটহাবে নয়
const keyRows = [];
for (const c of ctx.courses) {
  if (HIDDEN.includes(c.id)) continue;
  c.chapters.forEach((ch, i) => { if (ch.quiz && Number.isInteger(ch.quiz.correct)) keyRows.push(`(${c.id}, ${i}, ${ch.quiz.correct})`); });
}
fs.writeFileSync(path.join(OUT_SQL, 'gic_quiz_keys.sql'),
  `-- GIC কুইজের উত্তর (ইলম পয়েন্টের জন্য) — gic_rewards_setup.sql এর পরে Run করুন\nBEGIN;\nINSERT INTO public.gic_quiz_keys (course_id, chapter_index, correct) VALUES\n  ${keyRows.join(',\n  ')}\nON CONFLICT (course_id, chapter_index) DO UPDATE SET correct = EXCLUDED.correct;\nCOMMIT;\nSELECT 'কুইজের উত্তর সেভ হয়েছে ✅' AS result, ${keyRows.length} AS quizzes;\n`);
console.log('quiz keys:', keyRows.length);

// কোর্সের দামের তালিকা (লেখা নয়) — gic_courses_setup.sql এর শেষে যোগ হয়
const priceRows = Object.entries(catalog.courses).filter(([, v]) => v.access === 'paid')
  .map(([id, v]) => `(${id}, ${q((ctx.courses.find(c => c.id === +id) || publicCourses.find(c => c.id === +id)).title)}, ${v.price}, ${v.offer})`)
  .concat([`(${BUNDLE.id}, ${q(BUNDLE.title)}, ${BUNDLE.price}, ${BUNDLE.offer})`]).join(',\n  ');
const setupPath = path.join(ROOT, 'gic_courses_setup.sql');
let setup = fs.readFileSync(setupPath, 'utf8');
setup = setup.replace(/-- @@PRICES_START@@[\s\S]*-- @@PRICES_END@@/,
  `-- @@PRICES_START@@\nINSERT INTO public.gic_course_catalog (course_id, title, regular_price, offer_price) VALUES\n  ${priceRows}\nON CONFLICT (course_id) DO UPDATE SET title = EXCLUDED.title, regular_price = EXCLUDED.regular_price, offer_price = EXCLUDED.offer_price;\n-- @@PRICES_END@@`);
fs.writeFileSync(setupPath, setup);

const sz = f => (fs.statSync(f).size / 1024).toFixed(0) + ' KB';
console.log('public courses:', publicCourses.length, '(free', FREE.length, ', paid', publicCourses.length - FREE.length, ', hidden', HIDDEN.length, ')');
console.log('courses-public.js:', sz(path.join(ROOT, 'courses-public.js')));
console.log('paid chapters in SQL:', paidRows.length, 'files:', files.map(f => f + ' ' + sz(path.join(OUT_SQL, f))).join(', '));
