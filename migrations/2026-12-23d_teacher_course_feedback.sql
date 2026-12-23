-- শিক্ষকদের "মতামত দিন" (২৩ ডিসেম্বর ২০২৬)
-- অনুমোদিত শিক্ষক নিজের পাতা থেকে কোনো কোর্স নিয়ে পরামর্শ দেন (course_id 0 = সাধারণ মতামত); শুধু অ্যাডমিন ড্যাশবোর্ডে দেখা যায়।
CREATE TABLE IF NOT EXISTS public.gic_course_feedback (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id    bigint NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  course_id     integer NOT NULL,
  chapter_index integer,
  note          text NOT NULL,
  status        text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'fixed', 'dismissed')),
  admin_note    text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now(),
  reviewed_at   timestamptz
);
CREATE INDEX IF NOT EXISTS gic_course_feedback_t ON public.gic_course_feedback (teacher_id, created_at);
CREATE INDEX IF NOT EXISTS gic_course_feedback_s ON public.gic_course_feedback (status, created_at);
ALTER TABLE public.gic_course_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gic_course_feedback FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.teacher_course_feedback(p_token text, p_course_id integer, p_note text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id bigint; v_note text := btrim(coalesce(p_note, '')); v_n int;
BEGIN
  v_id := public.gic_teacher_token_ok(p_token);
  IF v_id IS NULL THEN RETURN json_build_object('success', false, 'message', 'শিক্ষক হিসেবে লগইন করে আবার চেষ্টা করুন।'); END IF;
  IF p_course_id IS NULL OR p_course_id < 0 OR p_course_id > 10000 THEN
    RETURN json_build_object('success', false, 'message', 'কোর্সটি চেনা যায়নি, আবার বেছে নিন।');
  END IF;
  IF length(v_note) < 5 THEN RETURN json_build_object('success', false, 'message', 'আপনার পরামর্শটি একটু লিখুন।'); END IF;
  IF length(v_note) > 1500 THEN RETURN json_build_object('success', false, 'message', 'লেখাটি ১৫০০ অক্ষরের মধ্যে রাখুন।'); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('gic_feedback:' || v_id));
  SELECT count(*) INTO v_n FROM public.gic_course_feedback WHERE teacher_id = v_id AND created_at > now() - interval '1 day';
  IF v_n >= 20 THEN RETURN json_build_object('success', false, 'message', 'আজ অনেকগুলো জানিয়েছেন, জাযাকাল্লাহু খাইরান। বাকিগুলো কাল জানাতে পারবেন।'); END IF;
  IF EXISTS (SELECT 1 FROM public.gic_course_feedback WHERE teacher_id = v_id AND course_id = p_course_id
             AND note = v_note AND created_at > now() - interval '1 day') THEN
    RETURN json_build_object('success', true, 'duplicate', true, 'message', 'এটি আগেই জমা হয়েছে।');
  END IF;
  INSERT INTO public.gic_course_feedback (teacher_id, course_id, note) VALUES (v_id, p_course_id, v_note);
  RETURN json_build_object('success', true, 'message', 'জাযাকাল্লাহু খাইরান। আপনার মতামত আমাদের কাছে পৌঁছেছে।');
END $$;
REVOKE ALL ON FUNCTION public.teacher_course_feedback(text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.teacher_course_feedback(text, integer, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_course_feedback(pass_code text, p_status text DEFAULT 'new')
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN coalesce((SELECT json_agg(row_to_json(x) ORDER BY x.created_at DESC) FROM (
    SELECT f.id, f.course_id, f.chapter_index, f.note, f.status, f.admin_note, f.created_at, f.reviewed_at,
           t.name AS teacher_name, t.slug AS teacher_slug, coalesce(k.title, '') AS course_title
      FROM public.gic_course_feedback f
      JOIN public.teachers t ON t.id = f.teacher_id
      LEFT JOIN public.gic_course_catalog k ON k.course_id = f.course_id
     WHERE p_status = 'all' OR f.status = p_status
     ORDER BY f.created_at DESC LIMIT 300) x), '[]'::json);
END $$;
REVOKE ALL ON FUNCTION public.admin_course_feedback(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_course_feedback(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_review_course_feedback(pass_code text, p_id bigint, p_status text, p_note text DEFAULT '')
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_status NOT IN ('new', 'fixed', 'dismissed') THEN RETURN json_build_object('success', false); END IF;
  UPDATE public.gic_course_feedback SET status = p_status, admin_note = left(coalesce(p_note, ''), 500),
         reviewed_at = CASE WHEN p_status = 'new' THEN NULL ELSE now() END WHERE id = p_id;
  RETURN json_build_object('success', FOUND);
END $$;
REVOKE ALL ON FUNCTION public.admin_review_course_feedback(text, bigint, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_review_course_feedback(text, bigint, text, text) TO anon, authenticated;
