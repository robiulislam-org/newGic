-- ইলম পয়েন্ট: ৫০০ পয়েন্টে একটি প্রিমিয়াম কোর্স, ১০০০ পয়েন্টে উপহারের আবেদন (২৪ ডিসেম্বর ২০২৬)
-- আগের কোনো আবেদন বা খোলা কোর্স বদলায় না। বাতিল হওয়া আবেদনের পয়েন্ট ব্যালেন্সে ফেরত আসে
-- (gic_points_balance শুধু অনুমোদিত ও অপেক্ষমাণ আবেদন বাদ দেয়, এটা আগের মতোই)।

ALTER TABLE public.gic_gift_requests DROP CONSTRAINT IF EXISTS gic_gift_requests_gift_choice_check;
ALTER TABLE public.gic_gift_requests ADD CONSTRAINT gic_gift_requests_gift_choice_check
  CHECK (gift_choice = ANY (ARRAY['book', 'course', 'cash', 'gift']));

CREATE OR REPLACE FUNCTION public.gic_my_rewards()
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_email text := public.gic_auth_email();
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('logged_in', false); END IF;
  RETURN json_build_object(
    'logged_in', true,
    'balance', public.gic_points_balance(v_email),
    'earned', coalesce((SELECT sum(points) FROM public.gic_point_events WHERE email = v_email), 0),
    'chapters', (SELECT count(*) FROM public.gic_point_events WHERE email = v_email AND chapter_index >= 0 AND correct),
    'courses_done', (SELECT count(*) FROM public.gic_point_events WHERE email = v_email AND chapter_index = -1),
    'goal', 500, 'tiers', json_build_object('course', 500, 'gift', 1000),
    'requests', coalesce((SELECT json_agg(json_build_object('id', id, 'gift', gift_choice, 'status', status, 'note', admin_note, 'created_at', created_at) ORDER BY created_at DESC)
                          FROM public.gic_gift_requests WHERE email = v_email), '[]'::json)
  );
END $function$;

CREATE OR REPLACE FUNCTION public.gic_redeem_course(p_course_id integer)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_email text := public.gic_auth_email(); v_title text; v_req bigint; v_grant bigint;
        v_cost constant integer := 500;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('success', false, 'message', 'আগে Google দিয়ে লগইন করুন।'); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('gic_points:' || v_email));
  IF public.gic_student_blocked(v_email) THEN
    RETURN json_build_object('success', false, 'message', 'এই অ্যাকাউন্টে পয়েন্ট ব্যবহার বন্ধ আছে। প্রয়োজনে WhatsApp-এ যোগাযোগ করুন।');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.students WHERE lower(email) = v_email) THEN
    RETURN json_build_object('success', false, 'message', 'অ্যাকাউন্ট পাওয়া যায়নি, আবার লগইন করুন।');
  END IF;
  IF p_course_id IS NULL OR p_course_id <= 0 THEN
    RETURN json_build_object('success', false, 'message', 'একটি কোর্স বেছে নিন।');
  END IF;
  SELECT title INTO v_title FROM public.gic_course_catalog WHERE course_id = p_course_id AND coalesce(is_active, true);
  IF v_title IS NULL THEN RETURN json_build_object('success', false, 'message', 'কোর্সটি পাওয়া যায়নি।'); END IF;
  IF EXISTS (SELECT 1 FROM public.gic_email_access WHERE lower(email) = v_email AND course_id IN (p_course_id, 0)
               AND NOT revoked AND (expires_at IS NULL OR expires_at > now()))
     OR EXISTS (SELECT 1 FROM public.gic_course_access WHERE lower(coalesce(email, '')) = v_email AND course_id IN (p_course_id, 0)
               AND NOT revoked) THEN
    RETURN json_build_object('success', false, 'message', 'এই কোর্সটি আপনার জন্য আগে থেকেই খোলা আছে।');
  END IF;
  IF public.gic_points_balance(v_email) < v_cost THEN
    RETURN json_build_object('success', false, 'message', 'প্রিমিয়াম কোর্স নিতে ' || v_cost || ' ইলম পয়েন্ট লাগবে।');
  END IF;
  INSERT INTO public.gic_gift_requests (email, full_name, phone, gift_choice, note, points_cost, status, admin_note, reviewed_at)
  VALUES (v_email, '', '', 'course', 'auto:' || p_course_id, v_cost, 'approved', 'পয়েন্ট দিয়ে খোলা: ' || v_title, now())
  RETURNING id INTO v_req;
  INSERT INTO public.gic_email_access (email, course_id, source, note)
  VALUES (v_email, p_course_id, 'points', 'gift_request:' || v_req)
  RETURNING id INTO v_grant;
  RETURN json_build_object('success', true, 'course_id', p_course_id, 'title', v_title,
    'balance', public.gic_points_balance(v_email),
    'message', 'মাশাআল্লাহ! "' || v_title || '" কোর্সটি আপনার জন্য খুলে গেছে।');
