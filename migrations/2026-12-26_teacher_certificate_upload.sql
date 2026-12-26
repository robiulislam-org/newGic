-- শিক্ষক নিজের পাতা থেকে সনদের ছবি যোগ করতে পারবেন, আর বলবেন সনদ দেখাতে রাজি কিনা।
-- কোনো পুরোনো সারির তথ্য বদলায় না: নতুন কলামগুলো ফাঁকা/ডিফল্ট নিয়ে আসে।
--   teachers.show_certificates: null = এখনো বেছে নেননি (আগের মতো অ্যাডমিনের সিদ্ধান্তই চলে),
--                                true = দেখাতে রাজি, false = রাজি নন (কোনো সনদই প্রকাশ্যে দেখাবে না)
--   gic_teacher_certificates.status: approved / pending / rejected (পুরোনো সব সারি approved)
--   gic_teacher_certificates.source: admin / teacher (পুরোনো সব সারি admin)
-- প্রকাশ্যে দেখাবে শুধু: অনুমোদিত + অ্যাডমিন "দেখান" দিয়েছেন + শিক্ষক সক্রিয় +
--   (শিক্ষক রাজি, অথবা শিক্ষক এখনো বেছে নেননি আর সনদটা অ্যাডমিন নিজে যোগ করেছেন)।
-- শিক্ষকের নিজের যোগ করা সনদ তাই শিক্ষক রাজি আর আপনার অনুমোদন, দুটো ছাড়া কখনো দেখাবে না।

ALTER TABLE public.teachers ADD COLUMN IF NOT EXISTS show_certificates boolean;
ALTER TABLE public.gic_teacher_certificates ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'approved';
ALTER TABLE public.gic_teacher_certificates ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'admin';
ALTER TABLE public.gic_teacher_certificates ADD COLUMN IF NOT EXISTS admin_note text;

CREATE OR REPLACE FUNCTION public.gic_teacher_public_certificates(p_teacher_id bigint)
 RETURNS json LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(json_build_object('title', c.title, 'image', c.image) order by c.id), '[]'::json)
    from public.gic_teacher_certificates c join public.teachers t on t.id = c.teacher_id
   where c.teacher_id = p_teacher_id and c.visible and t.is_active and c.status = 'approved'
     and coalesce(t.show_certificates, c.source = 'admin')
$function$;

CREATE OR REPLACE FUNCTION public.admin_teacher_certificates(pass_code text, p_teacher_id bigint)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'title', title, 'image', image, 'visible', visible, 'status', status, 'source', source) order by id)
                     from public.gic_teacher_certificates where teacher_id = p_teacher_id), '[]'::json);
end $function$;

