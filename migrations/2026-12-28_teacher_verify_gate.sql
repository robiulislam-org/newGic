-- শিক্ষক যাচাই: অ্যাডমিন টিক (teachers.is_verified) না দেওয়া পর্যন্ত প্রোফাইল শিক্ষার্থীরা দেখবে না।
--   • নতুন শিক্ষকের পুরো আইডি (NID-এর দুই পাশ বা পাসপোর্ট) জমা না থাকলে টিক বসেই না, যে পথেই চেষ্টা হোক (ট্রিগার)।
--   • এই নিয়মের আগে যাঁরা যুক্ত হয়েছেন (joined_before_id_rule), তাঁদের প্রোফাইল কাগজ না থাকলেও দেখাতেই থাকে।
--   • নতুন অনুমোদন নিজে থেকে ভেরিফাইড হয় না। শিক্ষক লগইন করতে পারেন (is_active আগের মতোই true)।
--   • কারও id_due_on বসানো থাকলে সেই তারিখ পর্যন্ত প্রোফাইল দেখায়; পুরো আইডি না এলে পরদিন থেকে নিজে লুকায়।
--   • পাবলিক পড়া ডাটাবেসেই আটকানো (RLS), শুধু পাতায় নয়।
--   • শিক্ষক নিজের পাতা থেকে NID/পাসপোর্ট জমা দেন (gic_teacher_ids); ছবি শুধু অ্যাডমিন পাসওয়ার্ডে দেখা যায়।
--   • এই ফাইল কোনো পুরোনো শিক্ষকের is_verified বদলায় না।

-- ── ১. নতুন শিক্ষক শুরুতে যাচাই ছাড়া ──
ALTER TABLE public.teachers ALTER COLUMN is_verified SET DEFAULT false;
ALTER TABLE public.teacher_applications ALTER COLUMN is_verified SET DEFAULT false;
-- এখন যাঁরা আছেন সবাই true, এর পরে যুক্ত হওয়া সবাই false
ALTER TABLE public.teachers ADD COLUMN IF NOT EXISTS joined_before_id_rule boolean NOT NULL DEFAULT true;
ALTER TABLE public.teachers ALTER COLUMN joined_before_id_rule SET DEFAULT false;
-- আইডি দেওয়ার শেষ দিন (খালি = কোনো সময়সীমা নেই)
ALTER TABLE public.teachers ADD COLUMN IF NOT EXISTS id_due_on date;
-- শেষ দিন পার হয়নি? (বাংলাদেশ সময়, শেষ দিনসহ)
CREATE OR REPLACE FUNCTION public.gic_id_due_open(p_due date)
 RETURNS boolean LANGUAGE sql STABLE
AS $function$ SELECT p_due IS NULL OR p_due >= (now() AT TIME ZONE 'Asia/Dhaka')::date $function$;

-- ── ২. শিক্ষকের জমা দেওয়া পরিচয়পত্র ──
CREATE TABLE IF NOT EXISTS public.gic_teacher_ids (
  teacher_id   bigint PRIMARY KEY REFERENCES public.teachers(id) ON DELETE CASCADE,
  nid_front    text,
  nid_back     text,
  passport     text,
  submitted_at timestamptz,
  requested_at timestamptz   -- সময় পার হওয়ার পর শিক্ষকের "প্রোফাইল চালুর অনুরোধ"
);
ALTER TABLE public.gic_teacher_ids ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gic_teacher_ids FROM PUBLIC, anon, authenticated;

