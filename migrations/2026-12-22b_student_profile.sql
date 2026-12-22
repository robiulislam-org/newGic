-- Student profile: name + small photo (2026-12-22, second batch)
-- Adds two columns only. No row deleted, no column removed.
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS display_name text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS photo_data text;
-- (visitors keep seeing only student_id, xp, streak on the leaderboard; the new columns are not granted to them)

-- The signed-in student reads their own profile
CREATE OR REPLACE FUNCTION public.gic_my_profile()
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_email text := public.gic_auth_email(); s public.students%ROWTYPE;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('ok', false, 'reason', 'login'); END IF;
  SELECT * INTO s FROM public.students WHERE lower(email) = v_email ORDER BY id LIMIT 1;
  IF NOT FOUND THEN RETURN json_build_object('ok', false, 'reason', 'not_found'); END IF;
  RETURN json_build_object('ok', true, 'student_id', s.student_id, 'email', s.email,
    'name', coalesce(s.display_name, ''), 'photo', coalesce(s.photo_data, ''));
END $fn$;

-- The signed-in student saves their own name / photo.
-- p_photo: NULL = keep as is, '' = remove, otherwise a small JPEG/WebP made in the browser (at most 100 KB).
CREATE OR REPLACE FUNCTION public.gic_save_my_profile(p_name text, p_photo text DEFAULT NULL)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_email text := public.gic_auth_email(); v_name text := btrim(coalesce(p_name, ''));
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('ok', false, 'message', 'আগে লগইন করুন।'); END IF;
  IF public.gic_student_blocked(v_email) THEN RETURN json_build_object('ok', false, 'message', 'এই অ্যাকাউন্টে পরিবর্তন করা যাচ্ছে না।'); END IF;
  IF length(v_name) < 2 OR length(v_name) > 60 OR v_name ~ '[<>]' THEN
    RETURN json_build_object('ok', false, 'message', 'আপনার নাম ২ থেকে ৬০ অক্ষরের মধ্যে লিখুন।');
  END IF;
  IF p_photo IS NOT NULL AND p_photo <> '' THEN
    IF p_photo !~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$' THEN
      RETURN json_build_object('ok', false, 'message', 'ছবিটি গ্রহণযোগ্য নয়।');
    END IF;
    -- base64 text of a 100 KB file is about 137,000 characters
    IF length(p_photo) > 137000 THEN
      RETURN json_build_object('ok', false, 'message', 'ছবিটি খুব বড়, আবার চেষ্টা করুন।');
    END IF;
  END IF;
  UPDATE public.students
     SET display_name = v_name,
         photo_data = CASE WHEN p_photo IS NULL THEN photo_data WHEN p_photo = '' THEN NULL ELSE p_photo END,
         updated_at = timezone('Asia/Dhaka', now())
   WHERE lower(email) = v_email;
  IF NOT FOUND THEN RETURN json_build_object('ok', false, 'message', 'অ্যাকাউন্ট পাওয়া যায়নি, আবার লগইন করুন।'); END IF;
  RETURN json_build_object('ok', true);
END $fn$;

