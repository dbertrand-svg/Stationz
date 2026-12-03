-- Stationz — recherche et upsert collecteurs. Retour conforme à l'interface Race (shared/race.ts).

-- ---------------------------------------------------------------------------
-- search_races
-- ---------------------------------------------------------------------------
create or replace function public.search_races(
  q                   text default null,
  types               public.race_type[] default null,
  country_code        text default null,
  region              text default null,
  city                text default null,
  lat                 double precision default null,
  lng                 double precision default null,
  radius_km           double precision default null,
  date_from           date default null,
  date_to             date default null,
  formats             public.race_format[] default null,
  categories          text[] default null,
  price_max           numeric default null,
  registration_status public.registration_status[] default null,
  "limit"             integer default 50,
  "offset"            integer default 0
)
returns table (
  id uuid,
  slug text,
  name text,
  race_type public.race_type,
  organizer text,
  start_date date,
  end_date date,
  venue text,
  city text,
  region text,
  country_code text,
  lat double precision,
  lng double precision,
  formats public.race_format[],
  categories text[],
  price_min numeric,
  price_max numeric,
  currency text,
  registration_url text,
  registration_status public.registration_status,
  image_url text,
  description_fr text,
  description_en text,
  source text,
  source_url text,
  is_sponsored boolean,
  updated_at timestamptz,
  distance_km double precision
)
language sql
stable
set search_path = public, extensions
as $$
  with params as (
    select
      case when search_races.lat is not null and search_races.lng is not null
           then st_setsrid(st_makepoint(search_races.lng, search_races.lat), 4326)::geography
      end as pt,
      nullif(btrim(search_races.q), '') as qq
  )
  select
    r.id, r.slug, r.name, r.race_type, r.organizer, r.start_date, r.end_date, r.venue,
    r.city, r.region, r.country_code::text, r.lat, r.lng, r.formats, r.categories,
    r.price_min, r.price_max, r.currency::text, r.registration_url, r.registration_status,
    r.image_url, r.description_fr, r.description_en, r.source, r.source_url,
    r.is_sponsored, r.updated_at,
    case when p.pt is not null then round((st_distance(r.location, p.pt) / 1000.0)::numeric, 1)::double precision end
      as distance_km
  from public.races r
  cross join params p
  where
    (search_races.date_from is null and r.start_date >= current_date
       or search_races.date_from is not null and r.start_date >= search_races.date_from)
    and (search_races.date_to is null or r.start_date <= search_races.date_to)
    and (p.qq is null
         or unaccent(r.name) ilike '%' || unaccent(p.qq) || '%'
         or unaccent(r.city) ilike '%' || unaccent(p.qq) || '%'
         or unaccent(coalesce(r.organizer, '')) ilike '%' || unaccent(p.qq) || '%')
    and (search_races.types is null or cardinality(search_races.types) = 0
         or r.race_type = any (search_races.types))
    and (search_races.country_code is null or r.country_code = upper(search_races.country_code))
    and (search_races.region is null or unaccent(r.region) ilike unaccent(search_races.region))
    and (search_races.city is null or unaccent(r.city) ilike unaccent(search_races.city))
    and (p.pt is null or search_races.radius_km is null
         or st_dwithin(r.location, p.pt, search_races.radius_km * 1000.0))
    and (search_races.formats is null or cardinality(search_races.formats) = 0
         or r.formats && search_races.formats)
    and (search_races.categories is null or cardinality(search_races.categories) = 0
         or r.categories && search_races.categories)
    and (search_races.price_max is null or r.price_min is null
         or r.price_min <= search_races.price_max)
    and (search_races.registration_status is null or cardinality(search_races.registration_status) = 0
         or r.registration_status = any (search_races.registration_status))
  order by
    r.is_sponsored desc,
    case when p.pt is not null then st_distance(r.location, p.pt) end asc nulls last,
    r.start_date asc,
    r.name asc
  limit least(greatest(coalesce(search_races."limit", 50), 1), 200)
  offset greatest(coalesce(search_races."offset", 0), 0)
$$;

revoke all on function public.search_races from public;
grant execute on function public.search_races to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- get_race_by_slug
-- ---------------------------------------------------------------------------
create or replace function public.get_race_by_slug(slug text)
returns table (
  id uuid, slug text, name text, race_type public.race_type, organizer text,
  start_date date, end_date date, venue text, city text, region text, country_code text,
  lat double precision, lng double precision, formats public.race_format[], categories text[],
  price_min numeric, price_max numeric, currency text, registration_url text,
  registration_status public.registration_status, image_url text, description_fr text,
  description_en text, source text, source_url text, is_sponsored boolean,
  updated_at timestamptz, distance_km double precision
)
language sql
stable
set search_path = public, extensions
as $$
  select
    r.id, r.slug, r.name, r.race_type, r.organizer, r.start_date, r.end_date, r.venue,
    r.city, r.region, r.country_code::text, r.lat, r.lng, r.formats, r.categories,
    r.price_min, r.price_max, r.currency::text, r.registration_url, r.registration_status,
    r.image_url, r.description_fr, r.description_en, r.source, r.source_url,
    r.is_sponsored, r.updated_at, null::double precision
  from public.races r
  where r.slug = get_race_by_slug.slug
  limit 1
