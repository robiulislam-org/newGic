-- অনুমোদিত শিক্ষকদের জন্য সব প্রিমিয়াম কোর্স খোলা (২২ ডিসেম্বর ২০২৬)
-- অনুমোদিত শিক্ষক = ড্যাশবোর্ড থেকে লগইন দেওয়া হয়েছে, প্রোফাইল মোছা হয়নি, লুকানো (হাইড) নয়।
-- শিক্ষক তাঁর লগইন টোকেন দিয়েই পেইড পার্ট পড়েন, আলাদা কোনো কোড তৈরি হয় না।
-- লগইন সরালে, প্রোফাইল হাইড বা মুছলে, লগআউট করলে বা ৩০ দিনের লগইন শেষ হলে সঙ্গে সঙ্গে বন্ধ।

CREATE OR REPLACE FUNCTION public.gic_teacher_approved(p_teacher_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_teacher_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.teachers t
    JOIN public.gic_teacher_logins l ON l.teacher_id = t.id
    WHERE t.id = p_teacher_id AND t.deleted_at IS NULL AND coalesce(t.is_active, false)
  );
$$;
REVOKE ALL ON FUNCTION public.gic_teacher_approved(bigint) FROM PUBLIC, anon, authenticated;

-- লগইন টোকেন থেকে অনুমোদিত শিক্ষকের id (না হলে NULL)
CREATE OR REPLACE FUNCTION public.gic_teacher_token_ok(p_token text)
RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id bigint;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
  v_id := public.gic_session_teacher(p_token);
  IF v_id IS NULL OR NOT public.gic_teacher_approved(v_id) THEN RETURN NULL; END IF;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.gic_teacher_token_ok(text) FROM PUBLIC, anon, authenticated;

-- কোর্সের অনুমতি: আগের কোডের নিয়ম একই, সাথে অনুমোদিত শিক্ষকের লগইন টোকেন
CREATE OR REPLACE FUNCTION public.gic_code_ok(p_course_id integer, p_code text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT exists (
    select 1 from public.gic_course_access a
    left join public.gic_email_access g on g.id = a.grant_id
    where a.code = upper(btrim(coalesce(p_code, ''))) and not a.revoked
      and (a.course_id = p_course_id or a.course_id = 0)
      and (a.grant_id is null or (g.id is not null and not g.revoked and (g.expires_at is null or g.expires_at > now())))
  ) OR (
    coalesce(p_code, '') ~ '^[0-9a-f]{64}$'
    AND public.gic_teacher_token_ok(p_code) IS NOT NULL
  );
$$;

-- শিক্ষকের পাতা ও কোর্স পেজ জানতে চায়: এই শিক্ষকের জন্য সব কোর্স খোলা কিনা
CREATE OR REPLACE FUNCTION public.gic_teacher_course_access(p_token text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_sess bigint; v_id bigint;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' THEN
    RETURN json_build_object('success', false, 'open', false, 'expired', true);
  END IF;
  v_sess := public.gic_session_teacher(p_token);
  IF v_sess IS NULL THEN RETURN json_build_object('success', false, 'open', false, 'expired', true); END IF;
  v_id := public.gic_teacher_token_ok(p_token);
  RETURN json_build_object('success', true, 'open', v_id IS NOT NULL,
    'name', (SELECT name FROM public.teachers WHERE id = v_sess));
END $$;
REVOKE ALL ON FUNCTION public.gic_teacher_course_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.gic_teacher_course_access(text) TO anon, authenticated;

-- শিক্ষকের কুইজ উত্তর মেলানো: শুধু সঠিক/ভুল জানায়, পয়েন্ট নেই, সঠিক উত্তর কখনো ফেরত দেয় না
CREATE OR REPLACE FUNCTION public.gic_teacher_quiz_check(p_token text, p_course_id integer, p_index integer, p_answer integer)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_key integer;
BEGIN
  IF public.gic_teacher_token_ok(p_token) IS NULL THEN RETURN json_build_object('success', false, 'logged_in', false); END IF;
  IF p_answer IS NULL OR p_answer < 0 OR p_answer > 9 THEN RETURN json_build_object('success', false, 'logged_in', true, 'reason', 'bad_answer'); END IF;
  SELECT correct INTO v_key FROM public.gic_quiz_keys WHERE course_id = p_course_id AND chapter_index = p_index;
  IF v_key IS NULL THEN RETURN json_build_object('success', false, 'logged_in', true, 'reason', 'no_quiz'); END IF;
  RETURN json_build_object('success', true, 'logged_in', true, 'teacher', true, 'correct', p_answer = v_key);
END $$;
REVOKE ALL ON FUNCTION public.gic_teacher_quiz_check(text, integer, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.gic_teacher_quiz_check(text, integer, integer, integer) TO anon, authenticated;
