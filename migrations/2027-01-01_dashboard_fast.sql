-- ড্যাশবোর্ড দ্রুত করা (১ জানুয়ারি ২০২৭)
-- সমস্যা: আবেদনের তালিকার সাথে সব ছবি, NID আর সনদ একসাথে আসত (প্রায় ১৫ MB), তাই ৩ সেকেন্ডের সীমা পেরিয়ে আটকে যেত।
-- সমাধান: তালিকা আসে ছবি ছাড়া, ছবি আর কাগজ আসে শুধু দরকার হলে। পুরোনো ফাংশন আর তথ্য যেমন ছিল তেমনই থাকে।

-- ১) এক ডাকে সব কাজের সংখ্যা আর নতুন আবেদন
CREATE OR REPLACE FUNCTION public.admin_overview(pass_code text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE d0 timestamptz := (date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka')) AT TIME ZONE 'Asia/Dhaka';
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN json_build_object(
    'apps_pending',   (SELECT count(*) FROM teacher_applications WHERE coalesce(status, 'pending') = 'pending'),
    'apps_total',     (SELECT count(*) FROM teacher_applications),
    'apps_max_id',    (SELECT coalesce(max(id), 0) FROM teacher_applications),
    'apps_new',       (SELECT coalesce(json_agg(x), '[]'::json) FROM (
                         SELECT id, name, designation, phone, gender, created_at FROM teacher_applications
                          WHERE coalesce(status, 'pending') = 'pending' ORDER BY created_at DESC LIMIT 8) x),
    'verify_wait',    (SELECT count(*) FROM teachers t WHERE t.deleted_at IS NULL
                          AND NOT (coalesce(t.is_verified, false) AND public.gic_id_due_open(t.id_due_on))
                          AND (public.gic_teacher_papers(t.id) ->> 'id_ok')::boolean),
    'teacher_edits',  (SELECT count(*) FROM gic_teacher_edits WHERE status = 'pending'),
    'teacher_certs',  (SELECT count(*) FROM gic_teacher_certificates WHERE status = 'pending'),
    'teacher_reqs',   (SELECT count(*) FROM gic_teacher_requests WHERE status = 'pending'),
    'fees',           (SELECT count(*) FROM gic_teacher_fees WHERE status = 'pending'),
    'monthly',        (SELECT count(*) FROM gic_teacher_monthly WHERE NOT coalesce(confirmed, false)),
    'orders',         (SELECT count(*) FROM gic_course_orders WHERE status = 'pending'),
    'student_reqs',   (SELECT count(*) FROM gic_student_requests WHERE status IN ('pending', 'teacher_ok')),
    'gifts',          (SELECT count(*) FROM gic_gift_requests WHERE status = 'pending'),
    'course_reviews', (SELECT count(*) FROM course_comments WHERE NOT coalesce(approved, false)),
    'teacher_reviews',(SELECT count(*) FROM teacher_reviews WHERE NOT coalesce(is_approved, false)),
    'feedback',       (SELECT count(*) FROM gic_course_feedback WHERE status = 'new'),
    'bookings',       (SELECT count(*) FROM teacher_bookings WHERE coalesce(status, 'pending') = 'pending'),
    'teachers',       (SELECT count(*) FROM teachers WHERE deleted_at IS NULL),
    'visitors_today', (SELECT count(DISTINCT coalesce(nullif(visitor_id, ''), nullif(device_fingerprint, ''), ip_address))
                         FROM analytics_events WHERE created_at >= d0 AND event_type = 'pageview'),
    'at', now());
END $fn$;

-- ২) আবেদনের হালকা তালিকা: ছবি, NID নম্বর আর কাগজ বাদ, শুধু কোনটা আছে তার চিহ্ন
CREATE OR REPLACE FUNCTION public.admin_applications_list(pass_code text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN coalesce((SELECT json_agg(x) FROM (
    SELECT id, category, name, designation, qualifications, specializations, languages, experience_years, students_taught, bio,
           weekly_schedule, phone, whatsapp_number, email, address, private_notes, status, reviewed_at, approved_teacher_id, created_at,
           gender, monthly_fee, hourly_rate, demo_video_url, available_days, is_verified, country, native_language, present_address,
           permanent_address, terms_agreed, teacher_type, admin_notes, track, teaching_track, teaching_mode, offline_areas,
           ip_address, location, device, education_details, facebook_url, free_trial_agreed,
           CASE WHEN octet_length(photo_url) < 600 THEN photo_url END AS photo_url,
           coalesce(octet_length(photo_url), 0) > 0      AS has_photo,
           coalesce(octet_length(nid_front_url), 0) > 0  AS has_nid_front,
           coalesce(octet_length(nid_back_url), 0) > 0   AS has_nid_back,
           coalesce(octet_length(passport_url), 0) > 0   AS has_passport,
           coalesce(pg_column_size(certificate_urls), 0) > 12 AS has_certs,
           true AS is_light
      FROM teacher_applications ORDER BY created_at DESC) x), '[]'::json);
END $fn$;

-- ৩) একটা আবেদনের সবকিছু (খুললে তবেই)
CREATE OR REPLACE FUNCTION public.admin_application_full(pass_code text, p_id bigint)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN (SELECT row_to_json(a) FROM teacher_applications a WHERE a.id = p_id);
END $fn$;

-- ৪) তালিকার ছোট ছবি, কয়েকটা করে
CREATE OR REPLACE FUNCTION public.admin_application_photos(pass_code text, p_ids bigint[])
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN coalesce((SELECT json_object_agg(id, photo_url) FROM teacher_applications WHERE id = ANY (p_ids[1:12])), '{}'::json);
END $fn$;

