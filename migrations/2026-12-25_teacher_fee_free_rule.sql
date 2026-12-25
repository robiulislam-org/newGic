-- নতুন শিক্ষকের ফ্রি সময়: যে মাসে যোগ দিয়েছেন সেই মাসের বাকি দিন + পুরো ৩ মাস ফ্রি।
-- প্রথম ফির দিন = যোগদানের মাসের ৪ মাস পরের ১ তারিখ (বাংলাদেশ সময়)।
-- শুধু teacher_dashboard ফাংশনের একটা লাইন বদলায়; কোনো সারি (row) বদলায় না।
-- যাঁদের fee_free_until আগে থেকেই আছে (এখনকার ১২ জন, ২০২৭-০৩-০১), তাঁদের তারিখ যেমন আছে তেমনই থাকে।
--
-- আগের লাইন:  v_free := coalesce(t.fee_free_until, (t.created_at + interval '3 months')::date);
-- নতুন লাইন:  v_free := coalesce(t.fee_free_until, (date_trunc('month', t.created_at at time zone 'Asia/Dhaka') + interval '4 months')::date);
--
-- ফিরিয়ে নিতে: নিচের DO ব্লকে old আর new অদলবদল করে আবার চালান।
DO $mig$
DECLARE
  def text;
  old_line text := $o$v_free := coalesce(t.fee_free_until, (t.created_at + interval '3 months')::date);$o$;
  new_line text := $n$v_free := coalesce(t.fee_free_until, (date_trunc('month', t.created_at at time zone 'Asia/Dhaka') + interval '4 months')::date);$n$;
BEGIN
  SELECT pg_get_functiondef('public.teacher_dashboard(text)'::regprocedure) INTO def;
  IF position(old_line in def) = 0 THEN
    RAISE EXCEPTION 'teacher_dashboard: expected line not found, nothing changed';
  END IF;
  EXECUTE replace(def, old_line, new_line);
END
$mig$;
