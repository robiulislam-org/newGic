-- Urgent: four admin functions compared the password with "!=", so an EMPTY (null) password
-- skipped the check. Only the password-check line changes: it now uses get_admin_auth(),
-- which refuses null/empty. Nothing else in the functions changes. No data is touched.
DO $mig$
DECLARE r record; v_def text; v_new text;
BEGIN
  FOR r IN SELECT p.oid, p.proname FROM pg_proc p
           WHERE p.pronamespace = 'public'::regnamespace
             AND p.proname IN ('get_students_list', 'get_student_activity', 'get_analytics_summary', 'bulk_save_site_content')
  LOOP
    v_def := pg_get_functiondef(r.oid);
    v_new := regexp_replace(v_def,
      'if\s+pass_code\s*!=\s*(expected_password|_get_admin_password\(\)|public\.gic_admin_pass\(\))\s+then',
      'if not public.get_admin_auth(pass_code) then', 'gi');
    IF v_new = v_def THEN RAISE EXCEPTION 'password check not found in %', r.proname; END IF;
    EXECUTE v_new;
  END LOOP;
  IF (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('get_students_list', 'get_student_activity', 'get_analytics_summary', 'bulk_save_site_content')) <> 4 THEN
    RAISE EXCEPTION 'expected 4 functions';
  END IF;
END $mig$;