END $function$;

-- ১০০০ পয়েন্টে উপহারের আবেদন। কোন উপহার দেওয়া হবে, তা GIC যাচাই করে ঠিক করে।
CREATE OR REPLACE FUNCTION public.gic_request_gift(p_name text, p_phone text, p_choice text, p_note text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_email text := public.gic_auth_email(); v_phone text; v_cost constant integer := 1000;
BEGIN
  IF v_email IS NULL THEN RETURN json_build_object('success', false, 'message', 'আগে Google দিয়ে লগইন করুন।'); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('gic_points:' || v_email));
  IF public.gic_student_blocked(v_email) THEN RETURN json_build_object('success', false, 'message', 'এই অ্যাকাউন্টে পুরস্কারের আবেদন বন্ধ আছে। প্রয়োজনে WhatsApp-এ যোগাযোগ করুন।'); END IF;
  IF EXISTS (SELECT 1 FROM public.gic_gift_requests WHERE email = v_email AND status = 'pending') THEN
    RETURN json_build_object('success', false, 'message', 'আপনার একটি আবেদন যাচাইয়ের অপেক্ষায় আছে।');
  END IF;
  IF p_choice = 'course' THEN
    RETURN json_build_object('success', false, 'message', 'প্রিমিয়াম কোর্স আবেদন ছাড়াই সরাসরি পয়েন্ট দিয়ে নেওয়া যায়।');
  END IF;
  IF p_choice IS DISTINCT FROM 'gift' THEN
    RETURN json_build_object('success', false, 'message', 'পাতাটি আবার খুলে আবেদন করুন।');
  END IF;
  IF public.gic_points_balance(v_email) < v_cost THEN
    RETURN json_build_object('success', false, 'message', 'উপহারের আবেদন করতে ' || v_cost || ' ইলম পয়েন্ট লাগবে।');
  END IF;
  IF p_name IS NULL OR length(btrim(p_name)) < 2 OR length(p_name) > 80 THEN
    RETURN json_build_object('success', false, 'message', 'আপনার পূর্ণ নাম লিখুন।');
  END IF;
  v_phone := regexp_replace(translate(coalesce(p_phone, ''), '০১২৩৪৫৬৭৮৯', '0123456789'), '[^0-9]', '', 'g');
  IF v_phone LIKE '880%' AND length(v_phone) = 13 THEN v_phone := substr(v_phone, 3); END IF;
  IF v_phone !~ '^01[3-9][0-9]{8}$' THEN
    RETURN json_build_object('success', false, 'message', 'সঠিক মোবাইল নম্বর দিন।');
  END IF;
  IF EXISTS (SELECT 1 FROM public.gic_gift_requests WHERE phone = v_phone AND email <> v_email AND status IN ('pending', 'approved')) THEN
    RETURN json_build_object('success', false, 'message', 'এই মোবাইল নম্বর দিয়ে অন্য অ্যাকাউন্ট থেকে আবেদন করা হয়েছে।');
  END IF;
  INSERT INTO public.gic_gift_requests (email, full_name, phone, gift_choice, note, points_cost)
  VALUES (v_email, btrim(p_name), v_phone, 'gift', left(coalesce(p_note, ''), 300), v_cost);
  RETURN json_build_object('success', true,
    'message', 'আবেদন জমা হয়েছে। আপনার পড়াশোনা যাচাই করে কোন উপহার দেওয়া হবে, তা WhatsApp-এ জানানো হবে, ইনশাআল্লাহ। আবেদন বাতিল হলে পয়েন্ট ফেরত আসবে।');
END $function$;