-- কোন কাগজ আছে (ছবি ছাড়া, শুধু আছে/নেই)। ভেতরের ব্যবহার।
CREATE OR REPLACE FUNCTION public.gic_teacher_papers(p_id bigint)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH a AS (
    SELECT bool_or(coalesce(nid_front_url, '') <> '') f, bool_or(coalesce(nid_back_url, '') <> '') b,
           bool_or(coalesce(passport_url, '') <> '') p,
           max(CASE WHEN jsonb_typeof(certificate_urls) = 'array' THEN jsonb_array_length(certificate_urls) ELSE 0 END) c
      FROM public.teacher_applications WHERE approved_teacher_id = p_id),
  s AS (SELECT (SELECT nid_front IS NOT NULL FROM public.gic_teacher_ids WHERE teacher_id = p_id) f,
               (SELECT nid_back  IS NOT NULL FROM public.gic_teacher_ids WHERE teacher_id = p_id) b,
               (SELECT passport  IS NOT NULL FROM public.gic_teacher_ids WHERE teacher_id = p_id) p),
  r AS (SELECT coalesce(a.f, false) OR coalesce(s.f, false) f, coalesce(a.b, false) OR coalesce(s.b, false) b,
               coalesce(a.p, false) OR coalesce(s.p, false) p, coalesce(a.c, 0) c FROM a, s)
  SELECT jsonb_build_object('nid_front', f, 'nid_back', b, 'passport', p, 'id_ok', (f AND b) OR p,
    'certs', greatest(c, (SELECT count(*) FROM public.gic_teacher_certificates WHERE teacher_id = p_id AND status <> 'rejected')))
  FROM r
$function$;
REVOKE ALL ON FUNCTION public.gic_teacher_papers(bigint) FROM PUBLIC, anon, authenticated;

-- নতুন শিক্ষকের আইডি ছাড়া is_verified = true কোনো পথেই (অনুমোদন, নতুন যোগ, এডিট, সরাসরি টেবিল) বসে না।
-- এরর না দিয়ে false করে দেয়, যাতে প্রোফাইলের অন্য তথ্য সেভ আটকে না যায়।
CREATE OR REPLACE FUNCTION public.gic_teacher_verify_guard()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.is_verified AND NOT (coalesce(NEW.joined_before_id_rule, false) AND public.gic_id_due_open(NEW.id_due_on))
     AND NOT coalesce((public.gic_teacher_papers(NEW.id) ->> 'id_ok')::boolean, false) THEN
    NEW.is_verified := false;
  END IF;
  -- টিক বসল আর আইডিও আছে: সময়সীমার আর দরকার নেই
  IF NEW.is_verified AND NEW.id_due_on IS NOT NULL AND (public.gic_teacher_papers(NEW.id) ->> 'id_ok')::boolean THEN
    NEW.id_due_on := NULL;
  END IF;
  RETURN NEW;
END $function$;
DROP TRIGGER IF EXISTS gic_teacher_verify_guard ON public.teachers;
CREATE TRIGGER gic_teacher_verify_guard BEFORE INSERT OR UPDATE OF is_verified ON public.teachers
  FOR EACH ROW EXECUTE FUNCTION public.gic_teacher_verify_guard();

-- নতুন শিক্ষকের আবেদন মুছে ফেললে যদি আইডিও চলে যায়, প্রোফাইলও লুকায়।
CREATE OR REPLACE FUNCTION public.gic_teacher_id_removed()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.approved_teacher_id IS NOT NULL THEN
    UPDATE public.teachers SET is_verified = false
     WHERE id = OLD.approved_teacher_id AND is_verified
       AND NOT (joined_before_id_rule AND public.gic_id_due_open(id_due_on))
       AND NOT coalesce((public.gic_teacher_papers(id) ->> 'id_ok')::boolean, false);
  END IF;
  RETURN NULL;
END $function$;
DROP TRIGGER IF EXISTS gic_teacher_id_removed ON public.teacher_applications;
CREATE TRIGGER gic_teacher_id_removed
  AFTER DELETE OR UPDATE OF nid_front_url, nid_back_url, passport_url, approved_teacher_id ON public.teacher_applications
  FOR EACH ROW EXECUTE FUNCTION public.gic_teacher_id_removed();
REVOKE ALL ON FUNCTION public.gic_teacher_verify_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.gic_teacher_id_removed() FROM PUBLIC, anon, authenticated;

