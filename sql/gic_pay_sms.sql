-- GIC: bKash/Nagad পার্সোনাল নম্বরে টাকা এলে SMS দিয়ে নিজে থেকে অর্ডার মিলিয়ে কোর্স খোলা
-- ফোনের "SMS to URL Forwarder" অ্যাপ bKash/NAGAD-এর "টাকা পেয়েছেন" SMS এখানে পাঠায়।
-- রাখা হয় শুধু: মাধ্যম, TrxID, টাকার পরিমাণ, সময়। পাঠানোর নম্বর, ব্যালান্স বা পুরো লেখা রাখা হয় না।

create table if not exists public.gic_pay_sms (
  id           bigserial primary key,
  method       text not null check (method in ('bkash','nagad')),
  trx_id       text not null unique check (trx_id ~ '^[A-Z0-9]{6,20}$'),
  amount       numeric(12,2) not null check (amount > 0),
  received_at  timestamptz not null default now(),
  used_order   bigint,
  used_at      timestamptz
);
alter table public.gic_pay_sms enable row level security;
revoke all on public.gic_pay_sms from anon, authenticated;

-- সংযোগ-টোকেন: শুধু হ্যাশ রাখা হয়, আসল টোকেন একবারই অ্যাডমিনকে দেখানো হয়
create table if not exists public.gic_pay_sms_token (
  id          int primary key default 1 check (id = 1),
  token_hash  text not null,
  created_at  timestamptz not null default now(),
  last_used   timestamptz
);
alter table public.gic_pay_sms_token enable row level security;
revoke all on public.gic_pay_sms_token from anon, authenticated;

-- একটি অপেক্ষমাণ অর্ডারকে SMS-এর সাথে মিলিয়ে দেখা; মিললে অনুমোদন দিয়ে কোড বানায়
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

