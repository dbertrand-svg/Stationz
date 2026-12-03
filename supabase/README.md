# Stationz — Base de données Supabase

Postgres + PostGIS, avec RLS. Contrat de données : `../shared/race.ts`.

Contenu :
- `migrations/0001_init.sql` : extensions (postgis, unaccent), enums, table `races`, tables V2 (`profiles`, `favorites`, `alerts`), index, RLS.
- `migrations/0002_search.sql` : fonctions `search_races(...)`, `get_race_by_slug(slug)`, `upsert_races(jsonb)`.
- `migrations/0003_admin.sql` : colonne `date_precision`, table `admins`, fonction `is_admin()`, politiques RLS d'écriture pour les admins (courses `source = 'manual'` uniquement), RPC `admin_list_races(q, include_past)`.
- `seed.sql` : 20 courses de **démonstration** (`source = 'demo'`, données fictives, dates 2027).

## 1. Créer un projet Supabase gratuit

1. Créez un compte sur <https://supabase.com> puis cliquez sur **New project**.
2. Choisissez une organisation (offre **Free**), un nom (ex. `stationz`), un mot de passe de base de données (conservez-le) et une région proche (ex. `eu-west-3` Paris ou `eu-central-1`).
3. Attendez la fin du provisionnement (~2 minutes).
4. Dans **Project Settings > API**, notez :
   - `Project URL` et la clé `anon` (publique) : à mettre dans l'application (variables d'environnement `EXPO_PUBLIC_...`) ;
   - la clé `service_role` : **secrète**, uniquement pour les collecteurs (GitHub Actions secrets). Ne jamais la mettre dans l'application.

Note : l'offre gratuite met le projet en pause après une semaine d'inactivité ; une requête quotidienne (le cron de collecte) suffit à l'éviter.

## 2a. Appliquer migrations + seed via l'éditeur SQL (le plus simple)

Dans **SQL Editor > New query**, collez et exécutez **dans cet ordre** le contenu de :
1. `migrations/0001_init.sql`
2. `migrations/0002_search.sql`
3. `migrations/0003_admin.sql`
4. `seed.sql` (optionnel, données de démo)

## 2b. Appliquer via la CLI Supabase

```bash
npm i -g supabase            # ou : npx supabase ...
cd stationz
supabase login
supabase link --project-ref <REF_DU_PROJET>   # la référence figure dans l'URL du projet
supabase db push                              # applique supabase/migrations/*.sql
# seed : via l'éditeur SQL, ou :
psql "postgresql://postgres:<MOT_DE_PASSE>@db.<REF>.supabase.co:5432/postgres" -f supabase/seed.sql
```

Pour un environnement local (Docker requis) : `supabase start` puis `supabase db reset` applique automatiquement migrations et `seed.sql` (déclaré par défaut dans `supabase/config.toml` après `supabase init`).

## 3. Vérifier

```sql
select count(*) from races;                                            -- 20 après le seed
select slug, city, distance_km
  from search_races(lat => 43.6047, lng => 1.4442, radius_km => 300);  -- autour de Toulouse
select * from get_race_by_slug('demo-paris-2027');
```

Depuis l'application (supabase-js) :

```ts
const { data } = await supabase.rpc('search_races', { types: ['hyrox_sim'], lat: 43.6, lng: 1.44, radius_km: 100 });
```

Par défaut, seules les courses futures (`start_date >= current_date`) sont renvoyées si `date_from` est absent. `limit` est plafonné à 200.

## 4. Collecteurs

`upsert_races` accepte aussi `date_precision` (`'day'` par défaut, `'month'` pour « date à confirmer + mois », `start_date` = 1er du mois).

Les collecteurs utilisent la clé `service_role` et appellent la fonction `upsert_races` (réservée à `service_role`) avec un tableau JSON d'objets `RaceInput` (lat/lng inclus) :

```ts
await supabase.rpc('upsert_races', { payload: [ /* RaceInput[] */ ] });  // -> { inserted, updated }
```

Le slug est généré à la création (nom + ville + date), la clé de dédoublonnage est `(source, source_id)`, et `last_seen_at` est mis à jour à chaque passage.

## 5. Back-office : devenir administrateur

Le back-office de saisie manuelle (`/admin` dans l'application) sert aux courses HYROX et DEKA, dont les CGU interdisent la collecte automatique.

1. Dans **Authentication > Providers**, vérifiez que « Email » est activé. Dans **Authentication > URL Configuration**, ajoutez l'URL de l'application (ex. `https://votre-domaine/admin` et `http://localhost:8081/admin`) aux *Redirect URLs* (nécessaire au lien magique).
2. Ouvrez `/admin` dans l'application et connectez-vous une première fois (lien magique, ou e-mail + mot de passe créé via **Authentication > Users > Add user**). Le compte est créé dans `auth.users`, mais l'accès est refusé : c'est normal.
3. Dans **SQL Editor**, rendez ce compte administrateur :

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'vous@example.com';
```

4. Rechargez `/admin` : la liste des courses apparaît. Pour retirer l'accès : `delete from public.admins where user_id = '...';`.
5. Recommandé ensuite : désactivez les inscriptions publiques (**Authentication > Sign In / Providers > Allow new users to sign up** = off) pour que personne d'autre ne puisse créer de compte. Même sans cela, seuls les comptes présents dans `admins` peuvent écrire.

Règles appliquées par la base (RLS) : un admin peut créer, modifier et supprimer uniquement les courses `source = 'manual'` (le `source_id` est un uuid et le `slug` est générés à l'insertion) ; les lignes des collecteurs restent en lecture seule. `admin_list_races` est refusée aux non-admins. `date_precision = 'month'` impose `start_date` = 1er du mois et pas de `end_date`.

## 6. Supprimer les données de démo

```sql
delete from public.races where source = 'demo';
```

## Sécurité (RLS)

- `races` : lecture publique (anon) ; écriture réservée à `service_role` et, pour les lignes `source = 'manual'`, aux comptes listés dans `admins`.
- `admins` : chaque utilisateur ne voit que sa propre ligne ; aucune écriture via l'API.
- `profiles`, `favorites`, `alerts` (V2) : accès limité à leur propriétaire (`auth.uid()`).