-- ── ৩. শিক্ষকের নিজের পাতা ──
CREATE OR REPLACE FUNCTION public.teacher_verification(p_token text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
DECLARE v_id bigint := public.gic_session_teacher(p_token);
BEGIN
  IF v_id IS NULL THEN RETURN json_build_object('success', false, 'expired', true); END IF;
  RETURN (SELECT jsonb_build_object('success', true, 'verified', coalesce(t.is_verified, false) AND public.gic_id_due_open(t.id_due_on),
                                    'due_on', t.id_due_on, 'time_over', NOT public.gic_id_due_open(t.id_due_on),
                                    'requested_at', (SELECT requested_at FROM public.gic_teacher_ids WHERE teacher_id = v_id)) || public.gic_teacher_papers(v_id)
            FROM public.teachers t WHERE t.id = v_id)::json;
END $function$;

CREATE OR REPLACE FUNCTION public.teacher_submit_id(p_token text, p_kind text, p_image text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
DECLARE v_id bigint := public.gic_session_teacher(p_token); v_head bytea; v_ok boolean;
BEGIN
  IF v_id IS NULL THEN RETURN json_build_object('success', false, 'expired', true); END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('nid_front', 'nid_back', 'passport') THEN
    RETURN json_build_object('success', false, 'message', 'কোন ছবি দিচ্ছেন, সেটা বেছে নিন।');
  END IF;
  SELECT coalesce(is_verified, false) AND id_due_on IS NULL AND (public.gic_teacher_papers(id) ->> 'id_ok')::boolean INTO v_ok FROM public.teachers WHERE id = v_id;
  IF v_ok THEN RETURN json_build_object('success', false, 'message', 'আপনার যাচাই শেষ হয়েছে, নতুন ছবি লাগবে না।'); END IF;
  IF p_image IS NULL OR length(p_image) > 1500000 THEN
    RETURN json_build_object('success', false, 'message', 'ছবিটি অনেক বড়। একটু ছোট ছবি দিন।');
  END IF;
  IF p_image !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' THEN
    RETURN json_build_object('success', false, 'message', 'শুধু JPG, PNG বা WEBP ছবি দেওয়া যাবে।');
  END IF;
  BEGIN v_head := substring(decode(left(substring(p_image FROM position(',' IN p_image) + 1), 64), 'base64') FROM 1 FOR 12);
  EXCEPTION WHEN OTHERS THEN RETURN json_build_object('success', false, 'message', 'ছবিটি পড়া যায়নি। অন্য একটি ছবি দিন।'); END;
  IF NOT coalesce(substring(v_head FROM 1 FOR 3) = '\xffd8ff'::bytea OR substring(v_head FROM 1 FOR 4) = '\x89504e47'::bytea
          OR (substring(v_head FROM 1 FOR 4) = '\x52494646'::bytea AND substring(v_head FROM 9 FOR 4) = '\x57454250'::bytea), false) THEN
    RETURN json_build_object('success', false, 'message', 'ছবিটি পড়া যায়নি। অন্য একটি ছবি দিন।');
  END IF;
  INSERT INTO public.gic_teacher_ids AS g (teacher_id, submitted_at, nid_front, nid_back, passport)
  VALUES (v_id, now(), CASE WHEN p_kind = 'nid_front' THEN p_image END, CASE WHEN p_kind = 'nid_back' THEN p_image END,
          CASE WHEN p_kind = 'passport' THEN p_image END)
  ON CONFLICT (teacher_id) DO UPDATE SET
    nid_front = coalesce(excluded.nid_front, g.nid_front), nid_back = coalesce(excluded.nid_back, g.nid_back),
    passport = coalesce(excluded.passport, g.passport), submitted_at = now();
  -- সময়মতো আইডি পুরো হলে সময়সীমা উঠে যায়, প্রোফাইল চালুই থাকে। তারিখের পরে দিলে অ্যাডমিনের টিক লাগে
  -- (id_due_on তখনো থাকে, যাতে শিক্ষক কারণটা দেখতে পান; টিক দিলে গার্ড সেটা মোছে)।
  IF (public.gic_teacher_papers(v_id) ->> 'id_ok')::boolean THEN
    UPDATE public.teachers SET is_verified = is_verified AND public.gic_id_due_open(id_due_on),
           id_due_on = CASE WHEN is_verified AND public.gic_id_due_open(id_due_on) THEN NULL ELSE id_due_on END
     WHERE id = v_id AND id_due_on IS NOT NULL;
  END IF;
  RETURN public.teacher_verification(p_token);
END $function$;

-- সময় পার হয়ে প্রোফাইল বন্ধ হলে, আইডি দেওয়ার পর শিক্ষক আবার চালুর অনুরোধ পাঠান
CREATE OR REPLACE FUNCTION public.teacher_request_show(p_token text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
DECLARE v_id bigint := public.gic_session_teacher(p_token);
BEGIN
  IF v_id IS NULL THEN RETURN json_build_object('success', false, 'expired', true); END IF;
  IF NOT (public.gic_teacher_papers(v_id) ->> 'id_ok')::boolean THEN
    RETURN json_build_object('success', false, 'message', 'আগে পরিচয়পত্রের ছবি দিন, তারপর অনুরোধ পাঠান।');
  END IF;
  IF (SELECT coalesce(is_verified, false) AND public.gic_id_due_open(id_due_on) FROM public.teachers WHERE id = v_id) THEN
    RETURN public.teacher_verification(p_token);
  END IF;
  INSERT INTO public.gic_teacher_ids (teacher_id, requested_at) VALUES (v_id, now())
  ON CONFLICT (teacher_id) DO UPDATE SET requested_at = now();
  RETURN public.teacher_verification(p_token);
END $function$;

-- ── ৪. ড্যাশবোর্ড ──
CREATE OR REPLACE FUNCTION public.admin_teacher_verifications(pass_code text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN coalesce((
    SELECT json_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug, 'is_active', coalesce(t.is_active, true),
             'deleted', t.deleted_at IS NOT NULL,
             'exempt', t.joined_before_id_rule AND public.gic_id_due_open(t.id_due_on), 'due_on', t.id_due_on,
             'verified', coalesce(t.is_verified, false) AND public.gic_id_due_open(t.id_due_on), 'joined_at', t.created_at,
             'has_login', l.teacher_id IS NOT NULL, 'last_login_at', l.last_login_at, 'id_submitted_at', g.submitted_at, 'requested_at', g.requested_at)
             || public.gic_teacher_papers(t.id) ORDER BY t.created_at DESC)
      FROM public.teachers t
      LEFT JOIN public.gic_teacher_logins l ON l.teacher_id = t.id
      LEFT JOIN public.gic_teacher_ids g ON g.teacher_id = t.id), '[]'::json);
END $function$;

CREATE OR REPLACE FUNCTION public.admin_teacher_papers(pass_code text, p_teacher_id bigint)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN json_build_object(
    'from_teacher', (SELECT json_build_object('nid_front', nid_front, 'nid_back', nid_back, 'passport', passport, 'submitted_at', submitted_at)
                       FROM public.gic_teacher_ids WHERE teacher_id = p_teacher_id),
    'from_application', (SELECT json_build_object('nid_front', nullif(nid_front_url, ''), 'nid_back', nullif(nid_back_url, ''),
                                'passport', nullif(passport_url, ''), 'certs', certificate_urls)
                           FROM public.teacher_applications WHERE approved_teacher_id = p_teacher_id ORDER BY created_at DESC LIMIT 1),
    'certs', coalesce((SELECT json_agg(json_build_object('title', title, 'image', image, 'status', status) ORDER BY id)
                         FROM public.gic_teacher_certificates WHERE teacher_id = p_teacher_id AND status <> 'rejected'), '[]'::json));
END $function$;

CREATE OR REPLACE FUNCTION public.admin_set_teacher_verified(pass_code text, p_teacher_id bigint, p_verified boolean)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_verified IS NULL THEN RETURN json_build_object('success', false, 'message', 'টিকের মান পাওয়া যায়নি।'); END IF;
  IF p_verified AND EXISTS (SELECT 1 FROM public.teachers WHERE id = p_teacher_id 
                    AND NOT (joined_before_id_rule AND public.gic_id_due_open(id_due_on)))
     AND NOT (public.gic_teacher_papers(p_teacher_id) ->> 'id_ok')::boolean THEN
    RETURN json_build_object('success', false, 'message', 'আইডি কার্ড (NID-এর দুই পাশ বা পাসপোর্ট) জমা নেই, তাই ভেরিফাইড করা যাচ্ছে না।');
  END IF;
  UPDATE public.teachers SET is_verified = p_verified WHERE id = p_teacher_id;
  IF NOT FOUND THEN RETURN json_build_object('success', false, 'message', 'শিক্ষক পাওয়া যায়নি।'); END IF;
  IF p_verified THEN UPDATE public.gic_teacher_ids SET requested_at = NULL WHERE teacher_id = p_teacher_id; END IF;
  RETURN json_build_object('success', true, 'verified', p_verified);
END $function$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['teacher_verification(text)', 'teacher_submit_id(text,text,text)', 'teacher_request_show(text)', 'admin_teacher_verifications(text)',
                           'admin_teacher_papers(text,bigint)', 'admin_set_teacher_verified(text,bigint,boolean)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO anon, authenticated', f);
  END LOOP;
END $$;

-- ── ৫. আগের ফাংশনে শুধু এক জায়গায় বদল (লেখা না মিললে পুরো ফাইল বাতিল হয়) ──
DO $$
DECLARE r record; d text;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    -- অনুমোদনে is_verified = false
    ('approve_teacher_application', 'p_sort_order, true, true, 5.0,', 'p_sort_order, true, false, 5.0,'),
    -- যাচাই না হলে নম্বর, সনদ, পুরোনো লিংক, র‍্যাংক, রিভিউ, আবেদন: কিছুই পাবলিক নয়
    ('gic_teacher_contact', 'WHERE coalesce(is_active, true) AND deleted_at IS NULL', 'WHERE coalesce(is_active, true) AND is_verified AND public.gic_id_due_open(id_due_on) AND deleted_at IS NULL'),
    ('gic_teacher_contact_click', 'WHERE coalesce(is_active, true) AND deleted_at IS NULL', 'WHERE coalesce(is_active, true) AND is_verified AND public.gic_id_due_open(id_due_on) AND deleted_at IS NULL'),
    ('gic_teacher_slug_redirect', 'AND t.is_active AND t.deleted_at IS NULL', 'AND t.is_active AND t.is_verified AND public.gic_id_due_open(t.id_due_on) AND t.deleted_at IS NULL'),
    ('gic_teacher_rank', 'from public.teachers t where t.is_active)', 'from public.teachers t where t.is_active and t.is_verified and public.gic_id_due_open(t.id_due_on))'),
    ('gic_teacher_public_certificates', 'and t.is_active and c.status', 'and t.is_active and t.is_verified and public.gic_id_due_open(t.id_due_on) and c.status'),
    ('submit_teacher_review', 'WHERE id = p_teacher_id AND is_active)', 'WHERE id = p_teacher_id AND is_active AND is_verified AND public.gic_id_due_open(id_due_on))'),
    ('gic_request_student_access', 'where id = p_teacher_id and is_active)', 'where id = p_teacher_id and is_active and is_verified and public.gic_id_due_open(id_due_on))'),
    -- শিক্ষকের পাতা ও ড্যাশবোর্ড যেন অবস্থাটা জানে
    ('teacher_dashboard', '''is_active'', t.is_active,', '''is_active'', t.is_active, ''is_verified'', coalesce(t.is_verified, false) and public.gic_id_due_open(t.id_due_on),'),
    ('admin_teacher_logins', 't.slug, t.is_active,', 't.slug, t.is_active, (t.is_verified and public.gic_id_due_open(t.id_due_on)) AS is_verified,')
  ) v(fn, old, new) LOOP
    SELECT pg_get_functiondef(p.oid) INTO STRICT d FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = r.fn;
    IF (length(d) - length(replace(d, r.old, ''))) / length(r.old) <> 1 THEN RAISE EXCEPTION 'pattern not found once in %', r.fn; END IF;
    EXECUTE replace(d, r.old, r.new);
  END LOOP;
END $$;

-- ── ৬. পাবলিক পড়া: চালু + যাচাই করা শিক্ষক ──
ALTER POLICY gic_teachers_public_read ON public.teachers USING (coalesce(is_active, true) AND is_verified IS TRUE AND public.gic_id_due_open(id_due_on));
