-- শিক্ষকের নিজের ইউজারনেম (প্রোফাইল লিংক) — ২৩ ডিসেম্বর ২০২৬
-- শুধু ইংরেজি ছোট হাতের অক্ষর, সংখ্যা আর হাইফেন। অফিশিয়াল দেখায় এমন নাম নেওয়া যাবে না।
-- ৭ দিনে একবারের বেশি বদলানো যায় না। পুরনো নামের লিংক নতুন প্রোফাইলে চলে যায়।

CREATE TABLE IF NOT EXISTS public.gic_teacher_slug_history (
  old_slug   text PRIMARY KEY,
  teacher_id bigint NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  changed_at timestamptz NOT NULL DEFAULT now(),
  by_teacher boolean NOT NULL DEFAULT false
);
ALTER TABLE public.gic_teacher_slug_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gic_teacher_slug_history FROM anon, authenticated;
CREATE INDEX IF NOT EXISTS gic_teacher_slug_history_tid ON public.gic_teacher_slug_history (teacher_id, changed_at);

-- স্লাগ যেভাবেই বদলাক (শিক্ষক বা ড্যাশবোর্ড), পুরনোটা ইতিহাসে রাখা হয়
CREATE OR REPLACE FUNCTION public.gic_teacher_slug_track()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.slug IS DISTINCT FROM NEW.slug THEN
    IF coalesce(OLD.slug, '') <> '' THEN
      INSERT INTO public.gic_teacher_slug_history (old_slug, teacher_id, changed_at, by_teacher)
      VALUES (OLD.slug, NEW.id, now(), coalesce(current_setting('gic.slug_by_teacher', true), '') = '1')
      ON CONFLICT (old_slug) DO UPDATE SET teacher_id = EXCLUDED.teacher_id, changed_at = EXCLUDED.changed_at, by_teacher = EXCLUDED.by_teacher;
    END IF;
    -- নিজের পুরনো নামে ফিরে গেলে সেটা আর ইতিহাসে রাখার দরকার নেই
    DELETE FROM public.gic_teacher_slug_history WHERE old_slug = NEW.slug;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS gic_teacher_slug_track ON public.teachers;
CREATE TRIGGER gic_teacher_slug_track AFTER UPDATE OF slug ON public.teachers
  FOR EACH ROW EXECUTE FUNCTION public.gic_teacher_slug_track();

