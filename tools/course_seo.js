// কোর্সের পরিচয় লাইন (tagline) আর খোলা পাতার ঠিকানা (slug) course-seo.json থেকে বসায়।
// build_courses.js নিজে থেকেই এটা ব্যবহার করে। শুধু course-seo.json বদলালে (পুরো বিল্ড ছাড়া):
//   node tools/course_seo.js && node tools/build_og_courses.js
// নতুন কোর্সে slug না দিলেও চলে: তখন ঠিকানা হয় /courses/<id>।
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SEO = path.join(ROOT, 'course-seo.json');
function apply(courses) {
  const seo = fs.existsSync(SEO) ? JSON.parse(fs.readFileSync(SEO, 'utf8')) : {};
  for (const c of courses) {
    const s = seo[c.id] || {};
    if (s.line && !c.__ownLine) c.tagline = s.line;
    if (s.slug) c.slug = s.slug;
    delete c.__ownLine;
  }
  return courses;
}
module.exports = { apply };
if (require.main === module) {
  const f = path.join(ROOT, 'courses-public.js');
  const src = fs.readFileSync(f, 'utf8');
  const mark = 'const miniCoursesData = ';
  const at = src.indexOf(mark);
  if (at < 0) throw new Error('miniCoursesData পাওয়া যায়নি');
  const json = src.slice(at + mark.length).trim().replace(/;$/, '');
  fs.writeFileSync(f, src.slice(0, at) + mark + JSON.stringify(apply(JSON.parse(json))) + ';\n');
  console.log('course lines applied');
}
