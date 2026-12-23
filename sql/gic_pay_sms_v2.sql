-- GIC: SMS পেমেন্ট যাচাইয়ে বাড়তি সুরক্ষা
-- ১) SMS-এর পুরো ধরন মিলতে হবে (সব ঘর থাকতে হবে, টাকা দুই দশমিকে, নম্বর ১১ অঙ্কের, তারিখ-সময়), আর SMS-এর সময় ২ দিনের বেশি পুরোনো হলে বাতিল
-- ২) যেকোনো কোর্স বা বান্ডেল নিজে থেকে খোলে, যদি TrxID মেলে আর টাকা দামের সমান বা বেশি হয় (তাঁর সিদ্ধান্ত)
-- ৩) দিনে কতগুলো নিজে থেকে খুলবে তার কোনো সীমা নেই (তাঁর সিদ্ধান্ত)
-- ৪) অ্যাডমিনে দিনের নিজে থেকে খোলা অর্ডারের তালিকা

create or replace function public.gic_pay_try_match(p_order_id bigint)
returns text language plpgsql security definer set search_path to 'public' as $$
declare o public.gic_course_orders%rowtype; s public.gic_pay_sms%rowtype; v_code text;
begin
  select * into o from gic_course_orders where id = p_order_id for update;
  if not found or o.status <> 'pending' then return null; end if;
  select p.* into s from gic_pay_sms p
   where p.trx_id = upper(o.trx_id) and p.used_order is null
   for update of p;
  if not found then return null; end if;
  if s.method <> o.method and o.method <> 'other' then return null; end if;
  if s.amount < o.amount then
    update gic_course_orders set admin_note = 'SMS মিলেছে কিন্তু টাকা কম: ৳' || s.amount::int || ' (দাম ৳' || o.amount || ')' where id = o.id;
    return null;
  end if;
  v_code := public.gic_new_access_code();
  insert into gic_course_access (code, course_id, order_id, phone) values (v_code, o.course_id, o.id, o.phone);
  update gic_course_orders set status = 'approved', access_code = v_code,
         admin_note = 'নিজে থেকে যাচাই: ' || s.method || ' SMS, ৳' || s.amount::int, reviewed_at = now()
   where id = o.id;
  update gic_pay_sms set used_order = o.id, used_at = now() where id = s.id;
  return v_code;
end $$;
revoke all on function public.gic_pay_try_match(bigint) from public, anon, authenticated;

create or replace function public.gic_sms_ingest(p_token text, p_from text, p_text text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_hash text; v_from text := lower(coalesce(p_from, '')); v_t text;
        v_method text; v_trx text; v_amt numeric; v_when timestamp; v_m text[]; o record; v_new bigint;
begin
  select token_hash into v_hash from gic_pay_sms_token where id = 1;
  if v_hash is null or p_token is null or length(p_token) < 32
     or encode(extensions.digest(p_token, 'sha256'), 'hex') <> v_hash then
    return json_build_object('ok', false, 'why', 'token');
  end if;
  update gic_pay_sms_token set last_used = now() where id = 1;
  if length(coalesce(p_text, '')) > 1000 then return json_build_object('ok', false, 'why', 'long'); end if;
  v_t := btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));

  if v_from in ('bkash', '16247') then v_method := 'bkash';
  elsif v_from in ('nagad', '16167') then v_method := 'nagad';
  else return json_build_object('ok', false, 'why', 'sender'); end if;

  if v_method = 'bkash' then
    -- "You have received Tk 500.00 from 01XXXXXXXXX. [Ref ...] Fee Tk 0.00. Balance Tk 1,234.56. TrxID ABC123XYZ at 23/12/2026 18:03"
    -- "Cash In Tk 500.00 from 01XXXXXXXXX successful. Fee Tk 0.00. Balance Tk 1,234.56. TrxID ABC123XYZ at 23/12/2026 18:03"
    v_m := regexp_match(v_t,
      '^(?:You have received Tk ([0-9]{1,3}(?:,[0-9]{2,3})*\.[0-9]{2}) from 01[3-9][0-9]{8}\.|Cash In Tk ([0-9]{1,3}(?:,[0-9]{2,3})*\.[0-9]{2}) from 01[3-9][0-9]{8} successful\.)'
      || '(?: Ref .{0,60}?\.)? Fee Tk [0-9,]+\.[0-9]{2}\. Balance Tk [0-9,]+\.[0-9]{2}\. TrxID ([A-Z0-9]{8,12}) at ([0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2})');
    if v_m is null then return json_build_object('ok', false, 'why', 'format'); end if;
    v_amt := replace(coalesce(v_m[1], v_m[2]), ',', '')::numeric; v_trx := v_m[3];
    v_when := to_timestamp(v_m[4], 'DD/MM/YYYY HH24:MI')::timestamp;
  else
    -- "Money Received. Amount: Tk 500.00. Sender: 01XXXXXXXXX. TxnID: 72J9KA21. Ref: ... 23/12/2026 18:03"
    if v_t !~ '^Money Received\.' then return json_build_object('ok', false, 'why', 'format'); end if;
    v_m := regexp_match(v_t, 'Amount: Tk ([0-9]{1,3}(?:,[0-9]{2,3})*\.[0-9]{2})\.?');
    if v_m is null then return json_build_object('ok', false, 'why', 'format'); end if;
    v_amt := replace(v_m[1], ',', '')::numeric;
    if v_t !~ 'Sender: 01[3-9][0-9]{8}\.?' then return json_build_object('ok', false, 'why', 'format'); end if;
    v_m := regexp_match(v_t, 'TxnID: ([A-Z0-9]{6,12})\.?');
    if v_m is null then return json_build_object('ok', false, 'why', 'format'); end if;
    v_trx := v_m[1];
    v_m := regexp_match(v_t, '([0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2})\s*$');
    if v_m is null then return json_build_object('ok', false, 'why', 'format'); end if;
    v_when := to_timestamp(v_m[1], 'DD/MM/YYYY HH24:MI')::timestamp;
  end if;
  if v_amt is null or v_amt <= 0 or v_trx is null then return json_build_object('ok', false, 'why', 'format'); end if;
  -- পুরোনো বা ভবিষ্যতের তারিখের SMS নেওয়া হয় না (বাংলাদেশ সময় ধরে)
  if (v_when at time zone 'Asia/Dhaka') < now() - interval '2 days' or (v_when at time zone 'Asia/Dhaka') > now() + interval '1 hour' then
    return json_build_object('ok', false, 'why', 'time');
  end if;

  insert into gic_pay_sms (method, trx_id, amount) values (v_method, v_trx, v_amt)
  on conflict (trx_id) do nothing returning id into v_new;
  if v_new is null then return json_build_object('ok', true, 'dup', true); end if;
  for o in select id from gic_course_orders where status = 'pending' and upper(trx_id) = v_trx loop
    perform public.gic_pay_try_match(o.id);
  end loop;
  return json_build_object('ok', true, 'saved', true);