$$;

revoke all on function public.get_race_by_slug from public;
grant execute on function public.get_race_by_slug to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- slugify + upsert_races (collecteurs)
-- ---------------------------------------------------------------------------
create or replace function public.slugify(txt text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select trim(both '-' from regexp_replace(lower(unaccent(coalesce(txt, ''))), '[^a-z0-9]+', '-', 'g'))
$$;

-- Entrée : tableau jsonb d'objets RaceInput (shared/race.ts), lat/lng inclus.
-- Clé de dédoublonnage : (source, source_id). Le slug n'est généré qu'à la création
-- (stable ensuite). Retourne {inserted, updated}.
create or replace function public.upsert_races(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  item jsonb;
  base_slug text;
  final_slug text;
  existing_id uuid;
  n_ins int := 0;
  n_upd int := 0;
  v_formats public.race_format[];
  v_cats text[];
begin
  if payload is null or jsonb_typeof(payload) <> 'array' then
    raise exception 'upsert_races: payload must be a jsonb array';
  end if;

  for item in select * from jsonb_array_elements(payload) loop
    v_formats := coalesce(
      array(select jsonb_array_elements_text(coalesce(item->'formats', '[]'::jsonb)))::public.race_format[], '{}');
    v_cats := coalesce(array(select jsonb_array_elements_text(coalesce(item->'categories', '[]'::jsonb))), '{}');

    select id into existing_id from public.races
      where source = item->>'source' and source_id = item->>'source_id';

    if existing_id is null then
      base_slug := public.slugify((item->>'name') || ' ' || (item->>'city') || ' ' || (item->>'start_date'));
      final_slug := base_slug;
      if exists (select 1 from public.races where slug = final_slug) then
        final_slug := base_slug || '-' || substr(md5((item->>'source') || ':' || (item->>'source_id')), 1, 6);
      end if;

      insert into public.races (
        slug, name, race_type, organizer, start_date, end_date, venue, city, region, country_code,
        location, formats, categories, price_min, price_max, currency, registration_url,
        registration_status, image_url, description_fr, description_en, source, source_url, source_id,
        last_seen_at
      ) values (
        final_slug, item->>'name', (item->>'race_type')::public.race_type, item->>'organizer',
        (item->>'start_date')::date, (item->>'end_date')::date, item->>'venue', item->>'city',
        item->>'region', upper(item->>'country_code'),
        st_setsrid(st_makepoint((item->>'lng')::float8, (item->>'lat')::float8), 4326)::geography,
        v_formats, v_cats, (item->>'price_min')::numeric, (item->>'price_max')::numeric,
        coalesce(upper(item->>'currency'), 'EUR'), item->>'registration_url',
        coalesce((item->>'registration_status')::public.registration_status, 'unknown'),
        item->>'image_url', item->>'description_fr', item->>'description_en',
        item->>'source', item->>'source_url', item->>'source_id', now()
      );
      n_ins := n_ins + 1;
    else
      update public.races set
        name = item->>'name',
        race_type = (item->>'race_type')::public.race_type,
        organizer = item->>'organizer',
        start_date = (item->>'start_date')::date,
        end_date = (item->>'end_date')::date,
        venue = item->>'venue',
        city = item->>'city',
        region = item->>'region',
        country_code = upper(item->>'country_code'),
        location = st_setsrid(st_makepoint((item->>'lng')::float8, (item->>'lat')::float8), 4326)::geography,
        formats = v_formats,
        categories = v_cats,
        price_min = (item->>'price_min')::numeric,
        price_max = (item->>'price_max')::numeric,
        currency = coalesce(upper(item->>'currency'), 'EUR'),
        registration_url = item->>'registration_url',
        registration_status = coalesce((item->>'registration_status')::public.registration_status, 'unknown'),
        image_url = coalesce(item->>'image_url', image_url),
        description_fr = coalesce(item->>'description_fr', description_fr),
        description_en = coalesce(item->>'description_en', description_en),
        source_url = item->>'source_url',
        last_seen_at = now()
      where id = existing_id;
      n_upd := n_upd + 1;
    end if;
  end loop;

  return jsonb_build_object('inserted', n_ins, 'updated', n_upd);
end;
$$;

revoke all on function public.upsert_races(jsonb) from public, anon, authenticated;
grant execute on function public.upsert_races(jsonb) to service_role;
