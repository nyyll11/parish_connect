-- =====================================================
-- PARISH APP: PRIEST + SERVER ROLE + PIN LOCATION + ASSIGNMENT MIGRATION
-- Paste ALL of this into a clean Supabase SQL Editor tab and click Run.
-- =====================================================

-- 1. Allow 'priest' and 'server' roles on public.profiles
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('parishioner', 'priest', 'server', 'admin'));

-- 2. Add pinned location + time + assigned_priest_id + assigned_server_id columns to public.requests
alter table public.requests
  add column if not exists preferred_time text,
  add column if not exists location_lat double precision,
  add column if not exists location_lng double precision,
  add column if not exists location_address text,
  add column if not exists assigned_priest_id uuid references public.profiles(id) on delete set null,
  add column if not exists assigned_server_id uuid references public.profiles(id) on delete set null;

-- 3. Helper function: is the current user parish staff (priest, server, or admin)?
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('priest', 'server', 'admin')
  );
$$;

-- 4. Update RLS policies
-- profiles: read your own, read priest/server names, or staff sees all
drop policy if exists "read own profile or admin" on public.profiles;
drop policy if exists "read own profile or staff" on public.profiles;
create policy "read own profile or staff"
  on public.profiles for select
  using (id = auth.uid() or role in ('priest', 'server') or public.is_staff());

-- requests: parishioners see own, priests/servers see ONLY requests assigned to them, admins see all
drop policy if exists "read own requests or admin" on public.requests;
drop policy if exists "read own requests or staff" on public.requests;
drop policy if exists "read own requests or assigned priest or admin" on public.requests;
drop policy if exists "read own requests or assigned staff or admin" on public.requests;
create policy "read own requests or assigned staff or admin"
  on public.requests for select
  using (
    user_id = auth.uid()
    or assigned_priest_id = auth.uid()
    or assigned_server_id = auth.uid()
    or public.is_admin()
  );

-- requests insert: parishioners create only their own active, unassigned request
drop policy if exists "create own request" on public.requests;
create policy "create own request"
  on public.requests for insert
  with check (
    user_id = auth.uid()
    and status = 'active'
    and assigned_priest_id is null
    and assigned_server_id is null
  );

-- requests update: admins can assign priests/servers & update status; assigned priest/server can update status of their own visits
drop policy if exists "admins update requests" on public.requests;
drop policy if exists "staff update requests" on public.requests;
drop policy if exists "admin or assigned priest update requests" on public.requests;
drop policy if exists "admin or assigned staff update requests" on public.requests;
create policy "admin or assigned staff update requests"
  on public.requests for update
  using (
    public.is_admin()
    or assigned_priest_id = auth.uid()
    or assigned_server_id = auth.uid()
  )
  with check (
    public.is_admin()
    or assigned_priest_id = auth.uid()
    or assigned_server_id = auth.uid()
  );

-- messages: parishioner or parish staff
drop policy if exists "read own messages or admin" on public.messages;
drop policy if exists "read own messages or staff" on public.messages;
create policy "read own messages or staff"
  on public.messages for select
  using (user_id = auth.uid() or public.is_staff());

drop policy if exists "send messages" on public.messages;
create policy "send messages"
  on public.messages for insert
  with check (
    sender_id = auth.uid()
    and (user_id = auth.uid() or public.is_staff())
  );

-- 5. Secure RPC so Admins can assign roles (parishioner / priest / server / admin) right from the app
create or replace function public.admin_set_user_role(
  target_user_id uuid,
  new_role text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change user roles.';
  end if;

  if new_role not in ('parishioner', 'priest', 'server', 'admin') then
    raise exception 'Invalid role: %', new_role;
  end if;

  if target_user_id = auth.uid() and new_role <> 'admin' then
    raise exception 'You cannot remove your own admin role.';
  end if;

  update public.profiles
  set role = new_role
  where id = target_user_id;
end;
$$;

grant execute on function public.admin_set_user_role(uuid, text) to authenticated;

-- 6. Service availability blocks (Admin can stop accepting a service on a date / time)
create table if not exists public.service_blocks (
  id bigint generated always as identity primary key,
  service_id bigint references public.services(id) on delete cascade,
  block_date text not null,
  block_time text,
  reason text,
  created_at timestamptz not null default now()
);

alter table public.service_blocks enable row level security;

grant select on public.service_blocks to anon, authenticated;
grant insert, update, delete on public.service_blocks to authenticated;
grant usage, select on all sequences in schema public to authenticated;

drop policy if exists "anyone can read service blocks" on public.service_blocks;
create policy "anyone can read service blocks"
  on public.service_blocks for select
  using (true);

drop policy if exists "admins manage service blocks" on public.service_blocks;
create policy "admins manage service blocks"
  on public.service_blocks for all
  using (public.is_admin())
  with check (public.is_admin());

-- Prevent submitting a request into a blocked date/time
create or replace function public.prevent_blocked_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.service_blocks b
    where b.block_date = new.preferred_date
      and (b.service_id is null or b.service_id = new.service_id)
      and (b.block_time is null or b.block_time = coalesce(new.preferred_time, ''))
  ) then
    raise exception 'This service is not accepting requests on the selected date or time.';
  end if;
  return new;
end;
$$;

drop trigger if exists check_request_not_blocked on public.requests;
create trigger check_request_not_blocked
  before insert on public.requests
  for each row execute function public.prevent_blocked_request();
