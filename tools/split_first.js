// কোর্সের প্রথম পার্টের লেখা আলাদা ফাইলে (course-parts/<id>/1.json), পার্ট খুললে তবেই নামে: হোম পেজ হালকা থাকে।
// courses-public.js-এ থাকে শুধু শিরোনাম, কুইজ আর ফাইলের ঠিকানা (src)।
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = path.join(__dirname, '..', 'course-parts');
const file = c => path.join(DIR, String(c.id), '1.json');
function split(courses) {
  let n = 0;
  for (const c of courses) {
    const ch = c.chapters && c.chapters[0];
    if (!ch || !ch.content) continue;
    const body = JSON.stringify({ funFact: ch.funFact || '', content: ch.content });
    fs.mkdirSync(path.dirname(file(c)), { recursive: true });
    fs.writeFileSync(file(c), body);
    const v = crypto.createHash('md5').update(body).digest('hex').slice(0, 8);
    c.chapters[0] = Object.assign({}, ch, { funFact: '', content: '', src: `/course-parts/${c.id}/1.json?v=${v}` });
    n++;
  }
  return n;
}
// আলাদা ফাইল থেকে লেখা আবার জুড়ে দেওয়া (first_parts.js-এর জন্য)
function join(courses) {
  for (const c of courses) {
    const ch = c.chapters && c.chapters[0];
    if (!ch || ch.content || !ch.src) continue;
    c.chapters[0] = Object.assign({}, ch, JSON.parse(fs.readFileSync(file(c), 'utf8')));
  }
}
module.exports = { split, join };
