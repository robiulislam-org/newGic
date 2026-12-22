-- Student privacy fix (2026-12-22)
-- Changes rules only. No table is dropped, no row is deleted, no column is removed.
-- Admin dashboard functions (pass_code) are untouched, so the dashboard still sees and manages students and their emails.

-- 1) Login: the student's email now comes from the signed-in Google session on the server,
--    never from what the browser sends. Phone and NID are no longer returned.
CREATE OR REPLACE FUNCTION public.login_or_create_student_by_email(p_email text, p_ip text DEFAULT ''::text, p_ua text DEFAULT ''::text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_email text := public.gic_auth_email();
  v_student public.students%ROWTYPE;
  v_new text;
  v_ip text := '';
  v_ua text := '';
  v_h json;
BEGIN
  IF v_email IS NULL THEN
    RETURN json_build_object('status', 'error', 'message', 'not_signed_in');
  END IF;
  BEGIN
    v_h := current_setting('request.headers', true)::json;
    v_ip := split_part(coalesce(v_h->>'x-forwarded-for', ''), ',', 1);
    v_ua := coalesce(v_h->>'user-agent', '');
  EXCEPTION WHEN others THEN NULL;
  END;
  v_ip := left(coalesce(nullif(btrim(v_ip), ''), nullif(btrim(p_ip), ''), ''), 64);
  v_ua := left(coalesce(nullif(btrim(p_ua), ''), nullif(btrim(v_ua), ''), ''), 400);

  SELECT * INTO v_student FROM public.students WHERE lower(email) = v_email ORDER BY id LIMIT 1;
  IF FOUND THEN
    UPDATE public.students
       SET last_ip = coalesce(nullif(v_ip, ''), last_ip),
           last_ua = coalesce(nullif(v_ua, ''), last_ua),
           updated_at = timezone('Asia/Dhaka', now())
     WHERE id = v_student.id
    RETURNING * INTO v_student;
    RETURN json_build_object('status', 'success', 'is_new', false,
      'student_id', v_student.student_id, 'email', v_student.email,
      'xp', v_student.xp, 'completed_chapters', v_student.completed_chapters,
      'streak', v_student.streak, 'last_visit', v_student.last_visit);
  END IF;

  LOOP
    v_new := 'GIC-' || lpad(floor(random() * 90000 + 10000)::text, 5, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.students WHERE student_id = v_new);
  END LOOP;
  INSERT INTO public.students (email, student_id, last_ip, last_ua)
  VALUES (v_email, v_new, v_ip, v_ua)
  RETURNING * INTO v_student;
  RETURN json_build_object('status', 'success', 'is_new', true,
    'student_id', v_student.student_id, 'email', v_student.email,
    'xp', v_student.xp, 'completed_chapters', v_student.completed_chapters,
    'streak', v_student.streak, 'last_visit', v_student.last_visit);
END $fn$;

CREATE OR REPLACE FUNCTION public.login_or_create_student_by_email(p_email text)
RETURNS json LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.login_or_create_student_by_email(p_email, NULL, NULL);
$fn$;

-- 2) Old phone-number login (not used by the site): nobody outside the server can call it.
REVOKE EXECUTE ON FUNCTION public.login_or_create_student(text) FROM PUBLIC, anon, authenticated;

-- 3) Progress save: only the signed-in student's own row can change.
CREATE OR REPLACE FUNCTION public.sync_student_progress(p_student_id text, p_xp integer, p_completed jsonb, p_streak integer, p_last_visit text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_email text := public.gic_auth_email();
BEGIN
  IF v_email IS NULL THEN
    RETURN json_build_object('status', 'error', 'message', 'not_signed_in');
  END IF;
  UPDATE public.students
     SET xp = greatest(coalesce(p_xp, 0), 0),
         completed_chapters = CASE WHEN jsonb_typeof(p_completed) = 'array' THEN p_completed ELSE completed_chapters END,
         streak = greatest(coalesce(p_streak, 0), 0),
         last_visit = left(coalesce(p_last_visit, ''), 40),
         updated_at = timezone('Asia/Dhaka', now())
   WHERE lower(email) = v_email
     AND (p_student_id IS NULL OR student_id = p_student_id);
  IF FOUND THEN
    RETURN json_build_object('status', 'success', 'message', 'Progress synced');
  END IF;
  RETURN json_build_object('status', 'error', 'message', 'Student not found');
END $fn$;

-- 4) "Is this email blocked?" is only for the server's own use.
REVOKE EXECUTE ON FUNCTION public.gic_student_blocked(text) FROM PUBLIC, anon, authenticated;

-- 5) Course reviews: visitors can read the review text, not the writer's email, IP or student ID.
REVOKE SELECT ON public.course_comments FROM anon, authenticated;
GRANT SELECT (id, course_id, name, message, rating, country, created_at, approved) ON public.course_comments TO anon, authenticated;

-- 6) Points leaderboard: show the student ID instead of the first letters of the email.
CREATE OR REPLACE FUNCTION public.gic_points_leaderboard()
RETURNS json LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT coalesce(json_agg(x), '[]'::json) FROM (
    SELECT coalesce((SELECT s.student_id FROM public.students s WHERE lower(s.email) = lower(e.email) ORDER BY s.id LIMIT 1), 'শিক্ষার্থী') AS who,
           sum(e.points) AS points
      FROM public.gic_point_events e
     GROUP BY e.email
     ORDER BY sum(e.points) DESC
     LIMIT 10) x;
$fn$;

-- 7) Teachers' WhatsApp numbers: no longer readable by visitors. The site reads every other
--    profile column as before. A signed-in student gets one teacher's number through
--    gic_teacher_contact. The admin dashboard keeps full access through get_teachers_admin.
REVOKE SELECT ON public.teachers FROM anon, authenticated;
GRANT SELECT (id, name, slug, photo_url, designation, qualifications, bio, experience_years, students_taught,
  specializations, weekly_schedule, is_active, sort_order, created_at, gender, monthly_fee, hourly_rate,
  demo_video_url, available_days, is_verified, rating, total_reviews, languages, country, native_language,
  teacher_type, is_demo, track, teaching_track, teaching_mode, offline_areas, photo_position, photo_zoom,
  fee_free_until, not_accepting, deleted_at, free_trial_agreed)
  ON public.teachers TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.gic_teacher_contact(p_teacher text)
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_email text := public.gic_auth_email(); v_wa text;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('ok', false, 'reason', 'login'); END IF;
  IF public.gic_student_blocked(v_email) THEN RETURN json_build_object('ok', false, 'reason', 'blocked'); END IF;
  SELECT whatsapp INTO v_wa FROM public.teachers
   WHERE coalesce(is_active, true) AND deleted_at IS NULL
     AND (slug = p_teacher OR id::text = p_teacher)
   LIMIT 1;
  RETURN json_build_object('ok', true, 'whatsapp', coalesce(v_wa, ''));
END $fn$;
REVOKE EXECUTE ON FUNCTION public.gic_teacher_contact(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gic_teacher_contact(text) TO authenticated;
