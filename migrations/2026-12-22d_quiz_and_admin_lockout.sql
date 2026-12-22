-- (1) Quiz answers are checked on the server only; the answer key is no longer sent to browsers.
-- (2) The admin password locks for 15 minutes after 20 wrong tries in 15 minutes.
-- Additive: one new column, three counters, functions replaced. No row deleted.

-- Fix 24 out-of-date answer keys (free courses were rewritten, the old keys stayed).
-- The new values are the ones the course pages show today and their explanations confirm.
UPDATE public.gic_quiz_keys k SET correct = v.k
  FROM (VALUES (1,8,0),(1,9,1),(2,1,1),(2,2,2),(2,4,1),(2,5,1),(3,2,1),(3,5,1),(3,8,1),(3,9,1),(3,10,1),(3,11,0),
               (4,5,1),(4,6,0),(5,1,1),(5,3,1),(5,4,1),(5,6,1),(5,7,0),(5,9,0),(24,0,1),(24,3,1),(54,2,2),(54,3,2)) v(c, i, k)
 WHERE k.course_id = v.c AND k.chapter_index = v.i;

ALTER TABLE public.gic_point_events ADD COLUMN IF NOT EXISTS answer integer;

CREATE OR REPLACE FUNCTION public.gic_points_answer(p_course_id integer, p_index integer, p_answer integer)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_email text := public.gic_auth_email();
  v_key integer; v_start timestamptz; v_ok boolean; v_pts integer := 0; v_bonus integer := 0;
  v_total int; v_done int; v_prev public.gic_point_events%ROWTYPE;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('logged_in', false); END IF;
  SELECT correct INTO v_key FROM public.gic_quiz_keys WHERE course_id = p_course_id AND chapter_index = p_index;
  IF v_key IS NULL THEN RETURN json_build_object('logged_in', true, 'counted', false, 'reason', 'no_quiz'); END IF;
  IF p_answer IS NULL OR p_answer < 0 OR p_answer > 9 THEN
    RETURN json_build_object('logged_in', true, 'counted', false, 'reason', 'bad_answer');
  END IF;
  -- only the first answer of each part counts; later tries are told how the first one went
  SELECT * INTO v_prev FROM public.gic_point_events WHERE email = v_email AND course_id = p_course_id AND chapter_index = p_index;
  IF FOUND THEN
    RETURN json_build_object('logged_in', true, 'counted', false, 'reason', 'already',
      'correct', CASE WHEN v_prev.answer IS NOT NULL THEN v_prev.answer = v_key ELSE v_prev.correct END,
      'balance', public.gic_points_balance(v_email));
  END IF;
  v_ok := (p_answer = v_key);
  SELECT started_at INTO v_start FROM public.gic_chapter_starts WHERE email = v_email AND course_id = p_course_id AND chapter_index = p_index;
  IF v_start IS NULL OR now() - v_start < interval '40 seconds' THEN
    INSERT INTO public.gic_point_events (email, course_id, chapter_index, points, correct, answer)
    VALUES (v_email, p_course_id, p_index, 0, false, p_answer) ON CONFLICT DO NOTHING;
    RETURN json_build_object('logged_in', true, 'counted', false, 'reason', 'too_fast', 'correct', v_ok,
                             'balance', public.gic_points_balance(v_email));
  END IF;
  v_pts := CASE WHEN v_ok THEN 10 ELSE 0 END;
  INSERT INTO public.gic_point_events (email, course_id, chapter_index, points, correct, answer)
  VALUES (v_email, p_course_id, p_index, v_pts, v_ok, p_answer) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN  -- a second click at the same moment
    RETURN json_build_object('logged_in', true, 'counted', false, 'reason', 'already', 'correct', v_ok,
                             'balance', public.gic_points_balance(v_email));
  END IF;
  SELECT count(*) INTO v_total FROM public.gic_quiz_keys WHERE course_id = p_course_id;
  SELECT count(*) INTO v_done FROM public.gic_point_events WHERE email = v_email AND course_id = p_course_id AND chapter_index >= 0;
  IF v_total > 0 AND v_done >= v_total THEN
    INSERT INTO public.gic_point_events (email, course_id, chapter_index, points) VALUES (v_email, p_course_id, -1, 50)
    ON CONFLICT DO NOTHING;
    IF FOUND THEN v_bonus := 50; END IF;
  END IF;
  RETURN json_build_object('logged_in', true, 'counted', true, 'correct', v_ok, 'points', v_pts, 'bonus', v_bonus,
                           'balance', public.gic_points_balance(v_email));