-- ৫) শিক্ষকের হালকা তালিকা
CREATE OR REPLACE FUNCTION public.admin_teachers_list(pass_code text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN coalesce((SELECT json_agg(x) FROM (
    SELECT t.id, t.name, t.slug, t.designation, t.qualifications, t.bio, t.experience_years, t.students_taught, t.specializations,
           t.weekly_schedule, t.whatsapp, t.is_active, t.sort_order, t.created_at, t.gender, t.monthly_fee, t.hourly_rate, t.demo_video_url,
           t.available_days, t.is_verified, t.rating, t.total_reviews, t.languages, t.country, t.native_language, t.teacher_type, t.is_demo,
           t.track, t.teaching_track, t.teaching_mode, t.offline_areas, t.photo_position, t.photo_zoom, t.fee_free_until, t.not_accepting,
           t.deleted_at, t.free_trial_agreed, t.show_certificates, t.joined_before_id_rule, t.id_due_on,
           CASE WHEN octet_length(t.photo_url) < 600 THEN t.photo_url END AS photo_url,
           coalesce(octet_length(t.photo_url), 0) > 0 AS has_photo,
           (SELECT nullif(a.email, '') FROM teacher_applications a WHERE a.approved_teacher_id = t.id ORDER BY a.id DESC LIMIT 1) AS email,
           true AS is_light
      FROM teachers t ORDER BY t.sort_order ASC, t.created_at ASC) x), '[]'::json);
END $fn$;

CREATE OR REPLACE FUNCTION public.admin_teacher_photos(pass_code text, p_ids bigint[])
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN coalesce((SELECT json_object_agg(id, photo_url) FROM teachers WHERE id = ANY (p_ids[1:12])), '{}'::json);
END $fn$;

-- ৬) শিক্ষকের সাজানো ক্রম একসাথে সংরক্ষণ (আগে সবার নম্বর ০ থাকায় উপরে/নিচে সরানো কাজ করত না)
CREATE OR REPLACE FUNCTION public.admin_set_teacher_order(pass_code text, p_ids bigint[])
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE n int;
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  UPDATE teachers t SET sort_order = o.ord FROM unnest(p_ids) WITH ORDINALITY o(id, ord)
   WHERE t.id = o.id AND t.sort_order IS DISTINCT FROM o.ord;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN json_build_object('success', true, 'changed', n);
END $fn$;

-- ৭) "শিক্ষার্থীর এলাকা" পাতার জন্য শুধু দরকারি ঘর
CREATE OR REPLACE FUNCTION public.admin_email_events(pass_code text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN coalesce((SELECT json_agg(x) FROM (
    SELECT student_email, ip_address, country, city, division, district, area_village, postal_code, device_type, browser, os,
           visitor_id, device_fingerprint, page, event_type, created_at, referrer_source, time_on_page
      FROM analytics_events WHERE student_email LIKE '%@%' ORDER BY created_at DESC LIMIT 5000) x), '[]'::json);
END $fn$;

-- ৮) হিসাবের পাতা: একই ফল, কিন্তু "আজ" খোঁজে সূচি ধরে (অনেক দ্রুত)
DO $do$
DECLARE src text; was text := $a$(created_at at time zone 'Asia/Dhaka')::date = (now() at time zone 'Asia/Dhaka')::date$a$;
        new_ text := $b$created_at >= (date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka')$b$;
BEGIN
  src := replace(pg_get_functiondef('public.get_analytics_summary(text)'::regprocedure), chr(13), '');
  IF position(was IN src) > 0 THEN
    src := replace(src, was, new_);
    EXECUTE src;
    ALTER FUNCTION public.get_analytics_summary(text) SET search_path TO 'public';
  END IF;
END $do$;

-- অ্যাডমিন পাসওয়ার্ড ছাড়া কোনোটাই কিছু ফেরত দেয় না
DO $do$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['admin_overview(text)', 'admin_applications_list(text)', 'admin_application_full(text,bigint)',
    'admin_application_photos(text,bigint[])', 'admin_teachers_list(text)', 'admin_teacher_photos(text,bigint[])',
    'admin_set_teacher_order(text,bigint[])', 'admin_email_events(text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO anon, authenticated, service_role', f);
  END LOOP;
END $do$;
NOTIFY pgrst, 'reload schema';
