# Stationz — Architecture (V1)

Annuaire des courses Hyrox, simulations Hyrox et formats proches (DEKA, Atlas Race, Turf Games, Spartan Fit…) en France et en Europe.
Web + iOS + Android à partir d'une seule base de code. Langues : FR + EN. Budget run : 0–20 €/mois au lancement.

## Périmètre V1 (cible début janvier 2027)
- Collecte automatique des courses (sources publiques, CGU vérifiées)
- Recherche + filtres : type, pays/région/ville, rayon autour de moi, dates, format (solo/duo/relais), catégorie, prix, statut inscriptions
- Carte + liste
- Fiche course : date, lieu, formats, tarifs, lien d'inscription, source
- FR/EN
- Préparé mais non activé en V1 : comptes (favoris/alertes), pub "sponsorisé", premium

## Stack
| Couche | Choix | Pourquoi |
|---|---|---|
| App (web + iOS + Android) | Expo (React Native) + Expo Router + TypeScript | Un seul code, export web statique, builds stores via EAS |
| UI | Composants maison, thème "sportif & coloré" | Pas de dépendance lourde |
| Carte | react-native-maps (natif) / Leaflet + OpenStreetMap (web) | Gratuit, pas de clé payante |
| i18n | i18next + expo-localization | FR/EN, extensible |
| Back-end | Supabase (Postgres + PostGIS, Auth, RLS) | Offre gratuite, SQL standard, pas de verrou |
| Collecte | Node/TypeScript, collecteurs par source, exécutés par GitHub Actions (cron quotidien) | Gratuit, journalisé |
| Hébergement web | Vercel (ou Cloudflare Pages) | Gratuit |
| Builds mobiles | EAS Build (offre gratuite) | Publication App Store / Play |

## Arborescence
```
stationz/
  app/                 # application Expo (web + mobile)
  supabase/            # migrations SQL, seed, politiques RLS
  collectors/          # collecteurs de courses + normalisation + upsert
  .github/workflows/   # CI + cron de collecte
```

## Modèle de données (simplifié)
- `races` : id, slug, name, race_type (hyrox | hyrox_sim | deka | atlas | turf_games | spartan_fit | other_fitness_race), organizer, start_date, date_precision (day | month), end_date, venue, city, region, country_code, location (geography Point), formats[] (solo|duo|relay), categories[], price_min, price_max, currency, registration_url, registration_status (open|soon|closed|sold_out), image_url, source, source_url, source_id, is_sponsored, last_seen_at, created_at, updated_at
- `race_translations` : race_id, locale, description
- `admins` (user_id) + `is_admin()` : back-office `/admin` de saisie manuelle (`source = 'manual'`) pour HYROX / DEKA (collecte interdite par leurs CGU)
- `profiles`, `favorites`, `alerts` (préparés pour V2)
- Index : GIST sur location, (start_date), (race_type), unique (source, source_id)
- Fonction RPC `search_races(...)` : filtres + rayon (ST_DWithin) + pagination

## Principes
- Aucune dépendance propriétaire (MWM ou autre) : tout est open source ou remplaçable (Supabase = Postgres standard).
- Marque : "HYROX" cité uniquement de façon descriptive, jamais dans le nom/logo.
- Photos : jamais copiées depuis les sites organisateurs ; images libres de droits par type/ville.
- Collecte : respect robots.txt / CGU ; une source interdite est écartée ou passe par partenariat.
- Secrets uniquement en variables d'environnement.
