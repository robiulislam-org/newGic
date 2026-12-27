-- শিক্ষকের WhatsApp-এ কে, কবে, কতবার চাপ দিলেন।
-- কোনো পুরোনো সারি বদলায় বা মোছে না।
--   gic_teacher_contact_click : লগইন করা শিক্ষার্থীকে শিক্ষকের নম্বর দেয় এবং ক্লিকটা সার্ভারেই
--                               যাচাই করা ইমেইলসহ লিখে রাখে (ব্রাউজারের পাঠানো ইমেইলে ভরসা করে না)।
--   admin_teacher_contact_clicks : শুধু অ্যাডমিন পাসওয়ার্ড দিয়ে তালিকা দেখায়।
--   analytics_events-এ বাইরে থেকে ইমেইলসহ 'teacher_contact' লেখা বন্ধ, যাতে কেউ অন্যের নামে ক্লিক বসাতে না পারে।
-- পুরোনো gic_teacher_contact আগের মতোই থাকে (যাদের ফোনে পুরোনো পাতা খোলা, তাদের জন্য)।

CREATE INDEX IF NOT EXISTS analytics_events_visitor_idx ON public.analytics_events (visitor_id, created_at);

ALTER POLICY gic_analytics_insert ON public.analytics_events
  WITH CHECK (event_type IS DISTINCT FROM 'teacher_contact' OR coalesce(student_email, '') = '');

CREATE OR REPLACE FUNCTION public.gic_teacher_contact_click(p_teacher text, p_visitor text DEFAULT NULL)
 RETURNS json LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_email text := public.gic_auth_email(); v_id bigint; v_wa text; v_vis text;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('ok', false, 'reason', 'login'); END IF;
  IF public.gic_student_blocked(v_email) THEN RETURN json_build_object('ok', false, 'reason', 'blocked'); END IF;
  SELECT id, whatsapp INTO v_id, v_wa FROM public.teachers
   WHERE coalesce(is_active, true) AND deleted_at IS NULL
     AND (slug = p_teacher OR id::text = p_teacher)
   LIMIT 1;
  IF v_id IS NOT NULL THEN
    -- লেখা ব্যর্থ হলেও যোগাযোগ যেন আটকে না যায়
    BEGIN
      v_vis := CASE WHEN p_visitor ~ '^[A-Za-z0-9_-]{3,64}$' THEN p_visitor ELSE '' END;
      IF (SELECT count(*) FROM public.analytics_events
           WHERE event_type = 'teacher_contact' AND student_email = v_email
             AND created_at > now() - interval '1 day') < 200 THEN
        INSERT INTO public.analytics_events (event_type, page, visitor_id, student_email)
        VALUES ('teacher_contact', 'teacher-' || v_id, v_vis, v_email);
      END IF;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END IF;
  RETURN json_build_object('ok', true, 'whatsapp', coalesce(v_wa, ''));
END $function$;
REVOKE ALL ON FUNCTION public.gic_teacher_contact_click(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gic_teacher_contact_click(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_teacher_contact_clicks(pass_code text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_owner constant text := 'globalic2024@gmail.com';  -- সাইটের নীতিমালায় প্রকাশিত ঠিকানা
BEGIN
  IF NOT public.get_admin_auth(pass_code) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN json_build_object(
    'teachers', coalesce((SELECT json_agg(json_build_object('id', t.id, 'name', t.name) ORDER BY t.name)
                            FROM public.teachers t WHERE t.is_active AND t.deleted_at IS NULL), '[]'::json),
    'clicks', coalesce((SELECT json_agg(x ORDER BY x.at DESC) FROM (
      SELECT c.id, c.teacher_id, t.name AS teacher_name, c.at, c.visitor, c.ip, c.ua,
             m.email, (c.own_email IS NOT NULL) AS verified,
             coalesce(nullif(btrim(s.display_name), ''), nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), '') AS name,
             nullif(nullif(coalesce(n.city, c.city), 'Unknown'), '') AS city,
             (coalesce(m.email, '') = v_owner OR EXISTS (SELECT 1 FROM public.analytics_events o
                WHERE c.visitor <> '' AND o.visitor_id = c.visitor AND lower(o.student_email) = v_owner)) AS is_owner,
             (ta.is_teacher IS TRUE) AS is_teacher,
             (ta.is_self IS TRUE) AS is_self
        FROM (SELECT e.id, substring(e.page FROM 9)::bigint AS teacher_id, e.created_at AS at,
                     coalesce(e.visitor_id, '') AS visitor, coalesce(e.ip_address, '') AS ip,
                     coalesce(e.user_agent, '') AS ua, e.city,
                     nullif(lower(btrim(e.student_email)), '') AS own_email
                FROM public.analytics_events e
               WHERE e.event_type = 'teacher_contact' AND e.page ~ '^teacher-[0-9]{1,15}$'
               ORDER BY e.created_at DESC LIMIT 3000) c
        LEFT JOIN public.teachers t ON t.id = c.teacher_id
        -- আগের ক্লিকে ইমেইল লেখা হয়নি: একই ডিভাইসে ১০ মিনিটের মধ্যে যে লগইন ছিল, সেটা মেলানো
        LEFT JOIN LATERAL (SELECT lower(e2.student_email) AS email FROM public.analytics_events e2
               WHERE c.own_email IS NULL AND c.visitor <> '' AND e2.visitor_id = c.visitor
                 AND coalesce(e2.student_email, '') <> ''
                 AND e2.created_at BETWEEN c.at - interval '10 minutes' AND c.at + interval '10 minutes'
               ORDER BY abs(extract(epoch FROM e2.created_at - c.at)) LIMIT 1) near ON true
        LEFT JOIN LATERAL (SELECT coalesce(c.own_email, near.email) AS email) m ON true
        LEFT JOIN LATERAL (SELECT e3.city FROM public.analytics_events e3
               WHERE c.visitor <> '' AND e3.visitor_id = c.visitor
                 AND coalesce(e3.city, '') NOT IN ('', 'Unknown')
                 AND e3.created_at BETWEEN c.at - interval '1 hour' AND c.at + interval '1 hour'
               ORDER BY abs(extract(epoch FROM e3.created_at - c.at)) LIMIT 1) n ON true
        LEFT JOIN LATERAL (SELECT s1.display_name FROM public.students s1
               WHERE lower(s1.email) = m.email LIMIT 1) s ON true
        LEFT JOIN LATERAL (SELECT u1.raw_user_meta_data FROM auth.users u1
               WHERE lower(u1.email) = m.email LIMIT 1) u ON true
        LEFT JOIN LATERAL (SELECT true AS is_teacher, bool_or(a.approved_teacher_id = c.teacher_id) AS is_self
                FROM public.teacher_applications a
               WHERE m.email IS NOT NULL AND lower(btrim(a.email)) = m.email HAVING count(*) > 0) ta ON true
    ) x), '[]'::json));
END $function$;
REVOKE ALL ON FUNCTION public.admin_teacher_contact_clicks(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_teacher_contact_clicks(text) TO anon, authenticated;
