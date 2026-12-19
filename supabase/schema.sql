-- ========================================================
-- SWIFT CUSTOMER APP: CLEAN SUPABASE DATABASE SETUP
-- ========================================================

-- 1. Drop existing policies cleanly
drop policy if exists "Avatar images are publicly accessible." on storage.objects;
drop policy if exists "Authenticated users can upload avatars." on storage.objects;
drop policy if exists "Users can update their own avatars." on storage.objects;

drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
drop policy if exists "Users can insert their own profile." on public.profiles;
drop policy if exists "Users can update their own profile." on public.profiles;

drop policy if exists "Users can view own wallet." on public.wallets;
drop policy if exists "Users can update own wallet." on public.wallets;
drop policy if exists "Users can insert own wallet." on public.wallets;

drop policy if exists "Users can view own messages." on public.inbox_messages;
drop policy if exists "Users can update own messages." on public.inbox_messages;

drop policy if exists "Users can view their own rides." on public.rides;
drop policy if exists "Customers can insert rides." on public.rides;
drop policy if exists "Participants can update rides." on public.rides;
drop policy if exists "Drivers see pending or own rides" on public.rides;
drop policy if exists "Drivers accept pending rides" on public.rides;

drop policy if exists "Everyone can view driver locations." on public.driver_locations;
drop policy if exists "Drivers can update their own location." on public.driver_locations;
drop policy if exists "Drivers manage own location" on public.driver_locations;

-- 2. Drop existing triggers, functions, and tables cleanly
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

drop table if exists public.driver_locations cascade;
drop table if exists public.rides cascade;
drop table if exists public.wallets cascade;
drop table if exists public.inbox_messages cascade;
drop table if exists public.profiles cascade;

-- ========================================================
-- 3. CREATE STORAGE BUCKET FOR AVATAR
-- ========================================================
insert into storage.buckets (id, name, public)
values ('avatar', 'avatar', true)
on conflict (id) do nothing;

create policy "Avatar images are publicly accessible."
  on storage.objects for select
  using ( bucket_id = 'avatar' );

create policy "Authenticated users can upload avatars."
  on storage.objects for insert
  to authenticated
  with check ( bucket_id = 'avatar' );

create policy "Users can update their own avatars."
  on storage.objects for update
  to authenticated
  using ( bucket_id = 'avatar' and auth.uid() = owner );

-- ========================================================
-- 4. CREATE TABLES & SCHEMAS
-- ========================================================

-- Profiles table linked to auth.users
create table public.profiles (
  id uuid not null references auth.users on delete cascade primary key,
  full_name text,
  username text,
  phone text,
  avatar_url text,
  role text default 'customer' check (role in ('customer', 'driver', 'admin')),
  settings jsonb default '{"theme": "system", "language": "en", "pushNotifications": true}'::jsonb,
  security_pin text,
  biometric_enabled boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

-- Wallet table
create table public.wallets (
  customer_id uuid references public.profiles(id) primary key,
  balance numeric default 1500.00 not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.wallets enable row level security;

-- Inbox messages table
create table public.inbox_messages (
  id uuid default gen_random_uuid() primary key,
  customer_id uuid references public.profiles(id),
  title text not null,
  body text not null,
  is_read boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.inbox_messages enable row level security;

-- Rides table
create table public.rides (
  id uuid default gen_random_uuid() primary key,
  customer_id uuid references public.profiles(id),
  driver_id uuid references public.profiles(id),
  pickup_address text not null,
  destination_address text not null,
  service_type text not null,
  fare numeric not null,
  status text default 'requested' check (status in ('requested', 'pending', 'accepted', 'ongoing', 'completed', 'cancelled')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.rides enable row level security;

-- Driver locations table
create table public.driver_locations (
  driver_id uuid references public.profiles(id) primary key,
  lat numeric not null,
  lng numeric not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.driver_locations enable row level security;

-- ========================================================
-- 5. AUTOMATIC PROFILE & WALLET TRIGGER ON SIGNUP
-- ========================================================
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  -- Insert Profile
  insert into public.profiles (id, full_name, username, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', 'Customer'),
    coalesce(new.raw_user_meta_data ->> 'username', '@customer'),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'role', 'customer')
  )
  on conflict (id) do nothing;

  -- Insert Starting Wallet Balance (Ksh 1,500.00)
  insert into public.wallets (customer_id, balance)
  values (new.id, 1500.00)
  on conflict (customer_id) do nothing;

  -- Insert Welcome Message
  insert into public.inbox_messages (customer_id, title, body, is_read)
  values (new.id, 'Welcome to Swift Customer! 🎉', 'Enjoy seamless rides and deliveries across Kenya.', false)
  on conflict do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for row execute procedure public.handle_new_user();

-- ========================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================

-- Profiles Policies
create policy "Public profiles are viewable by everyone." on public.profiles
  for select using (true);

create policy "Profiles are viewable by authenticated users" on public.profiles
  for select to authenticated using (true);

create policy "Users can insert their own profile." on public.profiles
  for insert with check (auth.uid() = id);

create policy "Users can update their own profile." on public.profiles
  for update using (auth.uid() = id);

-- Wallet Policies
create policy "Users can view own wallet." on public.wallets
  for select using (auth.uid() = customer_id);

create policy "Users can update own wallet." on public.wallets
  for update using (auth.uid() = customer_id);

create policy "Users can insert own wallet." on public.wallets
  for insert with check (auth.uid() = customer_id);

-- Inbox Policies
create policy "Users can view own messages." on public.inbox_messages
  for select using (auth.uid() = customer_id);

create policy "Users can update own messages." on public.inbox_messages
  for update using (auth.uid() = customer_id);

-- Rides Policies
create policy "Users can view their own rides." on public.rides
  for select using (auth.uid() = customer_id or auth.uid() = driver_id);

create policy "Customers can insert rides." on public.rides
  for insert with check (auth.uid() = customer_id);

create policy "Participants can update rides." on public.rides
  for update using (auth.uid() = customer_id or auth.uid() = driver_id);

create policy "Drivers see pending or own rides" on public.rides
  for select to authenticated
  using (
    status = 'requested'
    or status = 'pending'
    or driver_id = auth.uid()
    or customer_id = auth.uid()
  );

create policy "Drivers accept pending rides" on public.rides
  for update to authenticated
  using (status = 'requested' or status = 'pending' or driver_id = auth.uid() or customer_id = auth.uid())
  with check (true);

-- Driver Locations Policies
create policy "Everyone can view driver locations." on public.driver_locations
  for select using (true);

create policy "Drivers can update their own location." on public.driver_locations
  for all using (auth.uid() = driver_id);

create policy "Drivers manage own location" on public.driver_locations
  for all to authenticated
  using (auth.uid() = driver_id)
  with check (auth.uid() = driver_id);