REVOKE EXECUTE ON FUNCTION public.gic_my_profile() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.gic_save_my_profile(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gic_my_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.gic_save_my_profile(text, text) TO authenticated;

-- Admin (dashboard, behind the admin password): the student list now includes name and photo
CREATE OR REPLACE FUNCTION public.admin_students_v2(pass_code text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  return coalesce((select json_agg(x) from (
    select s.student_id, coalesce(s.email,'') email, coalesce(s.phone,'') phone, coalesce(s.xp,0) xp, s.blocked,
           case when jsonb_typeof(s.completed_chapters) = 'array' then s.completed_chapters else '[]'::jsonb end as completed,
           s.created_at, s.updated_at,
           (select count(*) from public.gic_email_access g where lower(g.email) = lower(s.email) and not g.revoked) as grants,
           coalesce(s.display_name, '') as name, coalesce(s.photo_data, '') as photo
      from public.students s
     where s.phone is null or s.phone <> 'global_mini_courses_data'
     order by s.updated_at desc nulls last limit 2000) x), '[]'::json);
end $fn$;

-- Admin: remove a student's name or photo (for an unsuitable one)
CREATE OR REPLACE FUNCTION public.admin_clear_student_profile(pass_code text, p_student_id text, p_clear_name boolean, p_clear_photo boolean)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  update public.students
     set display_name = case when coalesce(p_clear_name, false) then null else display_name end,
         photo_data   = case when coalesce(p_clear_photo, false) then null else photo_data end
   where student_id = p_student_id;
  return json_build_object('success', found);
end $fn$;

-- ═══ Ilm points: redeem 1000 points for one premium course, automatically ═══
-- No admin step. The points are counted on the server only (quiz answers checked against the
-- hidden key, 40-second reading time, one answer per part). The spend is kept as an approved
-- 'course' row in gic_gift_requests, so gic_points_balance already subtracts it.
CREATE OR REPLACE FUNCTION public.gic_redeem_course(p_course_id integer)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_email text := public.gic_auth_email(); v_title text; v_req bigint; v_grant bigint;
        v_cost constant integer := 1000;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('success', false, 'message', 'আগে Google দিয়ে লগইন করুন।'); END IF;
  -- one redeem at a time per student, so two quick clicks cannot spend the same points twice
  PERFORM pg_advisory_xact_lock(hashtext('gic_points:' || v_email));
  IF public.gic_student_blocked(v_email) THEN
    RETURN json_build_object('success', false, 'message', 'এই অ্যাকাউন্টে পয়েন্ট ব্যবহার বন্ধ আছে। প্রয়োজনে WhatsApp-এ যোগাযোগ করুন।');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.students WHERE lower(email) = v_email) THEN
    RETURN json_build_object('success', false, 'message', 'অ্যাকাউন্ট পাওয়া যায়নি, আবার লগইন করুন।');
  END IF;
  IF p_course_id IS NULL OR p_course_id <= 0 THEN
    RETURN json_build_object('success', false, 'message', 'একটি কোর্স বেছে নিন।');
  END IF;
  SELECT title INTO v_title FROM public.gic_course_catalog WHERE course_id = p_course_id AND coalesce(is_active, true);
  IF v_title IS NULL THEN RETURN json_build_object('success', false, 'message', 'কোর্সটি পাওয়া যায়নি।'); END IF;
  IF EXISTS (SELECT 1 FROM public.gic_email_access WHERE lower(email) = v_email AND course_id IN (p_course_id, 0)
               AND NOT revoked AND (expires_at IS NULL OR expires_at > now()))
     OR EXISTS (SELECT 1 FROM public.gic_course_access WHERE lower(coalesce(email, '')) = v_email AND course_id IN (p_course_id, 0)
               AND NOT revoked) THEN
    RETURN json_build_object('success', false, 'message', 'এই কোর্সটি আপনার জন্য আগে থেকেই খোলা আছে।');
  END IF;
  IF public.gic_points_balance(v_email) < v_cost THEN
    RETURN json_build_object('success', false, 'message', 'প্রিমিয়াম কোর্স নিতে ' || v_cost || ' ইলম পয়েন্ট লাগবে।');
  END IF;
  INSERT INTO public.gic_gift_requests (email, full_name, phone, gift_choice, note, points_cost, status, admin_note, reviewed_at)
  VALUES (v_email, '', '', 'course', 'auto:' || p_course_id, v_cost, 'approved', 'পয়েন্ট দিয়ে খোলা: ' || v_title, now())
  RETURNING id INTO v_req;
  INSERT INTO public.gic_email_access (email, course_id, source, note)
  VALUES (v_email, p_course_id, 'points', 'gift_request:' || v_req)
  RETURNING id INTO v_grant;
  RETURN json_build_object('success', true, 'course_id', p_course_id, 'title', v_title,
    'balance', public.gic_points_balance(v_email),
    'message', 'মাশাআল্লাহ! "' || v_title || '" কোর্সটি আপনার জন্য খুলে গেছে।');
END $fn$;
REVOKE EXECUTE ON FUNCTION public.gic_redeem_course(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gic_redeem_course(integer) TO authenticated;

-- Gift applications (book, cash or a bigger gift) still go to the admin for approval.
-- Same as before, plus: the same lock as above, and a premium course now comes through redeem, not here.
CREATE OR REPLACE FUNCTION public.gic_request_gift(p_name text, p_phone text, p_choice text, p_note text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_email text := public.gic_auth_email(); v_phone text; v_cost integer;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('success', false, 'message', 'আগে Google দিয়ে লগইন করুন।'); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('gic_points:' || v_email));
  IF public.gic_student_blocked(v_email) THEN RETURN json_build_object('success', false, 'message', 'এই অ্যাকাউন্টে পুরস্কারের আবেদন বন্ধ আছে। প্রয়োজনে WhatsApp-এ যোগাযোগ করুন।'); END IF;
  IF EXISTS (SELECT 1 FROM public.gic_gift_requests WHERE email = v_email AND status = 'pending') THEN
    RETURN json_build_object('success', false, 'message', 'আপনার একটি আবেদন যাচাইয়ের অপেক্ষায় আছে।');
  END IF;
  IF p_choice = 'course' THEN
    RETURN json_build_object('success', false, 'message', 'প্রিমিয়াম কোর্স এখন আবেদন ছাড়াই সরাসরি পয়েন্ট দিয়ে নেওয়া যায়।');
  END IF;
  v_cost := CASE p_choice WHEN 'book' THEN 2000 WHEN 'cash' THEN 5000 END;
  IF v_cost IS NULL THEN
    RETURN json_build_object('success', false, 'message', 'পছন্দের পুরস্কার বেছে নিন।');
  END IF;
  IF public.gic_points_balance(v_email) < v_cost THEN
    RETURN json_build_object('success', false, 'message', 'এই পুরস্কারের জন্য ' || v_cost || ' ইলম পয়েন্ট লাগবে।');
  END IF;
  IF p_name IS NULL OR length(btrim(p_name)) < 2 OR length(p_name) > 80 THEN
    RETURN json_build_object('success', false, 'message', 'আপনার পূর্ণ নাম লিখুন।');
  END IF;
  v_phone := regexp_replace(translate(coalesce(p_phone, ''), '০১২৩৪৫৬৭৮৯', '0123456789'), '[^0-9]', '', 'g');
  IF v_phone LIKE '880%' AND length(v_phone) = 13 THEN v_phone := substr(v_phone, 3); END IF;
  IF v_phone !~ '^01[3-9][0-9]{8}$' THEN
    RETURN json_build_object('success', false, 'message', 'সঠিক মোবাইল নম্বর দিন।');
  END IF;
  IF EXISTS (SELECT 1 FROM public.gic_gift_requests WHERE phone = v_phone AND email <> v_email AND status IN ('pending', 'approved')) THEN
    RETURN json_build_object('success', false, 'message', 'এই মোবাইল নম্বর দিয়ে অন্য অ্যাকাউন্ট থেকে আবেদন করা হয়েছে।');
  END IF;
  INSERT INTO public.gic_gift_requests (email, full_name, phone, gift_choice, note, points_cost)
  VALUES (v_email, btrim(p_name), v_phone, p_choice, left(coalesce(p_note, ''), 300), v_cost);
  RETURN json_build_object('success', true,
    'message', 'আবেদন জমা হয়েছে। আমরা আপনার পড়াশোনা যাচাই করে পুরস্কারের সিদ্ধান্ত WhatsApp-এ জানাব, ইনশাআল্লাহ।');
END $fn$;

-- Extra safety: course grants are written only by the functions above and the admin.
-- (Row security already blocks direct access; this removes the unused table rights too.)
REVOKE ALL ON TABLE public.gic_email_access FROM anon, authenticated;
