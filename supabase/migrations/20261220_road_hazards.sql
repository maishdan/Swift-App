-- =================================================================
-- SWIFT CUSTOMER APP: ROAD HAZARDS, SPEED LIMITS & TRAFFIC OFFICERS
-- Run this in the Supabase SQL Editor (safe & idempotent).
-- =================================================================

create table if not exists public.road_hazards (
  id uuid default gen_random_uuid() primary key,
  lat double precision not null,
  lng double precision not null,
  type text not null check (type in ('bump', 'speed_limit', 'police', 'construction', 'stop', 'hazard')),
  value integer,
  description text,
  reported_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  expires_at timestamp with time zone
);

create index if not exists idx_road_hazards_type_expires
  on public.road_hazards (type, expires_at);

create index if not exists idx_road_hazards_lat_lng
  on public.road_hazards (lat, lng);

alter table public.road_hazards enable row level security;

drop policy if exists "Anyone can view active road hazards" on public.road_hazards;
create policy "Anyone can view active road hazards" on public.road_hazards
  for select using (expires_at is null or expires_at > now());

drop policy if exists "Authenticated users can report road hazards" on public.road_hazards;
create policy "Authenticated users can report road hazards" on public.road_hazards
  for insert to authenticated
  with check (auth.uid() = reported_by);

-- Enable Realtime replication for live police/hazard alerts
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'road_hazards'
  ) then
    alter publication supabase_realtime add table public.road_hazards;
  end if;
end $$;

notify pgrst, 'reload schema';