END $fn$;

-- Paid parts: the answer key is removed before the part is sent to the browser
CREATE OR REPLACE FUNCTION public.gic_course_chapter(p_course_id integer, p_index integer, p_code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NOT public.gic_code_ok(p_course_id, p_code) THEN RETURN NULL; END IF;
  RETURN (SELECT data #- '{quiz,correct}' FROM public.gic_course_content WHERE course_id = p_course_id AND chapter_index = p_index);
END $fn$;

-- Dashboard import of paid parts also keeps the answer key in step
CREATE OR REPLACE FUNCTION public.admin_import_course_content(pass_code text, p_rows jsonb)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE r jsonb; n int := 0; v_c int; v_i int;
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) > 100 THEN
    RETURN json_build_object('success', false, 'message', 'ভুল ফাইল বা একসাথে বেশি ডাটা।');
  END IF;
  FOR r IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
    v_c := (r->>'c')::int; v_i := (r->>'i')::int;
    IF v_c IS NULL OR v_i IS NULL OR v_i < 1 OR jsonb_typeof(r->'d') <> 'object' OR coalesce(r->'d'->>'title', '') = ''
       OR NOT EXISTS (SELECT 1 FROM public.gic_course_catalog WHERE course_id = v_c AND course_id <> 0) THEN
      RETURN json_build_object('success', false, 'message', 'ফাইলের ভেতরে ভুল তথ্য আছে (কোর্স ' || coalesce(v_c::text, '?') || ')।');
    END IF;
    INSERT INTO public.gic_course_content (course_id, chapter_index, data) VALUES (v_c, v_i, r->'d')
    ON CONFLICT (course_id, chapter_index) DO UPDATE SET data = EXCLUDED.data;
    IF jsonb_typeof(r->'d'->'quiz'->'correct') = 'number' THEN
      INSERT INTO public.gic_quiz_keys (course_id, chapter_index, correct) VALUES (v_c, v_i, (r->'d'->'quiz'->>'correct')::int)
      ON CONFLICT (course_id, chapter_index) DO UPDATE SET correct = EXCLUDED.correct;
    END IF;
    n := n + 1;
  END LOOP;
  RETURN json_build_object('success', true, 'count', n);
END $fn$;

-- ── Admin password lockout ─────────────────────────────────────────────
-- Counters are sequences, because a sequence keeps its value even when the
-- admin function that checked the password stops with "Unauthorized".
CREATE SEQUENCE IF NOT EXISTS public.gic_admin_fail_seq MINVALUE 0 START 0;
CREATE SEQUENCE IF NOT EXISTS public.gic_admin_window_seq MINVALUE 0 START 0;
CREATE SEQUENCE IF NOT EXISTS public.gic_admin_lock_seq MINVALUE 0 START 0;
REVOKE ALL ON SEQUENCE public.gic_admin_fail_seq, public.gic_admin_window_seq, public.gic_admin_lock_seq FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_admin_auth(pass_code text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE v_now bigint := extract(epoch FROM clock_timestamp())::bigint; v_lock bigint; v_win bigint; v_cnt bigint; v_called boolean;
BEGIN
  SELECT last_value INTO v_lock FROM public.gic_admin_lock_seq;
  IF v_lock > v_now THEN RETURN false; END IF;               -- locked: even the right password waits
  IF pass_code IS NULL OR pass_code = '' THEN RETURN false; END IF;
  IF pass_code = public.gic_admin_pass() THEN
    SELECT last_value, is_called INTO v_cnt, v_called FROM public.gic_admin_fail_seq;
    IF v_called AND v_cnt > 0 THEN PERFORM setval('public.gic_admin_fail_seq', 0); END IF;
    RETURN true;
  END IF;
  SELECT last_value INTO v_win FROM public.gic_admin_window_seq;
  IF v_now - v_win > 900 THEN
    PERFORM setval('public.gic_admin_window_seq', v_now);
    PERFORM setval('public.gic_admin_fail_seq', 0);
  END IF;
  v_cnt := nextval('public.gic_admin_fail_seq');
  IF v_cnt >= 20 THEN
    PERFORM setval('public.gic_admin_lock_seq', v_now + 900);
    PERFORM setval('public.gic_admin_fail_seq', 0);
    PERFORM setval('public.gic_admin_window_seq', v_now);
  END IF;
  RETURN false;
END $fn$;

-- For the dashboard's message only: how many seconds the lock still has
CREATE OR REPLACE FUNCTION public.gic_admin_lock_seconds()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  SELECT greatest(0, last_value - extract(epoch FROM clock_timestamp())::bigint)::int FROM public.gic_admin_lock_seq;
$fn$;
GRANT EXECUTE ON FUNCTION public.gic_admin_lock_seconds() TO anon, authenticated;

-- ── Reviews and comments wait for the admin's approval ─────────────────
-- Course comments: a visitor could send "approved = true" and skip approval. Now refused.
ALTER POLICY gic_comments_insert ON public.course_comments
  WITH CHECK (approved IS NOT TRUE AND length(coalesce(message, '')) BETWEEN 1 AND 1500 AND length(coalesce(name, '')) <= 80);

-- Teacher reviews from the profile page went live at once (the page already says they are checked first).
-- Now they are saved as waiting for approval, with sensible length limits; approve them in the dashboard.
CREATE OR REPLACE FUNCTION public.submit_teacher_review(p_teacher_id bigint, p_reviewer_name text, p_rating integer, p_message text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF p_message IS NULL OR length(btrim(p_message)) < 3 OR length(p_message) > 1500 THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.teachers WHERE id = p_teacher_id AND is_active) THEN RETURN false; END IF;
  INSERT INTO public.teacher_reviews (teacher_id, reviewer_name, rating, message, is_approved)
  VALUES (p_teacher_id, left(coalesce(nullif(btrim(p_reviewer_name), ''), 'এক অভিভাবক'), 60),
          LEAST(GREATEST(coalesce(p_rating, 5), 1), 5), btrim(p_message), false);
  RETURN true;
END $fn$;

-- Course comments had no approval screen, so none could ever be shown. Dashboard list + approve/delete:
CREATE OR REPLACE FUNCTION public.admin_course_comments(pass_code text, p_status text DEFAULT 'pending')
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN coalesce((SELECT json_agg(row_to_json(x) ORDER BY x.created_at DESC) FROM (
    SELECT c.id, c.course_id, coalesce(k.title, '') AS course_title, c.name, c.message, c.rating, c.student_id, c.approved, c.created_at
      FROM public.course_comments c LEFT JOIN public.gic_course_catalog k ON k.course_id = c.course_id
     WHERE p_status = 'all' OR (p_status = 'pending' AND NOT coalesce(c.approved, false)) OR (p_status = 'approved' AND c.approved)
     ORDER BY c.created_at DESC LIMIT 200) x), '[]'::json);
END $fn$;
CREATE OR REPLACE FUNCTION public.admin_review_course_comment(pass_code text, p_id bigint, p_approve boolean)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_approve THEN UPDATE public.course_comments SET approved = true WHERE id = p_id;
  ELSE DELETE FROM public.course_comments WHERE id = p_id; END IF;
  RETURN json_build_object('success', FOUND);
END $fn$;
