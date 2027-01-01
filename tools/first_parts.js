// ৫ পার্টের প্রিমিয়াম কোর্সের খোলা প্রথম পার্টে বাড়তি অংশ: কল্পিত উদাহরণ, নিজেকে যাচাই, সামনে যা আছে।
// লেখা first-parts.json-এ: { "<id>": [গল্পের নাম, গল্প, [৩টা প্রশ্ন]] }। আগের লেখা, আয়াত-হাদিস, কুইজ বদলায় না।
// build_courses.js এটা নিজে থেকেই বসায়। শুধু এই অংশ বদলালে: node tools/first_parts.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const START = '<!--fp-->', END = '<!--/fp-->';
const wrap = h => START + h + END + '\n';
function apply(courses) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'first-parts.json'), 'utf8'));
  let n = 0;
  for (const c of courses) {
    const d = data[c.id];
    if (!d || !c.chapters || !c.chapters[0] || !c.chapters[0].content) continue;
    const [name, story, checks] = d;
    let h = c.chapters[0].content.replace(/<!--fp-->[\s\S]*?<!--\/fp-->\n?/g, '');
    const put = (mark, block) => { const i = h.indexOf(mark); h = i < 0 ? h + '\n' + wrap(block) : h.slice(0, i) + wrap(block) + h.slice(i); };
    put('<p class="ls-key">', `<h4>${esc(name)}</h4>\n<p class="fp-story">${esc(story)}</p>\n<p class="ls-s">চরিত্র আর ঘটনা কল্পিত, বোঝার সুবিধার জন্য।</p>`);
    put('<div class="ls-task">', `<h4>নিজেকে তিনটা প্রশ্ন</h4>\n<p>উত্তরগুলো শুধু আপনার জন্য। মনে মনে নয়, এক লাইন করে লিখে ফেলুন।</p>\n<ol class="ls-steps">${checks.map(q => `<li><div>${esc(q)}</div></li>`).join('')}</ol>`);
    const next = c.chapters.slice(1).map(x => String(x.title).replace(/^পার্ট\s+\S+\s+—\s+/, ''));
    put('<div class="ls-refs">', `<h4>এই কোর্সে সামনে যা আছে</h4>\n<ul>${next.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`);
    c.chapters[0].content = h; n++;
  }
  return n;
}
module.exports = { apply };
if (require.main === module) {
  const f = path.join(ROOT, 'courses-public.js');
  const js = fs.readFileSync(f, 'utf8');
  const at = js.indexOf('const miniCoursesData = ');
  const ctx = {};
  new Function('ctx', js + '\nctx.c = miniCoursesData;')(ctx);
  if (js.slice(0, at) + `const miniCoursesData = ${JSON.stringify(ctx.c)};\n` !== js) { console.error('ফাইলের গঠন মিলছে না, কিছু বদলানো হয়নি'); process.exit(1); }
  const sp = require('./split_first.js');
  sp.join(ctx.c);
  const n = apply(ctx.c);
  sp.split(ctx.c);
  fs.writeFileSync(f, js.slice(0, at) + `const miniCoursesData = ${JSON.stringify(ctx.c)};\n`);
  console.log('প্রথম পার্ট সাজানো হলো:', n);
}
