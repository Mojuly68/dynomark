-- Worldwide gym directory: normalized schema (PostgreSQL / Supabase), for future cloud sync.
-- NOT RUN anywhere. Today the directory is the built files in public/gyms, and climbing logs stay on the phone.
-- gym_id values are the same stable text ids the app already stores in sessions ("ts-mission-cliffs", "v-...", "osm-n123").

create table gym_countries (code char(2) primary key, name text not null);
create table gym_regions (
  id bigint generated always as identity primary key,
  country char(2) not null references gym_countries, code text, name text not null, unique (country, name)
);
create table gym_cities (
  id bigint generated always as identity primary key,
  country char(2) not null references gym_countries, region_id bigint references gym_regions, name text not null
);
create unique index gym_cities_unique on gym_cities (country, coalesce(region_id, 0), lower(name));
create table gym_operators (id bigint generated always as identity primary key, name text not null unique, website text);

create table gyms (
  gym_id text primary key,
  gym_name text not null,
  operator_id bigint references gym_operators,
  country char(2) not null references gym_countries,
  region_id bigint references gym_regions,
  city_id bigint references gym_cities,
  city_is_nearest boolean not null default false,
  address text,
  postal_code text,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  position_is_town boolean not null default false,
  website text,
  logo_url text,
  gym_type text check (gym_type in ('Bouldering', 'Rope climbing', 'Lead climbing', 'Top rope', 'Mixed climbing facility')),
  climbing_disciplines text[] not null default '{}',
  grading_system text,
  facilities text[] not null default '{}',   -- moonboard kilter tension spray hangboard campus training fitness sauna
  operating_status text not null default 'unknown' check (operating_status in ('operating', 'closed', 'coming_soon', 'unknown')),
  verification_status text not null default 'unverified' check (verification_status in ('verified', 'unverified', 'submitted')),
  last_verified date,
  source text not null check (source in ('operator', 'osm', 'reviewed', 'submission'))
);
create table gym_aliases (alias_id text primary key, gym_id text not null references gyms on delete cascade);
create index gyms_place on gyms (country, city_id);

-- User side (only if cloud sync is ever added; every row private to its owner with row-level security).
create table user_gyms (
  user_id uuid not null, gym_id text not null references gyms,
  is_favorite boolean not null default false, is_regular boolean not null default true, is_default boolean not null default false,
  primary key (user_id, gym_id)
);
create unique index one_default_gym on user_gyms (user_id) where is_default;
create table climbing_sessions (
  session_id text primary key, user_id uuid not null, gym_id text not null references gyms,
  started_at timestamptz not null, ended_at timestamptz, notes text
);
create table climbing_attempts (
  climb_id text primary key, session_id text not null references climbing_sessions on delete cascade,
  discipline text not null check (discipline in ('boulder', 'route')), grade text not null, grade_index numeric,
  outcome text not null, attempts int not null check (attempts > 0), rope_style text, wall_angle text,
  styles text[] not null default '{}', notes text, climbed_at timestamptz not null
);