-- ইউজারনেম ঠিক আছে কিনা (কারণসহ)
CREATE OR REPLACE FUNCTION public.gic_username_problem(p_name text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE v text := coalesce(p_name, ''); seg text;
BEGIN
  IF v !~ '^[a-z0-9-]+$' THEN RETURN 'শুধু ইংরেজি ছোট হাতের অক্ষর (a-z), সংখ্যা (0-9) আর হাইফেন (-) দিন।'; END IF;
  IF length(v) < 4 OR length(v) > 30 THEN RETURN 'ইউজারনেম ৪ থেকে ৩০ অক্ষরের হতে হবে।'; END IF;
  IF v !~ '[a-z]' THEN RETURN 'অন্তত একটি ইংরেজি অক্ষর থাকতে হবে।'; END IF;
  IF v ~ '^-|-$|--' THEN RETURN 'হাইফেন শুরুতে, শেষে বা পাশাপাশি দুটো দেওয়া যাবে না।'; END IF;
  IF v ~ '(admin|globalislamic|islamiccare|official|moderator|support|helpdesk|customer-?care)' THEN
    RETURN 'এই নামটি অফিশিয়াল দেখায়, তাই নেওয়া যাবে না।';
  END IF;
  FOREACH seg IN ARRAY string_to_array(v, '-') LOOP
    IF seg ~ '^gic' THEN RETURN 'এই নামটি অফিশিয়াল দেখায়, তাই নেওয়া যাবে না।'; END IF;
    IF seg IN ('staff','team','owner','root','system','verified','help','info','contact','service','services',
      'teacher','teachers','student','students','course','courses','free','login','logout','signup','register','dashboard',
      'api','www','mail','about','policy','privacy','terms','review','reviews','verify','tools','library','game','games',
      'blog','news','apply','join','share','settings','profile','account','test','null','undefined') AND v = seg THEN
      RETURN 'এই নামটি সাইটের নিজের কাজে লাগে, অন্য নাম বেছে নিন।';
    END IF;
  END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.gic_username_problem(text) FROM PUBLIC, anon, authenticated;

-- লগইন করা শিক্ষক নিজের ইউজারনেম বসান
CREATE OR REPLACE FUNCTION public.teacher_set_username(p_token text, p_username text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id bigint; v_cur text; v_new text; v_prob text; v_next timestamptz;
BEGIN
  v_id := public.gic_session_teacher(p_token);
  IF v_id IS NULL THEN RETURN json_build_object('success', false, 'expired', true, 'message', 'আবার লগইন করুন।'); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('gic_teacher_username'));
  SELECT slug INTO v_cur FROM public.teachers WHERE id = v_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN json_build_object('success', false, 'message', 'প্রোফাইল পাওয়া যায়নি।'); END IF;
  v_new := lower(btrim(coalesce(p_username, '')));
  IF v_new = v_cur THEN RETURN json_build_object('success', true, 'slug', v_cur, 'unchanged', true); END IF;
  v_prob := public.gic_username_problem(v_new);
  IF v_prob IS NOT NULL THEN RETURN json_build_object('success', false, 'message', v_prob); END IF;
  IF EXISTS (SELECT 1 FROM public.teachers WHERE lower(slug) = v_new AND id <> v_id)
     OR EXISTS (SELECT 1 FROM public.gic_teacher_slug_history WHERE old_slug = v_new AND teacher_id <> v_id) THEN
    RETURN json_build_object('success', false, 'message', 'এই ইউজারনেমটি আগে থেকেই নেওয়া। অন্য নাম দিন।');
  END IF;
  SELECT max(changed_at) + interval '7 days' INTO v_next
    FROM public.gic_teacher_slug_history WHERE teacher_id = v_id AND by_teacher;
  IF v_next IS NOT NULL AND v_next > now() THEN
    RETURN json_build_object('success', false, 'message',
      'সপ্তাহে একবারের বেশি ইউজারনেম বদলানো যায় না। আবার বদলাতে পারবেন ' || to_char(v_next AT TIME ZONE 'Asia/Dhaka', 'DD-MM-YYYY, HH12:MI AM') || '-এর পর।');
  END IF;
  PERFORM set_config('gic.slug_by_teacher', '1', true);
  UPDATE public.teachers SET slug = v_new WHERE id = v_id;
  PERFORM set_config('gic.slug_by_teacher', '', true);
  RETURN json_build_object('success', true, 'slug', v_new, 'next_change_at', now() + interval '7 days');
END $$;
REVOKE ALL ON FUNCTION public.teacher_set_username(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.teacher_set_username(text, text) TO anon, authenticated;

-- শিক্ষকের পাতায় দেখানোর জন্য: এখন বদলানো যাবে কিনা
CREATE OR REPLACE FUNCTION public.teacher_username_info(p_token text)
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id bigint; v_next timestamptz;
BEGIN
  v_id := public.gic_session_teacher(p_token);
  IF v_id IS NULL THEN RETURN json_build_object('success', false, 'expired', true); END IF;
  SELECT max(changed_at) + interval '7 days' INTO v_next FROM public.gic_teacher_slug_history WHERE teacher_id = v_id AND by_teacher;
  RETURN json_build_object('success', true, 'slug', (SELECT slug FROM public.teachers WHERE id = v_id),
    'can_change', v_next IS NULL OR v_next <= now(), 'next_change_at', CASE WHEN v_next > now() THEN v_next END);
END $$;
REVOKE ALL ON FUNCTION public.teacher_username_info(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.teacher_username_info(text) TO anon, authenticated;

-- পুরনো লিংক: পুরনো ইউজারনেম থেকে এখনকার ইউজারনেম (শুধু সক্রিয় শিক্ষক)
CREATE OR REPLACE FUNCTION public.gic_teacher_slug_redirect(p_slug text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.slug FROM public.gic_teacher_slug_history h
  JOIN public.teachers t ON t.id = h.teacher_id
  WHERE h.old_slug = lower(btrim(coalesce(p_slug, ''))) AND t.is_active AND t.deleted_at IS NULL
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.gic_teacher_slug_redirect(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.gic_teacher_slug_redirect(text) TO anon, authenticated;
