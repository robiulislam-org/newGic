-- ৭ দিন পরের রিভিশন কুইজ
-- কোর্স শেষ করার (সব পার্টের কুইজ দেওয়ার) ৭ দিন পর সেই কোর্সের ৫টি প্রশ্ন আবার আসে।
-- সময় গোনা হয় সার্ভারের ঘড়িতে; কোনো মেসেজ বা ইমেইল পাঠানো হয় না; পয়েন্ট বদলায় না।
-- যোগ: একটি নতুন টেবিল আর দুটি নতুন ফাংশন। কোনো পুরনো সারি বদলায় না, মোছেও না।

CREATE TABLE IF NOT EXISTS public.gic_revision_answers (
  email         text        NOT NULL,
  course_id     integer     NOT NULL,
  chapter_index integer     NOT NULL,
  answer        integer     NOT NULL,
  correct       boolean     NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (email, course_id, chapter_index)
);
ALTER TABLE public.gic_revision_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gic_revision_answers FROM PUBLIC, anon, authenticated;

-- কোর্সের কোন পার্টগুলোর প্রশ্ন রিভিশনে আসবে: ৫টি বা কম পার্ট হলে সবগুলো, বেশি হলে সমান দূরত্বে ৫টি
CREATE OR REPLACE FUNCTION public.gic_revision_parts(p_course_id integer)
RETURNS integer[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  WITH k AS (
    SELECT chapter_index, row_number() OVER (ORDER BY chapter_index) AS rn, count(*) OVER () AS n
    FROM public.gic_quiz_keys WHERE course_id = p_course_id
  )
  SELECT coalesce(array_agg(chapter_index ORDER BY chapter_index), '{}')
  FROM k
  WHERE n <= 5 OR rn IN (SELECT 1 + round(g * (n - 1) / 4.0)::int FROM generate_series(0, 4) g);
$fn$;
REVOKE ALL ON FUNCTION public.gic_revision_parts(integer) FROM PUBLIC, anon, authenticated;

-- আমার রিভিশন: কোন কোর্সের রিভিশন খোলা, কোনটা কবে খুলবে, কতটা দেওয়া হয়েছে
CREATE OR REPLACE FUNCTION public.gic_my_revisions()
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_email text := public.gic_auth_email(); v_out json;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('logged_in', false); END IF;
  SELECT coalesce(json_agg(x ORDER BY x.open DESC, x.opens_at), '[]') INTO v_out FROM (
    SELECT e.course_id,
           e.created_at + interval '7 days' AS opens_at,
           now() >= e.created_at + interval '7 days' AS open,
           p.parts,
           (SELECT count(*) FROM public.gic_revision_answers a
             WHERE a.email = v_email AND a.course_id = e.course_id AND a.chapter_index = ANY (p.parts)) AS answered,
           (SELECT count(*) FROM public.gic_revision_answers a
             WHERE a.email = v_email AND a.course_id = e.course_id AND a.chapter_index = ANY (p.parts) AND a.correct) AS right_count,
           (SELECT coalesce(array_agg(a.chapter_index ORDER BY a.chapter_index), '{}') FROM public.gic_revision_answers a
             WHERE a.email = v_email AND a.course_id = e.course_id AND a.chapter_index = ANY (p.parts)) AS done_parts,
           -- প্রশ্নের লেখা (উত্তর ছাড়া): শুধু খোলা রিভিশনের জন্য, আর শুধু ডাটাবেসে থাকা পার্টের জন্য।
           -- বাকি পার্টের (ফ্রি কোর্স ও প্রথম পার্ট) প্রশ্ন পাতাতেই আছে।
           CASE WHEN now() >= e.created_at + interval '7 days' THEN
             (SELECT json_object_agg(c.chapter_index, (c.data->'quiz') - 'correct' - 'explanation')
                FROM public.gic_course_content c
               WHERE c.course_id = e.course_id AND c.chapter_index = ANY (p.parts) AND c.data ? 'quiz')
           END AS questions
    FROM public.gic_point_events e
    CROSS JOIN LATERAL (SELECT public.gic_revision_parts(e.course_id) AS parts) p
    WHERE e.email = v_email AND e.chapter_index = -1 AND cardinality(p.parts) > 0
  ) x;
  RETURN json_build_object('logged_in', true, 'items', v_out);
END $fn$;
REVOKE ALL ON FUNCTION public.gic_my_revisions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gic_my_revisions() TO authenticated;

-- রিভিশনের একটি উত্তর: শুধু প্রথম উত্তর গোনা হয়; সঠিক উত্তর আর ফলাফল ফেরত আসে
CREATE OR REPLACE FUNCTION public.gic_revision_answer(p_course_id integer, p_index integer, p_answer integer)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_email text := public.gic_auth_email(); v_done timestamptz; v_parts integer[]; v_key integer;
        v_prev public.gic_revision_answers%ROWTYPE; v_ok boolean; v_ans int; v_right int; v_expl text;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('ok', false, 'message', 'আগে লগইন করুন।'); END IF;
  IF p_answer IS NULL OR p_answer < 0 OR p_answer > 9 THEN RETURN json_build_object('ok', false, 'message', 'একটি উত্তর বেছে নিন।'); END IF;
  SELECT created_at INTO v_done FROM public.gic_point_events WHERE email = v_email AND course_id = p_course_id AND chapter_index = -1;
  IF v_done IS NULL THEN RETURN json_build_object('ok', false, 'message', 'কোর্সটি শেষ করার পর রিভিশন আসবে।'); END IF;
  IF now() < v_done + interval '7 days' THEN
    RETURN json_build_object('ok', false, 'message', 'রিভিশন এখনো খোলেনি।', 'opens_at', v_done + interval '7 days');
  END IF;
  v_parts := public.gic_revision_parts(p_course_id);
  IF NOT (p_index = ANY (v_parts)) THEN RETURN json_build_object('ok', false, 'message', 'এই প্রশ্নটি রিভিশনে নেই।'); END IF;
  SELECT correct INTO v_key FROM public.gic_quiz_keys WHERE course_id = p_course_id AND chapter_index = p_index;
  SELECT * INTO v_prev FROM public.gic_revision_answers WHERE email = v_email AND course_id = p_course_id AND chapter_index = p_index;
  IF FOUND THEN
    v_ok := v_prev.correct;
  ELSE
    v_ok := (p_answer = v_key);
    INSERT INTO public.gic_revision_answers (email, course_id, chapter_index, answer, correct)
    VALUES (v_email, p_course_id, p_index, p_answer, v_ok) ON CONFLICT DO NOTHING;
  END IF;
  SELECT data->'quiz'->>'explanation' INTO v_expl FROM public.gic_course_content WHERE course_id = p_course_id AND chapter_index = p_index;
  SELECT count(*), count(*) FILTER (WHERE correct) INTO v_ans, v_right FROM public.gic_revision_answers
   WHERE email = v_email AND course_id = p_course_id AND chapter_index = ANY (v_parts);
  RETURN json_build_object('ok', true, 'correct', v_ok, 'right_answer', v_key, 'already', v_prev.email IS NOT NULL, 'explanation', v_expl,
                           'answered', v_ans, 'right_count', v_right, 'total', cardinality(v_parts));
END $fn$;
REVOKE ALL ON FUNCTION public.gic_revision_answer(integer, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gic_revision_answer(integer, integer, integer) TO authenticated;
