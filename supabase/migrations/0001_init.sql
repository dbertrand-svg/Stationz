-- Stationz — schéma initial (V1) — contrat : shared/race.ts
-- Compatible Supabase (Postgres 15+, PostGIS).

create extension if not exists postgis with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.race_type as enum (
  'hyrox', 'hyrox_sim', 'deka', 'atlas', 'turf_games', 'spartan_fit', 'other_fitness_race'
);
create type public.race_format as enum ('solo', 'duo', 'relay');
create type public.registration_status as enum ('open', 'soon', 'closed', 'sold_out', 'unknown');

-- ---------------------------------------------------------------------------
-- Trigger générique updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- races
-- ---------------------------------------------------------------------------
create table public.races (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique,
  name                text not null,
  race_type           public.race_type not null,
  organizer           text,
  start_date          date not null,
  end_date            date,
  venue               text,
  city                text not null,
  region              text,
  country_code        char(2) not null check (country_code = upper(country_code)),
  location            extensions.geography(Point, 4326) not null,
  -- exposition lat/lng dérivée de location (contrat : lat, lng number)
  lat                 double precision generated always as (extensions.st_y(location::extensions.geometry)) stored,
  lng                 double precision generated always as (extensions.st_x(location::extensions.geometry)) stored,
  formats             public.race_format[] not null default '{}',
  categories          text[] not null default '{}',
  price_min           numeric(8,2) check (price_min is null or price_min >= 0),
  price_max           numeric(8,2) check (price_max is null or price_max >= 0),
  currency            char(3) not null default 'EUR',
  registration_url    text,
  registration_status public.registration_status not null default 'unknown',
  image_url           text,
  description_fr      text,
  description_en      text,
  source              text not null,
  source_url          text,
  source_id           text not null,
  is_sponsored        boolean not null default false,
  last_seen_at        timestamptz not null default now(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint races_source_unique unique (source, source_id),
  constraint races_dates_ok check (end_date is null or end_date >= start_date),
  constraint races_price_ok check (price_min is null or price_max is null or price_max >= price_min)
);

create index races_location_gist on public.races using gist (location);
create index races_start_date_idx on public.races (start_date);
create index races_race_type_idx on public.races (race_type);
create index races_country_code_idx on public.races (country_code);

create trigger races_set_updated_at
  before update on public.races
  for each row execute function public.set_updated_at();

alter table public.races enable row level security;

create policy races_read_all on public.races
  for select to anon, authenticated using (true);
-- Écritures : uniquement service_role (qui contourne RLS ; policy explicite par clarté).
create policy races_write_service on public.races
  for all to service_role using (true) with check (true);

grant select on public.races to anon, authenticated;
grant all on public.races to service_role;

-- ---------------------------------------------------------------------------
-- V2 : profiles, favorites, alerts (liés à auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text,
  locale        text not null default 'fr' check (locale in ('fr', 'en')),
  home_city     text,
  home_location extensions.geography(Point, 4326),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.favorites (
  user_id    uuid not null references auth.users (id) on delete cascade,
  race_id    uuid not null references public.races (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, race_id)
);
create index favorites_race_id_idx on public.favorites (race_id);

create table public.alerts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text,
  params     jsonb not null default '{}'::jsonb,  -- SearchParams sérialisés
  channel    text not null default 'push' check (channel in ('push', 'email')),
  is_active  boolean not null default true,
  last_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index alerts_user_id_idx on public.alerts (user_id);
create trigger alerts_set_updated_at
  before update on public.alerts
  for each row execute function public.set_updated_at();

alter table public.profiles  enable row level security;
alter table public.favorites enable row level security;
alter table public.alerts    enable row level security;

create policy profiles_owner on public.profiles
  for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy favorites_owner on public.favorites
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy alerts_owner on public.alerts
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.profiles, public.favorites, public.alerts to authenticated;
grant all on public.profiles, public.favorites, public.alerts to service_role;

-- Création automatique du profil à l'inscription (V2).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