-- ফোনের ফরোয়ার্ডার অ্যাপ এটাকে ডাকে
create or replace function public.gic_sms_ingest(p_token text, p_from text, p_text text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_hash text; v_from text := lower(coalesce(p_from, '')); v_t text := coalesce(p_text, '');
        v_method text; v_trx text; v_amt numeric; o record; v_new bigint;
begin
  select token_hash into v_hash from gic_pay_sms_token where id = 1;
  if v_hash is null or p_token is null or length(p_token) < 32
     or encode(extensions.digest(p_token, 'sha256'), 'hex') <> v_hash then
    return json_build_object('ok', false, 'why', 'token');
  end if;
  update gic_pay_sms_token set last_used = now() where id = 1;
  if length(v_t) > 1000 then return json_build_object('ok', false, 'why', 'long'); end if;

  -- শুধু bKash/Nagad-এর নিজস্ব প্রেরক নাম থেকে আসা SMS
  if v_from in ('bkash', '16247') then v_method := 'bkash';
  elsif v_from in ('nagad', '16167') then v_method := 'nagad';
  else return json_build_object('ok', false, 'why', 'sender'); end if;

  -- শুধু টাকা আসার SMS: bKash "You have received Tk" / "Cash In Tk", Nagad "Money Received" / "Cash In"
  if v_method = 'bkash' and v_t !~* '(you have received tk|^\s*cash in tk)' then return json_build_object('ok', true, 'skip', 'not_incoming'); end if;
  if v_method = 'nagad' and v_t !~* '(money received|cash in received|^\s*cash in)' then return json_build_object('ok', true, 'skip', 'not_incoming'); end if;
  if v_t ~* '(cash out|send money .*successful|payment .*successful|you have sent)' then return json_build_object('ok', true, 'skip', 'outgoing'); end if;

  v_trx := upper(substring(v_t from '(?:TrxID|TxnID|TxID|Trx ID|Txn ID)\s*[:.]?\s*([A-Za-z0-9]{6,20})'));
  v_amt := replace(substring(v_t from '(?:Tk|BDT)\.?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)'), ',', '')::numeric;
  if v_trx is null or v_amt is null or v_amt <= 0 then return json_build_object('ok', false, 'why', 'parse'); end if;

  insert into gic_pay_sms (method, trx_id, amount) values (v_method, v_trx, v_amt)
  on conflict (trx_id) do nothing returning id into v_new;
  if v_new is null then return json_build_object('ok', true, 'dup', true); end if;

  -- আগে জমা পড়া অপেক্ষমাণ অর্ডার থাকলে এখনই মিলিয়ে দেখা
  for o in select id from gic_course_orders where status = 'pending' and upper(trx_id) = v_trx loop
    perform public.gic_pay_try_match(o.id);
  end loop;
  return json_build_object('ok', true, 'saved', true);
end $$;
revoke all on function public.gic_sms_ingest(text, text, text) from public;
grant execute on function public.gic_sms_ingest(text, text, text) to anon, authenticated;

-- অর্ডার জমা: আগের মতোই, শুধু শেষে SMS-এর সাথে মিলিয়ে দেখে
create or replace function public.gic_submit_course_order(p_course_id integer, p_name text, p_phone text, p_method text, p_trx text)
returns json language plpgsql security definer set search_path to 'public' as $function$
DECLARE v_phone text; v_trx text; v_amount int; v_pending int; v_id bigint; v_code text;
BEGIN
  v_amount := public.gic_course_price_now(p_course_id);
  IF v_amount IS NULL THEN
    RETURN json_build_object('success', false, 'message', 'এই কোর্সটি এখন কেনা যাচ্ছে না।');
  END IF;
  IF p_name IS NULL OR length(btrim(p_name)) < 2 OR length(p_name) > 80 THEN
    RETURN json_build_object('success', false, 'message', 'আপনার নাম লিখুন।');
  END IF;
  v_phone := regexp_replace(translate(coalesce(p_phone, ''), '০১২৩৪৫৬৭৮৯', '0123456789'), '[^0-9]', '', 'g');
  IF v_phone LIKE '880%' AND length(v_phone) = 13 THEN v_phone := substr(v_phone, 3); END IF;
  IF v_phone !~ '^01[3-9][0-9]{8}$' THEN
    RETURN json_build_object('success', false, 'message', 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)।');
  END IF;
  IF p_method NOT IN ('bkash', 'nagad', 'other') THEN
    RETURN json_build_object('success', false, 'message', 'পেমেন্টের মাধ্যম বেছে নিন।');
  END IF;
  v_trx := upper(regexp_replace(coalesce(p_trx, ''), '\s', '', 'g'));
  IF v_trx !~ '^[A-Z0-9]{6,20}$' THEN
    RETURN json_build_object('success', false, 'message', 'সঠিক ট্রানজেকশন আইডি দিন।');
  END IF;
  IF EXISTS (SELECT 1 FROM public.gic_course_orders WHERE upper(trx_id) = v_trx AND status <> 'rejected') THEN
    RETURN json_build_object('success', false, 'message', 'এই ট্রানজেকশন আইডি দিয়ে আগেই অর্ডার জমা হয়েছে।');
  END IF;
  SELECT count(*) INTO v_pending FROM public.gic_course_orders WHERE phone = v_phone AND status = 'pending';
  IF v_pending >= 5 THEN
    RETURN json_build_object('success', false, 'message', 'আপনার কয়েকটি অর্ডার যাচাইয়ের অপেক্ষায় আছে। একটু অপেক্ষা করুন।');
  END IF;
  INSERT INTO public.gic_course_orders (course_id, buyer_name, phone, method, trx_id, amount)
  VALUES (p_course_id, btrim(p_name), v_phone, p_method, v_trx, v_amount) RETURNING id INTO v_id;
  v_code := public.gic_pay_try_match(v_id);
  IF v_code IS NOT NULL THEN
    RETURN json_build_object('success', true, 'amount', v_amount, 'auto', true, 'code', v_code, 'course_id', p_course_id,
      'message', 'পেমেন্ট মিলে গেছে! কোর্স খুলে যাচ্ছে।');
  END IF;
  RETURN json_build_object('success', true, 'amount', v_amount, 'auto', false,
    'message', 'অর্ডার জমা হয়েছে। পেমেন্টের SMS মিলে গেলে কয়েক মিনিটের মধ্যে নিজে থেকেই কোর্স খুলে যাবে। না মিললে আমরা হাতে মিলিয়ে দেখে অ্যাক্সেস কোড আপনার WhatsApp-এ পাঠাব। এই পেজে "অর্ডারের অবস্থা দেখুন" থেকেও কোড পাবেন।');
END; $function$;

-- অ্যাডমিন: নতুন সংযোগ-টোকেন (পুরোনোটা সাথে সাথে বাতিল)
create or replace function public.admin_pay_sms_new_token(pass_code text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_tok text;
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  v_tok := encode(extensions.gen_random_bytes(24), 'hex');
  insert into gic_pay_sms_token (id, token_hash, created_at, last_used)
  values (1, encode(extensions.digest(v_tok, 'sha256'), 'hex'), now(), null)
  on conflict (id) do update set token_hash = excluded.token_hash, created_at = now(), last_used = null;
  return json_build_object('token', v_tok);
end $$;

-- অ্যাডমিন: সংযোগের অবস্থা আর শেষ ৩০টি SMS
create or replace function public.admin_pay_sms_list(pass_code text)
returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  return json_build_object(
    'has_token', exists (select 1 from gic_pay_sms_token),
    'token_created', (select created_at from gic_pay_sms_token where id = 1),
    'last_sms', (select last_used from gic_pay_sms_token where id = 1),
    'rows', coalesce((select json_agg(r order by r.received_at desc) from (
       select id, method, trx_id, amount, received_at, used_order from gic_pay_sms order by received_at desc limit 30) r), '[]'::json));
end $$;
revoke all on function public.admin_pay_sms_new_token(text) from public;
revoke all on function public.admin_pay_sms_list(text) from public;
grant execute on function public.admin_pay_sms_new_token(text) to anon, authenticated;
grant execute on function public.admin_pay_sms_list(text) to anon, authenticated;
