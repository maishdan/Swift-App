-- =================================================================
-- SWIFT CUSTOMER APP: REALTIME RIDES, M-PESA & DRIVER PROFILE FIELDS
-- Run this in the Supabase SQL Editor (safe & idempotent).
-- =================================================================

-- 1. Extend public.rides with real coordinates, payment tracking & statuses
alter table public.rides add column if not exists pickup_lat double precision;
alter table public.rides add column if not exists pickup_lng double precision;
alter table public.rides add column if not exists dropoff_lat double precision;
alter table public.rides add column if not exists dropoff_lng double precision;
alter table public.rides add column if not exists ride_type text;
alter table public.rides add column if not exists travel_mode text default 'DRIVE';
alter table public.rides add column if not exists distance_km numeric;
alter table public.rides add column if not exists duration_minutes integer;
alter table public.rides add column if not exists payment_status text default 'pending'
  check (payment_status in ('pending', 'processing', 'paid', 'failed'));
alter table public.rides add column if not exists mpesa_phone text;
alter table public.rides add column if not exists mpesa_checkout_id text;
alter table public.rides add column if not exists mpesa_receipt text;
alter table public.rides add column if not exists paid_at timestamp with time zone;

-- Allow the full real ride lifecycle including payment & driver search
alter table public.rides drop constraint if exists rides_status_check;
alter table public.rides add constraint rides_status_check
  check (status in ('pending_payment', 'searching', 'requested', 'pending', 'accepted', 'arriving', 'ongoing', 'completed', 'cancelled'));

-- 2. Extend public.profiles with real driver & vehicle details
alter table public.profiles add column if not exists plate_number text;
alter table public.profiles add column if not exists car_model text;
alter table public.profiles add column if not exists car_color text;
alter table public.profiles add column if not exists car_image_url text;
alter table public.profiles add column if not exists rating numeric default 5.0;
alter table public.profiles add column if not exists is_online boolean default false;

-- 3. Extend public.driver_locations with live heading & speed
alter table public.driver_locations add column if not exists heading double precision default 0;
alter table public.driver_locations add column if not exists speed_mps double precision default 0;

-- 4. Index checkout lookup for fast M-Pesa callback updates
create index if not exists idx_rides_mpesa_checkout_id
  on public.rides (mpesa_checkout_id)
  where mpesa_checkout_id is not null;

-- 5. Update driver visibility RLS so drivers see paid 'searching' rides
drop policy if exists "Drivers see pending or own rides" on public.rides;
create policy "Drivers see pending or own rides" on public.rides
  for select to authenticated
  using (
    status in ('searching', 'requested', 'pending')
    or driver_id = auth.uid()
    or customer_id = auth.uid()
  );

drop policy if exists "Drivers accept pending rides" on public.rides;
create policy "Drivers accept pending rides" on public.rides
  for update to authenticated
  using (
    status in ('searching', 'requested', 'pending')
    or driver_id = auth.uid()
    or customer_id = auth.uid()
  )
  with check (true);

-- 6. Enable Supabase Realtime replication for rides and driver_locations
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rides'
  ) then
    alter publication supabase_realtime add table public.rides;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'driver_locations'
  ) then
    alter publication supabase_realtime add table public.driver_locations;
  end if;
end $$;

-- 7. Immediately reload PostgREST schema cache so new columns (distance_km, etc.) are visible
notify pgrst, 'reload schema';
