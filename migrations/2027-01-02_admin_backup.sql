-- ড্যাশবোর্ডের ব্যাকআপ বোতাম (২ জানুয়ারি ২০২৭)
-- শুধু পড়ে, কিছু বদলায় না। অ্যাডমিন পাসওয়ার্ড ছাড়া কিছু দেয় না।
-- p_table না দিলে: টেবিলের তালিকা, কত সারি আর একবারে কত সারি আনা নিরাপদ (৩ সেকেন্ডের সীমার ভেতরে)।
-- p_table দিলে: সেই টেবিলের p_from থেকে p_limit সারি, আসল ক্রমে।
-- কখনো যায় না: পাসওয়ার্ড, লগইন সেশন, গোপন টোকেন, শিক্ষকের পিনের হ্যাশ।
-- p_ids = false হলে NID আর পাসপোর্টের নম্বর ও ছবিও বাদ থাকে।
CREATE OR REPLACE FUNCTION public.admin_backup(pass_code text, p_table text DEFAULT NULL, p_from integer DEFAULT 0, p_limit integer DEFAULT 100, p_ids boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE
  hidden text[] := ARRAY['admin_config', 'admin_settings', 'gic_pay_sms_token', 'gic_teacher_sessions', 'gic_review_invites'];
  drop_cols text[] := ARRAY['pin_hash', 'pass_code', 'token_hash'];
  id_cols text[] := ARRAY['nid_number', 'nid_front_url', 'nid_back_url', 'passport_url', 'nid_front', 'nid_back', 'passport'];
  t record; n bigint; ord text; out_rows jsonb; list jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_table IS NULL THEN
    FOR t IN SELECT c.oid, c.relname, pg_total_relation_size(c.oid) AS sz FROM pg_class c
              WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relname <> ALL (hidden) ORDER BY c.relname LOOP
      EXECUTE format('SELECT count(*) FROM public.%I', t.relname) INTO n;
      list := list || jsonb_build_object('name', t.relname, 'rows', n,
        'batch', greatest(1, least(3000, (1200000 / greatest(300, t.sz / greatest(n, 1)))::int)));
    END LOOP;
    RETURN list;
  END IF;
  IF p_table = ANY (hidden) OR NOT EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relname = p_table) THEN
    RAISE EXCEPTION 'GIC backup: % is not allowed', p_table;
  END IF;
  SELECT string_agg(format('t.%I', a.attname), ', ' ORDER BY a.attnum) INTO ord
    FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
   WHERE i.indrelid = format('public.%I', p_table)::regclass AND i.indisprimary;
  IF p_ids THEN id_cols := ARRAY[]::text[]; END IF;
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(q.*) - $1), ''[]''::jsonb) FROM (SELECT * FROM public.%I t ORDER BY %s OFFSET %s LIMIT %s) q',
                 p_table, coalesce(ord, 't.ctid'), greatest(0, p_from), greatest(1, least(p_limit, 5000)))
    INTO out_rows USING drop_cols || id_cols;
  RETURN out_rows;
END $fn$;
REVOKE ALL ON FUNCTION public.admin_backup(text, text, integer, integer, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_backup(text, text, integer, integer, boolean) TO anon, authenticated, service_role;
