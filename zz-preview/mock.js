// কেবল নমুনা দেখার জন্য: বানানো তথ্য, কোনো সার্ভারে যায় না
(function(){
  const q = new URLSearchParams(location.search), S = q.get('s') || 'live';
  localStorage.setItem('gic_pwa_banner_hidden_until', String(Date.now()+9e9));
  if (S === 'login' || S === 'pin') localStorage.removeItem('gic_teacher_token'); else localStorage.setItem('gic_teacher_token','demo');
  const now = new Date(), ago = d => new Date(now - d*864e5).toISOString();
  const thisMonth = now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-01';
  const prof = { name:'হাফেজ নমুনা শিক্ষক', designation:'হাফেজ ও কোরআন শিক্ষক', photo_url:'', bio:'এটা নমুনা লেখা। আমি ছোটদের ও বড়দের তাজউইদসহ কুরআন পড়াই, ধৈর্য ধরে একদম শুরু থেকে শেখাই।',
    qualifications:['হাফেজে কোরআন','দাওরায়ে হাদিস'], specializations:['নূরানী কায়দা','তাজউইদ','হিফজ'], languages:['বাংলা'], monthly_fee:'১৫০০ টাকা', hourly_rate:'', experience_years:5, demo_video_url:'' };
  let del = S==='deleted' ? ago(2) : null, monthly = null, acc = false, idf = false, reqs = [];
  const ver = () => S==='hidden' ? {success:true,verified:false,id_ok:false,nid_front:idf,nid_back:false,passport:false,certs:0} : S==='ask' ? {success:true,verified:true,id_ok:false,nid_front:idf,nid_back:false,passport:false,certs:1,due_on:'2027-01-12'} : {success:true,verified:true,id_ok:true,nid_front:true,nid_back:true,certs:2};
  const svg = t => 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="380"><rect width="300" height="380" fill="#f4efe0"/><rect x="14" y="14" width="272" height="352" fill="none" stroke="#b08a3c" stroke-width="4"/><text x="150" y="190" font-size="26" text-anchor="middle" fill="#555">'+t+'</text></svg>');
  const F = {
    teacher_login: a => a.p_pin==='111111' ? {success:true,token:'demo',must_change_pin:true} : a.p_pin==='222222' ? {success:true,token:'demo'} : {success:false,message:'মোবাইল নম্বর বা পিন মিলছে না।'},
    gic_teacher_account_status: a => ({status: /0$/.test(a.p_phone) ? 'none' : /1$/.test(a.p_phone) ? 'pending' : 'teacher', applied_at: ago(3)}),
    teacher_change_pin: () => ({success:true,message:'পিন বদলানো হয়েছে।'}),
    teacher_get_profile: () => ({success:true,teacher_id:0,slug:'sample-teacher',profile:prof,pending: S==='busy' ? {changes:{bio:prof.bio,monthly_fee:'২০০০ টাকা'},created_at:ago(1)} : null,last_review:null}),
    teacher_dashboard: () => ({success:true,joined_at:ago(40),deleted_at:del,is_active:!del,is_verified:S!=='hidden',not_accepting:acc,free_until:S==='busy'?ago(70):'2027-03-01T00:00:00+06:00',fees:S==='busy'?[{month:new Date(now.getFullYear(),now.getMonth()-1,2).toISOString(),status:'approved'}]:[],monthly,requests:reqs,views_30:12,contacts_30:3,students_confirmed:1,views_all:20,contacts_all:4,share_visits:5,this_month:thisMonth}),
    teacher_verification: ver,
    teacher_submit_id: () => { idf=true; return ver(); },
    teacher_certificates: () => ({success:true,show_certificates:true,items: S==='hidden'?[]:[{id:1,title:'হিফজ সনদ',status:'approved',visible:true,image:svg('নমুনা সনদ')},{id:2,title:'দাওরা',status:'pending',visible:true,image:svg('নমুনা সনদ')}]}),
    teacher_set_certificate_consent: a => ({success:true,show_certificates:a.p_agree}),
    gic_teacher_course_access: () => ({open:true}),
    teacher_student_requests: () => ({success:true,items: S==='busy'?[{id:1,student_name:'নমুনা শিক্ষার্থী',whatsapp:'01XXXXXXXXX',status:'pending'}]:[]}),
    teacher_report_month: a => { monthly={new_students:a.p_new_students,confirmed:false}; return {success:true}; },
    teacher_set_accepting: a => { acc=!a.p_accepting; return {success:true}; },
    teacher_request: a => { if(a.p_kind==='delete') del=new Date().toISOString(); else reqs=[{kind:a.p_kind,status:'pending'}]; window.__last=a; return {success:true}; },
    gic_course_public_info: () => ({bkash:'01XXXXXXXXX',nagad:'01XXXXXXXXX'}),
    teacher_submit_edit: () => ({success:true,message:'জমা হয়েছে।'}), teacher_set_username: a=>({success:true,slug:a.p_username}), teacher_logout: ()=>({success:true}), teacher_cancel_edit: ()=>({success:true}), teacher_course_feedback: ()=>({success:true,message:'জাযাকাল্লাহু খাইরান, পেয়েছি।'}), teacher_submit_fee: ()=>({success:true}), teacher_create_review_link: ()=>({success:true,key:'demo'}), teacher_add_certificate: ()=>({success:true}), teacher_remove_certificate: ()=>({success:true}), teacher_request_show: ()=>ver()
  };
  window.supabase = { createClient: () => ({ rpc: async (f,a) => { await new Promise(r=>setTimeout(r,120)); return {data: F[f]?F[f](a||{}):null, error: F[f]?null:{message:'no '+f}}; } }) };
})();
