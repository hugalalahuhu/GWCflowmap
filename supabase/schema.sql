-- FlowMap database. Run once in the Supabase SQL editor. Safe to run again.

-- Profiles: one private row per account.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- Reviews: one per person per place (place_id is an OpenStreetMap ID such as osm:node/123).
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id text not null check (char_length(place_id) between 1 and 300),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  pads_availability text check (pads_availability in ('available','sometimes','unavailable','not_sure')),
  tampons_availability text check (tampons_availability in ('available','sometimes','unavailable','not_sure')),
  cups_availability text check (cups_availability in ('available','sometimes','unavailable','not_sure')),
  other_availability text check (other_availability in ('available','sometimes','unavailable','not_sure')),
  privacy_rating smallint check (privacy_rating between 1 and 5),
  respectful_treatment_rating smallint check (respectful_treatment_rating between 1 and 5),
  comfort_rating smallint check (comfort_rating between 1 and 5),
  written_review text check (char_length(written_review) <= 1000),
  unsafe boolean not null default false,
  constraint reviews_one_per_user_per_place unique (place_id, user_id),
  -- At least one real answer: an unsafe report, a rating, or availability other than "not sure".
  constraint reviews_has_an_answer check (
    unsafe or num_nonnulls(
      privacy_rating, respectful_treatment_rating, comfort_rating,
      nullif(pads_availability, 'not_sure'), nullif(tampons_availability, 'not_sure'),
      nullif(cups_availability, 'not_sure'), nullif(other_availability, 'not_sure')
    ) > 0
  )
);

-- Upgrade for databases created before the unsafe report existed.
alter table public.reviews add column if not exists unsafe boolean not null default false;
alter table public.reviews drop constraint if exists reviews_has_an_answer;
alter table public.reviews add constraint reviews_has_an_answer check (
  unsafe or num_nonnulls(
    privacy_rating, respectful_treatment_rating, comfort_rating,
    nullif(pads_availability, 'not_sure'), nullif(tampons_availability, 'not_sure'),
    nullif(cups_availability, 'not_sure'), nullif(other_availability, 'not_sure')
  ) > 0
);

create index if not exists reviews_place_recent_idx on public.reviews (place_id, updated_at desc);
create index if not exists reviews_user_idx on public.reviews (user_id);

create or replace function public.touch_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists reviews_touch on public.reviews;
create trigger reviews_touch before update on public.reviews
  for each row execute function public.touch_review();

alter table public.profiles enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "read own reviews" on public.reviews;
create policy "read own reviews" on public.reviews for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "insert own reviews" on public.reviews;
create policy "insert own reviews" on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "update own reviews" on public.reviews;
create policy "update own reviews" on public.reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "delete own reviews" on public.reviews;
create policy "delete own reviews" on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()));

-- Column grants: the browser can never set the author, the dates, or move a review.
revoke all on public.profiles, public.reviews from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, delete on public.reviews to authenticated;
grant insert (place_id, pads_availability, tampons_availability, cups_availability, other_availability,
  privacy_rating, respectful_treatment_rating, comfort_rating, written_review, unsafe)
  on public.reviews to authenticated;
grant update (pads_availability, tampons_availability, cups_availability, other_availability,
  privacy_rating, respectful_treatment_rating, comfort_rating, written_review, unsafe)
  on public.reviews to authenticated;

-- Public reading goes through this view, which has no user_id. It runs with its
-- owner's rights on purpose, so only safe columns may ever be listed here.
create or replace view public.public_reviews as
  select id, place_id, created_at, updated_at,
         pads_availability, tampons_availability, cups_availability, other_availability,
         privacy_rating, respectful_treatment_rating, comfort_rating, written_review, unsafe
  from public.reviews;

-- Revoke first: a simple view is writable, which would skip row level security.
revoke all on public.public_reviews from anon, authenticated;
grant select on public.public_reviews to anon, authenticated;

-- Marker coordinates. Entries expire after 30 days and are then looked up again.
create table if not exists public.place_locations (
  place_id text primary key check (char_length(place_id) between 1 and 300),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  fetched_at timestamptz not null default now()
);
alter table public.place_locations enable row level security;
drop policy if exists "read fresh locations" on public.place_locations;
create policy "read fresh locations" on public.place_locations for select to anon, authenticated
  using (fetched_at > now() - interval '30 days');
revoke all on public.place_locations from anon, authenticated;
grant select on public.place_locations to anon, authenticated;

-- Only someone who has reviewed a place can save its coordinates.
create or replace function public.save_place_location(p_place_id text, p_latitude double precision, p_longitude double precision)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.place_locations where fetched_at <= now() - interval '30 days';
  if not exists (select 1 from public.reviews where place_id = p_place_id and user_id = auth.uid()) then
    raise exception 'Review this place before saving its location' using errcode = '42501';
  end if;
  insert into public.place_locations (place_id, latitude, longitude)
  values (p_place_id, p_latitude, p_longitude)
  on conflict (place_id) do update
    set latitude = excluded.latitude, longitude = excluded.longitude, fetched_at = now();
end $$;
revoke all on function public.save_place_location(text, double precision, double precision) from public, anon;
grant execute on function public.save_place_location(text, double precision, double precision) to authenticated;

create or replace function public.drop_orphan_location()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.reviews where place_id = old.place_id) then
    delete from public.place_locations where place_id = old.place_id;
  end if;
  return old;
end $$;
drop trigger if exists reviews_drop_location on public.reviews;
create trigger reviews_drop_location after delete on public.reviews
  for each row execute function public.drop_orphan_location();

-- Optional: tidy up expired rows on a schedule (needs the pg_cron extension).
-- select cron.schedule('purge-old-locations', '0 3 * * *',
--   $$delete from public.place_locations where fetched_at <= now() - interval '30 days'$$);
