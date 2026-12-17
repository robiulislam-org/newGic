-- =====================================================================
-- GIC — ডাটাবেস নিরাপত্তা (Security Lockdown)
-- =====================================================================
-- ব্যবহারবিধি:
--   ১. আগে teacher_login_setup.sql একবার Run করে নিন।
--   ২. তারপর এই পুরো ফাইলটি Supabase → SQL Editor → New query-তে পেস্ট করে Run চাপুন।
--
-- এটা কী করে:
--   • সাইটের পাবলিক চাবি দিয়ে আর কেউ শিক্ষক/আবেদন/বুকিং/রিভিউ মুছতে বা বদলাতে পারবে না।
--   • শিক্ষকদের NID, ফোন, ঠিকানা আর অভিভাবকদের বুকিংয়ের তথ্য বাইরে থেকে পড়া যাবে না।
--   • অ্যাডমিন পাসওয়ার্ড আর বাইরে থেকে পড়া বা বদলানো যাবে না।
--   • ওয়েবসাইটের ফর্ম (শিক্ষক আবেদন, বুকিং, রিভিউ, মন্তব্য) আগের মতোই কাজ করবে।
--   • ড্যাশবোর্ডের সব কাজ চলবে অ্যাডমিন পাসওয়ার্ড যাচাই করে।
--
-- ডেটা নিরাপত্তা:
--   • কোনো টেবিল বা কোনো সারি (row) মোছে না। শুধু "কে কী করতে পারবে" সেই অনুমতি বদলায়।
--   • পুরো ফাইল একসাথে চলে: কোথাও সমস্যা হলে কিছুই বদলায় না, সব আগের মতো থাকে।
--   • আপনার এখনকার অ্যাডমিন পাসওয়ার্ড বদলায় না; ড্যাশবোর্ডে একই পাসওয়ার্ডে ঢুকবেন।
-- =====================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ── ০. ছোট সহায়ক ফাংশন ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.gic__has_table(t text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT to_regclass('public.' || t) IS NOT NULL;
$$;
CREATE OR REPLACE FUNCTION public.gic__has_col(t text, c text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = t AND column_name = c);
$$;

-- একটি টেবিলের সব পুরনো policy সরানো + বাইরের সব অনুমতি বন্ধ
CREATE OR REPLACE FUNCTION public.gic__seal(t text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE p record; r text;
BEGIN
  IF NOT public.gic__has_table(t) THEN RETURN; END IF;
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
  END LOOP;
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', t);
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON public.%I FROM %I', t, r);
    END IF;
  END LOOP;
END; $$;

-- বাইরের ব্যবহারকারীকে (anon/authenticated) নির্দিষ্ট অনুমতি দেওয়া
CREATE OR REPLACE FUNCTION public.gic__grant(t text, privs text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  IF NOT public.gic__has_table(t) THEN RETURN; END IF;
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('GRANT %s ON public.%I TO %I', privs, t, r);
    END IF;
  END LOOP;
END; $$;

CREATE OR REPLACE FUNCTION public.gic__policy(t text, name text, cmd text, expr text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF NOT public.gic__has_table(t) THEN RETURN; END IF;
  IF cmd = 'INSERT' THEN
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO PUBLIC WITH CHECK (%s)', name, t, expr);
  ELSE
    EXECUTE format('CREATE POLICY %I ON public.%I FOR %s TO PUBLIC USING (%s)', name, t, cmd, expr);
  END IF;
END; $$;

-- ── ১. অ্যাডমিন পাসওয়ার্ড এক জায়গায় আনা ────────────────────────────────
-- আগে বিভিন্ন ফাইলে পাসওয়ার্ড বিভিন্নভাবে রাখা ছিল (কোডে লেখা, admin_settings, admin_config)।
-- এখনকার যে পাসওয়ার্ডে ড্যাশবোর্ডে ঢোকেন, সেটাই খুঁজে বের করে এক জায়গায় রাখা হচ্ছে।
CREATE TABLE IF NOT EXISTS public.admin_settings (
  id integer PRIMARY KEY DEFAULT 1,
  pass_code text NOT NULL DEFAULT 'admin123',
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);

DO $$
DECLARE
  cands text[] := ARRAY[]::text[];
  extra text[];
  c text;
  ok boolean;
  cur text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.admin_settings WHERE id = 1) THEN
    cands := cands || (SELECT pass_code FROM public.admin_settings WHERE id = 1);
  END IF;
  IF public.gic__has_table('admin_config') THEN
    EXECUTE 'SELECT coalesce(array_agg(value::text), ''{}''::text[]) FROM public.admin_config WHERE key = ''admin_password''' INTO extra;
    cands := cands || extra;
  END IF;
  cands := cands || ARRAY['gicadmin786', 'admin123'];

  IF to_regprocedure('public.get_admin_auth(text)') IS NULL THEN
    cur := cands[1];
  ELSE
    FOREACH c IN ARRAY cands LOOP
      CONTINUE WHEN c IS NULL;
      EXECUTE 'SELECT public.get_admin_auth($1)' INTO ok USING c;
      IF ok THEN cur := c; EXIT; END IF;
    END LOOP;
  END IF;

  IF cur IS NULL THEN
    RAISE EXCEPTION 'GIC: বর্তমান অ্যাডমিন পাসওয়ার্ড খুঁজে পাওয়া যায়নি, তাই কিছুই বদলানো হয়নি। Claude-কে জানান।';
  END IF;

  INSERT INTO public.admin_settings (id, pass_code, updated_at) VALUES (1, cur, now())
  ON CONFLICT (id) DO UPDATE SET pass_code = EXCLUDED.pass_code;
  IF public.gic__has_table('admin_config') THEN
    UPDATE public.admin_config SET value = cur WHERE key = 'admin_password';
    IF NOT FOUND THEN INSERT INTO public.admin_config (key, value) VALUES ('admin_password', cur); END IF;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.gic_admin_pass() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pass_code FROM public.admin_settings WHERE id = 1;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_auth(pass_code text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN pass_code IS NOT NULL AND pass_code <> '' AND pass_code = public.gic_admin_pass();
END; $$;

DO $$ BEGIN
  IF to_regprocedure('public._get_admin_password()') IS NOT NULL THEN
    EXECUTE $f$CREATE OR REPLACE FUNCTION public._get_admin_password() RETURNS text
      LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $b$ SELECT public.gic_admin_pass(); $b$ $f$;
  END IF;
END $$;

-- teacher_login_setup.sql-এর অ্যাডমিন যাচাইও একই জায়গা থেকে
CREATE OR REPLACE FUNCTION public.gic_admin_ok(p_pass text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.get_admin_auth(p_pass);
$$;

-- কোডের ভেতরে সরাসরি লেখা পুরনো পাসওয়ার্ড ('gicadmin786' / 'admin123') সরিয়ে
-- এক জায়গার পাসওয়ার্ড ব্যবহার করানো
CREATE TEMP TABLE gic_rewritten(fn text) ON COMMIT DROP;
DO $$
DECLARE f record; def text;
BEGIN
  FOR f IN
    SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f'
      AND p.proname NOT IN ('get_admin_auth', 'gic_admin_pass', '_get_admin_password')
      AND (p.prosrc LIKE '%''gicadmin786''%' OR p.prosrc LIKE '%''admin123''%')
  LOOP
    def := pg_get_functiondef(f.oid);
    def := replace(def, '''gicadmin786''', 'public.gic_admin_pass()');
    def := replace(def, '''admin123''', 'public.gic_admin_pass()');
    EXECUTE def;
    INSERT INTO gic_rewritten VALUES (f.proname);
  END LOOP;
END $$;

-- পাসওয়ার্ড বদলানোর একটাই নিরাপদ উপায় (ড্যাশবোর্ড থেকে)
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.proname = 'change_admin_password' LOOP
    EXECUTE 'DROP FUNCTION ' || f.sig;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.change_admin_password(old_pass_code text, new_pass_code text) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.get_admin_auth(old_pass_code) THEN
    RETURN json_build_object('success', false, 'message', 'বর্তমান পাসওয়ার্ড সঠিক নয়।');
  END IF;
  IF new_pass_code IS NULL OR length(new_pass_code) < 10 THEN
    RETURN json_build_object('success', false, 'message', 'নতুন পাসওয়ার্ড অন্তত ১০ অক্ষরের হতে হবে।');
  END IF;
  IF new_pass_code IN ('gicadmin786', 'admin123') OR new_pass_code ~ '^[0-9]+$' THEN
    RETURN json_build_object('success', false, 'message', 'এই পাসওয়ার্ডটি খুব সহজ। অক্ষর ও সংখ্যা মিলিয়ে দিন।');
  END IF;
  UPDATE public.admin_settings SET pass_code = new_pass_code, updated_at = now() WHERE id = 1;
  IF public.gic__has_table('admin_config') THEN
    EXECUTE 'UPDATE public.admin_config SET value = $1 WHERE key = ''admin_password''' USING new_pass_code;
  END IF;
  RETURN json_build_object('success', true, 'message', 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।');
END; $$;

-- ── ২. টেবিলের অনুমতি ──────────────────────────────────────────────────
-- গোপন টেবিল: বাইরে থেকে কোনো প্রবেশ নেই (শুধু অ্যাডমিন ফাংশনের মাধ্যমে)
SELECT public.gic__seal(t) FROM unnest(ARRAY['admin_settings', 'admin_config', 'visitor_log',
  'gic_teacher_logins', 'gic_teacher_sessions', 'gic_teacher_edits']) t;

-- অ্যানালিটিক্সের view-গুলো (যেমন source_summary_view): বাইরে থেকে পড়া/লেখা বন্ধ
DO $$
DECLARE v record; r text;
BEGIN
  FOR v IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm') LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', v.relname);
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
        EXECUTE format('REVOKE ALL ON public.%I FROM %I', v.relname, r);
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- শিক্ষক: সবাই শুধু সক্রিয় শিক্ষকদের প্রোফাইল দেখতে পারবে; বদলানো/মোছা শুধু অ্যাডমিন
SELECT public.gic__seal('teachers');
SELECT public.gic__grant('teachers', 'SELECT');
SELECT public.gic__policy('teachers', 'gic_teachers_public_read', 'SELECT',
  CASE WHEN public.gic__has_col('teachers', 'is_active') THEN 'coalesce(is_active, true)' ELSE 'true' END);

-- শিক্ষক আবেদন: ওয়েবসাইট থেকে শুধু নতুন আবেদন জমা; পড়া/বদলানো/মোছা শুধু অ্যাডমিন
SELECT public.gic__seal('teacher_applications');
SELECT public.gic__grant('teacher_applications', 'INSERT');
SELECT public.gic__policy('teacher_applications', 'gic_apps_public_insert', 'INSERT',
  CASE WHEN public.gic__has_col('teacher_applications', 'status') THEN 'coalesce(status, ''pending'') = ''pending''' ELSE 'true' END
  || CASE WHEN public.gic__has_col('teacher_applications', 'approved_teacher_id') THEN ' AND approved_teacher_id IS NULL' ELSE '' END);

-- অভিভাবকের বুকিং/লিড: শুধু জমা দেওয়া যাবে
SELECT public.gic__seal('teacher_bookings');
SELECT public.gic__grant('teacher_bookings', 'INSERT');
SELECT public.gic__policy('teacher_bookings', 'gic_bookings_public_insert', 'INSERT',
  CASE WHEN public.gic__has_col('teacher_bookings', 'status') THEN 'coalesce(status, ''pending'') = ''pending''' ELSE 'true' END);

-- শিক্ষকের রিভিউ: অনুমোদিত রিভিউ সবাই দেখবে; জমা হয় RPC দিয়ে
SELECT public.gic__seal('teacher_reviews');
SELECT public.gic__grant('teacher_reviews', 'SELECT');
SELECT public.gic__policy('teacher_reviews', 'gic_treviews_public_read', 'SELECT',
  CASE WHEN public.gic__has_col('teacher_reviews', 'is_approved') THEN 'is_approved = true' ELSE 'true' END);

-- প্রতিষ্ঠানের রিভিউ ও কোর্সের মন্তব্য: সবাই দেখবে ও নতুন লিখতে পারবে; বদলানো/মোছা শুধু অ্যাডমিন
SELECT public.gic__seal('institution_reviews');
SELECT public.gic__grant('institution_reviews', 'SELECT, INSERT');
SELECT public.gic__policy('institution_reviews', 'gic_ireviews_read', 'SELECT', 'true');
SELECT public.gic__policy('institution_reviews', 'gic_ireviews_insert', 'INSERT', 'true');

SELECT public.gic__seal('course_comments');
SELECT public.gic__grant('course_comments', 'SELECT, INSERT');
SELECT public.gic__policy('course_comments', 'gic_comments_read', 'SELECT', 'true');
SELECT public.gic__policy('course_comments', 'gic_comments_insert', 'INSERT', 'true');

-- সাইটের লেখা (site_content): সবাই পড়বে; বদলানো শুধু অ্যাডমিন (save_site_content দিয়ে)
SELECT public.gic__seal('site_content');
SELECT public.gic__grant('site_content', 'SELECT');
SELECT public.gic__policy('site_content', 'gic_site_content_read', 'SELECT', 'true');

-- ভিজিটর অ্যানালিটিক্স: সাইট শুধু নতুন ইভেন্ট লিখবে; পড়া শুধু অ্যাডমিন
SELECT public.gic__seal('analytics_events');
SELECT public.gic__grant('analytics_events', 'INSERT');
SELECT public.gic__policy('analytics_events', 'gic_analytics_insert', 'INSERT', 'true');

-- শিক্ষার্থী: লিডারবোর্ডের জন্য শুধু আইডি, XP আর স্ট্রিক দেখা যাবে (নাম, ফোন, ইমেইল নয়)
SELECT public.gic__seal('students');
DO $$
DECLARE cols text; r text;
BEGIN
  IF NOT public.gic__has_table('students') THEN RETURN; END IF;
  SELECT string_agg(quote_ident(column_name), ', ') INTO cols
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'students'
    AND column_name IN ('id', 'student_id', 'xp', 'streak', 'xp_points', 'streak_days');
  IF cols IS NOT NULL THEN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
        EXECUTE format('GRANT SELECT (%s) ON public.students TO %I', cols, r);
      END IF;
    END LOOP;
    PERFORM public.gic__policy('students', 'gic_students_leaderboard', 'SELECT', 'true');
  END IF;
END $$;

-- ফ্রি কোর্সের লাইক/মন্তব্যের গণনা (আগে students টেবিলে সরাসরি লেখা হতো) — এখন নিরাপদ ফাংশন দিয়ে
CREATE OR REPLACE FUNCTION public.gic_get_course_social() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.gic__has_table('students') OR NOT public.gic__has_col('students', 'completed_chapters') THEN
    RETURN '{}'::jsonb;
  END IF;
  EXECUTE 'SELECT to_jsonb(completed_chapters) FROM public.students WHERE phone = ''global_mini_courses_data'' LIMIT 1' INTO v;
  RETURN coalesce(v, '{}'::jsonb);
END; $$;

CREATE OR REPLACE FUNCTION public.gic_like_course(p_course_id text, p_delta integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v jsonb; cur int; d int;
BEGIN
  IF NOT public.gic__has_table('students') OR NOT public.gic__has_col('students', 'completed_chapters') THEN
    RETURN '{}'::jsonb;
  END IF;
  IF p_course_id IS NULL OR p_course_id !~ '^[A-Za-z0-9_-]{1,40}$' THEN RAISE EXCEPTION 'invalid course'; END IF;
  d := CASE WHEN p_delta > 0 THEN 1 WHEN p_delta < 0 THEN -1 ELSE 0 END;
  EXECUTE 'SELECT to_jsonb(completed_chapters) FROM public.students WHERE phone = ''global_mini_courses_data'' LIMIT 1 FOR UPDATE' INTO v;
  IF v IS NULL THEN RETURN '{}'::jsonb; END IF;
  cur := greatest(coalesce((v #>> ARRAY['likes', p_course_id])::int, 0) + d, 0);
  v := jsonb_set(CASE WHEN v ? 'likes' THEN v ELSE v || '{"likes":{}}' END, ARRAY['likes', p_course_id], to_jsonb(cur));
  EXECUTE 'UPDATE public.students SET completed_chapters = $1 WHERE phone = ''global_mini_courses_data''' USING v;
  RETURN v;
END; $$;

-- ── ৩. ড্যাশবোর্ডের জন্য অ্যাডমিন ফাংশন ─────────────────────────────────
-- ড্যাশবোর্ড আগে সরাসরি টেবিলে লিখত; এখন প্রতিটি কাজ অ্যাডমিন পাসওয়ার্ড যাচাই করে এই ফাংশন দিয়ে হবে।
CREATE OR REPLACE FUNCTION public.gic_admin_db(
  pass_code text, p_table text, p_op text,
  p_values jsonb DEFAULT NULL, p_filters jsonb DEFAULT '[]'::jsonb,
  p_order jsonb DEFAULT '[]'::jsonb, p_limit integer DEFAULT NULL, p_join_teacher boolean DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  allowed jsonb := '{"teachers":["select","insert","update","delete"],
                     "teacher_applications":["select","update","delete"],
                     "teacher_bookings":["select","update","delete"],
                     "teacher_reviews":["select","update","delete"],
                     "institution_reviews":["select","delete"],
                     "analytics_events":["select"]}'::jsonb;
  w text := '';
  o text := '';
  f jsonb;
  rows jsonb := '[]'::jsonb;
  item jsonb;
  cols text;
  sets text;
  r jsonb;
  sel text;
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF NOT (allowed ? p_table) OR NOT ((allowed -> p_table) ? p_op) OR NOT public.gic__has_table(p_table) THEN
    RAISE EXCEPTION 'GIC admin: % on % is not allowed', p_op, p_table;
  END IF;

  -- ফিল্টার: [{"col":"id","op":"eq","val":5}]
  FOR f IN SELECT * FROM jsonb_array_elements(coalesce(p_filters, '[]'::jsonb)) LOOP
    IF NOT public.gic__has_col(p_table, f->>'col') THEN RAISE EXCEPTION 'unknown column %', f->>'col'; END IF;
    w := w || CASE WHEN w = '' THEN ' WHERE ' ELSE ' AND ' END ||
      CASE f->>'op'
        WHEN 'eq'    THEN format('t.%I::text = %L', f->>'col', f->>'val')
        WHEN 'neq'   THEN format('t.%I::text IS DISTINCT FROM %L', f->>'col', f->>'val')
        WHEN 'ilike' THEN format('t.%I::text ILIKE %L', f->>'col', f->>'val')
        WHEN 'gte'   THEN format('t.%I >= %L', f->>'col', f->>'val')
        WHEN 'lte'   THEN format('t.%I <= %L', f->>'col', f->>'val')
        WHEN 'is'    THEN format('t.%I IS %s', f->>'col', CASE lower(f->>'val') WHEN 'null' THEN 'NULL' WHEN 'true' THEN 'TRUE' WHEN 'false' THEN 'FALSE' ELSE 'NULL' END)
        ELSE NULL END;
    IF w IS NULL THEN RAISE EXCEPTION 'unknown filter op'; END IF;
  END LOOP;

  IF p_op IN ('update', 'delete') AND w = '' THEN
    RAISE EXCEPTION 'GIC admin: update/delete without a filter is not allowed';
  END IF;

  IF p_op = 'select' THEN
    FOR f IN SELECT * FROM jsonb_array_elements(coalesce(p_order, '[]'::jsonb)) LOOP
      IF NOT public.gic__has_col(p_table, f->>'col') THEN CONTINUE; END IF;
      o := o || CASE WHEN o = '' THEN ' ORDER BY ' ELSE ', ' END ||
           format('t.%I %s NULLS LAST', f->>'col', CASE WHEN (f->>'asc')::boolean THEN 'ASC' ELSE 'DESC' END);
    END LOOP;
    sel := 'to_jsonb(t.*)';
    IF p_join_teacher AND public.gic__has_col(p_table, 'teacher_id') THEN
      sel := 'to_jsonb(t.*) || jsonb_build_object(''teachers'', (SELECT jsonb_build_object(''name'', x.name) FROM public.teachers x WHERE x.id = t.teacher_id))';
    END IF;
    EXECUTE format('SELECT coalesce(jsonb_agg(q.j), ''[]''::jsonb) FROM (SELECT %s AS j FROM public.%I t%s%s%s) q',
                   sel, p_table, w, o, CASE WHEN p_limit IS NOT NULL THEN ' LIMIT ' || least(p_limit, 5000) ELSE ' LIMIT 5000' END)
      INTO rows;
    RETURN rows;

  ELSIF p_op = 'delete' THEN
    EXECUTE format('WITH d AS (DELETE FROM public.%I t%s RETURNING t.*) SELECT coalesce(jsonb_agg(to_jsonb(d.*)), ''[]''::jsonb) FROM d', p_table, w)
      INTO rows;
    RETURN rows;

  ELSIF p_op = 'update' THEN
    SELECT string_agg(format('%I = (v.r).%I', k, k), ', ') INTO sets
    FROM jsonb_object_keys(coalesce(p_values, '{}'::jsonb)) k
    WHERE public.gic__has_col(p_table, k) AND k NOT IN ('id', 'created_at');
    IF sets IS NULL THEN RETURN '[]'::jsonb; END IF;
    EXECUTE format('WITH v AS (SELECT jsonb_populate_record(NULL::public.%I, $1) AS r), u AS (UPDATE public.%I t SET %s FROM v%s RETURNING t.*) SELECT coalesce(jsonb_agg(to_jsonb(u.*)), ''[]''::jsonb) FROM u',
                   p_table, p_table, sets, w)
      INTO rows USING p_values;
    RETURN rows;

  ELSIF p_op = 'insert' THEN
    FOR item IN SELECT * FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_values) = 'array' THEN p_values ELSE jsonb_build_array(p_values) END) LOOP
      SELECT string_agg(format('%I', k), ', ') INTO cols
      FROM jsonb_object_keys(item) k WHERE public.gic__has_col(p_table, k);
      IF cols IS NULL THEN CONTINUE; END IF;
      EXECUTE format('INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_record(NULL::public.%I, $1) RETURNING to_jsonb(%I.*)',
                     p_table, cols, cols, p_table, p_table)
        INTO r USING item;
      rows := rows || jsonb_build_array(r);
    END LOOP;
    RETURN rows;
  END IF;
  RETURN '[]'::jsonb;
END; $$;

-- ── ৪. ফাংশনের অনুমতি ──────────────────────────────────────────────────
DO $$
DECLARE f text; r text;
BEGIN
  -- ভেতরের সহায়ক ফাংশন বাইরে থেকে চালানো যাবে না
  FOREACH f IN ARRAY ARRAY['public.gic__has_table(text)', 'public.gic__has_col(text,text)', 'public.gic__seal(text)',
                           'public.gic__grant(text,text)', 'public.gic__policy(text,text,text,text)', 'public.gic_admin_pass()',
                           'public.gic_admin_ok(text)'] LOOP
    EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC';
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', f, r); END IF;
    END LOOP;
  END LOOP;
  IF to_regprocedure('public._get_admin_password()') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public._get_admin_password() FROM PUBLIC';
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('REVOKE ALL ON FUNCTION public._get_admin_password() FROM %I', r); END IF;
    END LOOP;
  END IF;
  -- ওয়েবসাইট/ড্যাশবোর্ড যে ফাংশনগুলো ডাকে
  FOREACH f IN ARRAY ARRAY['public.get_admin_auth(text)', 'public.change_admin_password(text,text)',
                           'public.gic_get_course_social()', 'public.gic_like_course(text,integer)',
                           'public.gic_admin_db(text,text,text,jsonb,jsonb,jsonb,integer,boolean)'] LOOP
    EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC';
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f, r); END IF;
    END LOOP;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

-- ── ৫. ফলাফল ───────────────────────────────────────────────────────────
SELECT 'নিরাপত্তা সেটআপ সম্পন্ন হয়েছে ✅' AS result,
       (SELECT count(*) FROM gic_rewritten) AS "পুরনো পাসওয়ার্ড সরানো ফাংশন",
       (SELECT string_agg(tablename || ': ' || cmd, ', ' ORDER BY tablename)
          FROM pg_policies WHERE schemaname = 'public') AS "এখনকার অনুমতি";

COMMIT;