-- শিক্ষকের নিজের সনদ ও সম্মতি
CREATE OR REPLACE FUNCTION public.teacher_certificates(p_token text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
declare v_id bigint := public.gic_session_teacher(p_token);
begin
  if v_id is null then return json_build_object('success', false, 'expired', true); end if;
  return json_build_object('success', true,
    'show_certificates', (select show_certificates from public.teachers where id = v_id),
    'items', coalesce((select json_agg(json_build_object('id', id, 'title', title, 'image', image, 'status', status, 'visible', visible, 'admin_note', admin_note, 'source', source) order by id)
                         from public.gic_teacher_certificates where teacher_id = v_id and (status <> 'rejected' or created_at > now() - interval '30 days')), '[]'::json));
end $function$;

CREATE OR REPLACE FUNCTION public.teacher_add_certificate(p_token text, p_title text, p_image text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
declare v_id bigint := public.gic_session_teacher(p_token); v_b64 text; v_head bytea; v_title text := left(btrim(coalesce(p_title, '')), 80);
begin
  if v_id is null then return json_build_object('success', false, 'expired', true); end if;
  if p_image is null or p_image !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' then
    return json_build_object('success', false, 'message', 'শুধু JPG, PNG বা WEBP ছবি দেওয়া যাবে।');
  end if;
  if length(p_image) > 1500000 then
    return json_build_object('success', false, 'message', 'ছবিটি অনেক বড়। একটু ছোট ছবি দিন।');
  end if;
  v_b64 := substring(p_image from position(',' in p_image) + 1);
  begin v_head := substring(decode(left(v_b64, 64), 'base64') from 1 for 12); exception when others then
    return json_build_object('success', false, 'message', 'ছবিটি পড়া যায়নি। অন্য একটি ছবি দিন।'); end;
  if not (substring(v_head from 1 for 3) = '\xffd8ff'::bytea or substring(v_head from 1 for 4) = '\x89504e47'::bytea
          or (substring(v_head from 1 for 4) = '\x52494646'::bytea and substring(v_head from 9 for 4) = '\x57454250'::bytea)) then
    return json_build_object('success', false, 'message', 'ছবিটি পড়া যায়নি। অন্য একটি ছবি দিন।');
  end if;
  if (select count(*) from public.gic_teacher_certificates where teacher_id = v_id and status <> 'rejected') >= 6 then
    return json_build_object('success', false, 'message', 'সর্বোচ্চ ৬টি সনদ রাখা যায়। নতুন দিতে চাইলে আগে অপেক্ষমাণ একটি সরিয়ে দিন।');
  end if;
  insert into public.gic_teacher_certificates (teacher_id, title, image, visible, status, source)
  values (v_id, v_title, p_image, false, 'pending', 'teacher');
  return json_build_object('success', true);
end $function$;

CREATE OR REPLACE FUNCTION public.teacher_remove_certificate(p_token text, p_id bigint)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
declare v_id bigint := public.gic_session_teacher(p_token);
begin
  if v_id is null then return json_build_object('success', false, 'expired', true); end if;
  delete from public.gic_teacher_certificates where id = p_id and teacher_id = v_id and source = 'teacher' and status in ('pending', 'rejected');
  if not found then return json_build_object('success', false, 'message', 'এটা সরানো যাবে না।'); end if;
  return json_build_object('success', true);
end $function$;

CREATE OR REPLACE FUNCTION public.teacher_set_certificate_consent(p_token text, p_agree boolean)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
declare v_id bigint := public.gic_session_teacher(p_token);
begin
  if v_id is null then return json_build_object('success', false, 'expired', true); end if;
  update public.teachers set show_certificates = coalesce(p_agree, false) where id = v_id;
  return json_build_object('success', true, 'show_certificates', coalesce(p_agree, false));
end $function$;

-- অ্যাডমিন: শিক্ষকের জমা দেওয়া সনদ দেখা ও অনুমোদন
CREATE OR REPLACE FUNCTION public.admin_pending_teacher_certificates(pass_code text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  return coalesce((select json_agg(json_build_object('id', c.id, 'teacher_id', c.teacher_id, 'teacher_name', t.name, 'title', c.title, 'image', c.image,
                                                     'created_at', c.created_at, 'show_certificates', t.show_certificates) order by c.created_at)
                     from public.gic_teacher_certificates c join public.teachers t on t.id = c.teacher_id where c.status = 'pending'), '[]'::json);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_review_teacher_certificate(pass_code text, p_id bigint, p_approve boolean, p_note text DEFAULT NULL)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  update public.gic_teacher_certificates
     set status = case when p_approve then 'approved' else 'rejected' end,
         visible = coalesce(p_approve, false),
         admin_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_id and status = 'pending';
  if not found then return json_build_object('success', false, 'message', 'এই সনদটা আর অপেক্ষায় নেই।'); end if;
  return json_build_object('success', true);
end $function$;

REVOKE ALL ON FUNCTION public.teacher_certificates(text), public.teacher_add_certificate(text, text, text), public.teacher_remove_certificate(text, bigint),
  public.teacher_set_certificate_consent(text, boolean), public.admin_pending_teacher_certificates(text), public.admin_review_teacher_certificate(text, bigint, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.teacher_certificates(text), public.teacher_add_certificate(text, text, text), public.teacher_remove_certificate(text, bigint),
  public.teacher_set_certificate_consent(text, boolean), public.admin_pending_teacher_certificates(text), public.admin_review_teacher_certificate(text, bigint, boolean, text) TO anon, authenticated;
