-- GIC: কতজন সাইটটা ফোনে অ্যাপ হিসেবে ইনস্টল করেছেন আর অ্যাপ হিসেবে খুলছেন
-- শুধু একটা এলোমেলো বেনামি ডিভাইস আইডি রাখা হয়। নাম, ইমেইল, IP বা লোকেশন রাখা হয় না।

create table if not exists public.gic_app_installs (
  device_id    text primary key check (device_id ~ '^d_[a-z0-9]{12,32}$'),
  platform     text not null default 'other' check (platform in ('android','ios','desktop','other')),
  created_at   timestamptz not null default now(),
  installed_at timestamptz,           -- Android/Chrome-এ "ইনস্টল" চাপার মুহূর্ত (iPhone এটা জানায় না)
  first_open   timestamptz,           -- প্রথমবার অ্যাপ হিসেবে খোলা
  last_open    timestamptz,           -- শেষবার অ্যাপ হিসেবে খোলা
  open_days    integer not null default 0  -- কত আলাদা দিনে অ্যাপ হিসেবে খুলেছেন
);
alter table public.gic_app_installs enable row level security;
revoke all on public.gic_app_installs from anon, authenticated;

-- সাইট থেকে ডাকা হয় (দিনে সর্বোচ্চ একবার খোলার জন্য, আর ইনস্টলের সময় একবার)
create or replace function public.gic_app_ping(p_device text, p_event text, p_platform text default 'other')
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_today date := (now() at time zone 'Asia/Dhaka')::date;
        v_plat text := case when p_platform in ('android','ios','desktop') then p_platform else 'other' end;
begin
  if p_device is null or p_device !~ '^d_[a-z0-9]{12,32}$' or p_event not in ('install','open') then return; end if;
  -- ভুয়া আইডি দিয়ে সংখ্যা ফোলানো ঠেকাতে: এক ঘণ্টায় ৩০০টির বেশি নতুন ডিভাইস নেওয়া হয় না
  if not exists (select 1 from gic_app_installs where device_id = p_device)
     and (select count(*) from gic_app_installs where created_at > now() - interval '1 hour') >= 300 then
    return;
  end if;
  insert into gic_app_installs as a (device_id, platform, installed_at, first_open, last_open, open_days)
  values (p_device, v_plat,
          case when p_event = 'install' then now() end,
          case when p_event = 'open' then now() end,
          case when p_event = 'open' then now() end,
          case when p_event = 'open' then 1 else 0 end)
  on conflict (device_id) do update set
    platform     = case when a.platform = 'other' then excluded.platform else a.platform end,
    installed_at = coalesce(a.installed_at, excluded.installed_at),
    first_open   = coalesce(a.first_open, excluded.first_open),
    last_open    = coalesce(excluded.last_open, a.last_open),
    open_days    = a.open_days + case when p_event = 'open'
                     and (a.last_open is null or (a.last_open at time zone 'Asia/Dhaka')::date < v_today) then 1 else 0 end;
end $$;
revoke all on function public.gic_app_ping(text, text, text) from public;
grant execute on function public.gic_app_ping(text, text, text) to anon, authenticated;

-- অ্যাডমিন ড্যাশবোর্ডের কার্ডের জন্য
create or replace function public.admin_app_installs(pass_code text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_today timestamptz := ((now() at time zone 'Asia/Dhaka')::date)::timestamp at time zone 'Asia/Dhaka';
begin
  if not public.get_admin_auth(pass_code) then raise exception 'Unauthorized'; end if;
  return (select json_build_object(
    'installs_total', count(*) filter (where installed_at is not null),
    'installs_7d',    count(*) filter (where installed_at >= now() - interval '7 days'),
    'app_users',      count(*) filter (where first_open is not null),
    'new_users_7d',   count(*) filter (where first_open >= now() - interval '7 days'),
    'active_7d',      count(*) filter (where last_open >= now() - interval '7 days'),
    'active_today',   count(*) filter (where last_open >= v_today),
    'android',        count(*) filter (where platform = 'android' and (installed_at is not null or first_open is not null)),
    'ios',            count(*) filter (where platform = 'ios' and (installed_at is not null or first_open is not null)),
    'desktop',        count(*) filter (where platform = 'desktop' and (installed_at is not null or first_open is not null)),
    'since',          min(created_at)
  ) from gic_app_installs);
end $$;
revoke all on function public.admin_app_installs(text) from public;
grant execute on function public.admin_app_installs(text) to anon, authenticated;