end $$;
revoke all on function public.gic_sms_ingest(text, text, text) from public;
grant execute on function public.gic_sms_ingest(text, text, text) to anon, authenticated;

-- অ্যাডমিন: একদিনে নিজে থেকে খোলা অর্ডারের তালিকা (bKash/Nagad অ্যাপের সাথে মেলানোর জন্য)
create or replace function public.admin_pay_auto_list(pass_code text, p_day date default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare d date := coalesce(p_day, (now() at time zone 'Asia/Dhaka')::date);
        v_from timestamptz := d::timestamp at time zone 'Asia/Dhaka';
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  return json_build_object('day', d, 'rows', coalesce((select json_agg(r order by r.used_at desc) from (
    select s.id, s.method, s.trx_id, s.amount, s.used_at, o.id order_id, o.course_id, c.title course_title
      from gic_pay_sms s join gic_course_orders o on o.id = s.used_order
      left join gic_course_catalog c on c.course_id = o.course_id
     where s.used_at >= v_from and s.used_at < v_from + interval '1 day') r), '[]'::json));
end $$;
revoke all on function public.admin_pay_auto_list(text, date) from public;
grant execute on function public.admin_pay_auto_list(text, date) to anon, authenticated;

-- অ্যাডমিন: বিক্রির সারসংক্ষেপ (শুধু অনুমোদিত অর্ডার)
create or replace function public.admin_sales_summary(pass_code text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_today timestamptz := ((now() at time zone 'Asia/Dhaka')::date)::timestamp at time zone 'Asia/Dhaka';
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  return (select json_build_object(
    'orders',        count(*),
    'revenue',       coalesce(sum(amount), 0),
    'buyers',        count(distinct phone),
    'today_orders',  count(*) filter (where coalesce(reviewed_at, created_at) >= v_today),
    'today_revenue', coalesce(sum(amount) filter (where coalesce(reviewed_at, created_at) >= v_today), 0),
    'd7_orders',     count(*) filter (where coalesce(reviewed_at, created_at) >= v_today - interval '6 days'),
    'd7_revenue',    coalesce(sum(amount) filter (where coalesce(reviewed_at, created_at) >= v_today - interval '6 days'), 0),
    'auto_orders',   count(*) filter (where admin_note like 'নিজে থেকে যাচাই%'),
    'pending',       (select count(*) from gic_course_orders where status = 'pending'),
    'top', coalesce((select json_agg(t) from (
        select o.course_id, coalesce(c.title, case when o.course_id = 0 then 'সব কোর্সের বান্ডেল' else 'কোর্স ' || o.course_id end) title,
               count(*) n, coalesce(sum(o.amount), 0) revenue
          from gic_course_orders o left join gic_course_catalog c on c.course_id = o.course_id
         where o.status = 'approved'
         group by o.course_id, c.title order by count(*) desc, sum(o.amount) desc limit 5) t), '[]'::json)
  ) from gic_course_orders where status = 'approved');
end $$;
revoke all on function public.admin_sales_summary(text) from public;
grant execute on function public.admin_sales_summary(text) to anon, authenticated;
