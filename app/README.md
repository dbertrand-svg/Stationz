# Stationz — application (web + iOS + Android)

Annuaire des courses Hyrox, simulations Hyrox et formats proches (Deka, Atlas, Turf Games, Spartan Fit…) en France et en Europe.
Expo SDK 58 · Expo Router · TypeScript strict · i18next (FR/EN).

> « HYROX » est une marque de son propriétaire. Stationz est indépendant et non affilié.

## Prérequis
- Node.js 20+ et npm
- (mobile) l'app **Expo Go** ne suffit pas pour `react-native-maps` en configuration complète : utiliser un *development build* (voir plus bas). Le web fonctionne sans rien d'autre.

## Lancer en local
```bash
cd app
npm install
cp .env.example .env        # optionnel : sans variables, l'app utilise des données de démonstration
npm run web                 # http://localhost:8081
npm run ios                 # nécessite macOS / simulateur
npm run android             # nécessite Android Studio / émulateur
```

### Données : Supabase ou démo
- Avec `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY`, l'app appelle les RPC `search_races` et `get_race_by_slug`
  (arguments nommés identiques à la signature SQL : `q`, `types`, `country_code`, `lat`, `lng`, `radius_km`, `date_from`… ; voir `toRpcArgs` dans `src/api/races.ts`).
- Sans variables, `src/api/mockRaces.ts` fournit 13 courses fictives en 2027 (dont une à « date à confirmer ») et le même filtrage est appliqué en TypeScript (`src/lib/filterRaces.ts`, rayon haversine inclus).
- Le contrat de données est copié depuis `../shared/race.ts` : `npm run sync:contract` après toute modification.

## Back-office (`/admin`)
Route cachée (hors onglets) pour saisir à la main les courses HYROX / DEKA. Nécessite Supabase (sinon : message « Configurez Supabase »).
Connexion par lien magique (web) ou e-mail + mot de passe, puis vérification `is_admin()` : voir `../supabase/README.md` § 5 pour devenir admin.
Liste (recherche, source, modifier/supprimer uniquement pour `source = 'manual'`) et formulaire complet avec validation ; `date_precision = 'month'` s'affiche « Mars 2027 (date à confirmer) ».
Code : `src/app/admin/`, `src/api/admin*.ts`, `src/lib/adminForm.ts` (validation pure, testée).

## Qualité
```bash
npm run typecheck           # tsc --noEmit
npm test                    # jest-expo : filtres, parité des clés i18n FR/EN, couche API (mock)
npm run export:web          # expo export --platform web  ->  dist/
```

## Export web
```bash
npm run export:web          # génère dist/ (SPA : sortie "single")
npx serve dist -s           # test local ; réécrire toutes les routes vers index.html
```
Déploiement Vercel : racine du projet = `app/`, `vercel.json` fourni (build + réécriture SPA).
Cloudflare Pages : commande `npx expo export --platform web`, dossier `dist`, règle SPA (`/* /index.html 200`).
Définir les variables `EXPO_PUBLIC_*` dans les réglages de l'hébergeur.

## Builds mobiles (EAS)
```bash
npm i -g eas-cli            # ou npx eas-cli@latest
eas login
eas init                    # crée le projet EAS, ajoute extra.eas.projectId dans app.config.ts
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value "https://xxx.supabase.co"
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "..."
eas build --profile development --platform all   # development build (client de dev)
eas build --profile production --platform all    # builds pour les stores
eas submit --platform ios      # App Store Connect
eas submit --platform android  # Google Play
```
Avant publication : remplacer les identifiants placeholders `app.stationz` (iOS `bundleIdentifier`, Android `package`) dans `app.config.ts`,
et l'adresse `contact@stationz.app` dans `src/i18n/locales/*.json`.

## Cartes (sans clé payante)
- **Web** : Leaflet + tuiles OpenStreetMap (`src/components/RaceMap.web.tsx`).
- **iOS** : Apple Plans via `react-native-maps` (aucune clé).
- **Android** : `react-native-maps` avec `mapType="none"` et tuiles OpenStreetMap (aucune clé Google). Les tuiles `tile.openstreetmap.org` sont soumises à la
  [politique d'usage OSM](https://operations.osmfoundation.org/policies/tiles/) : prévoir un fournisseur de tuiles dédié (MapTiler, Stadia, auto-hébergé) si le trafic croît.

## Structure
```
app/
  app.config.ts  eas.json  vercel.json  .env.example
  assets/                     icône, splash, favicon (npm run assets pour les régénérer)
  scripts/                    sync-contract.mjs, generate-assets.mjs
  src/
    app/                      routes Expo Router : (tabs)/index|map|about, filters (modal), race/[slug]
    api/                      races.ts (Supabase RPC + repli mock), mockRaces.ts, supabase.ts
    lib/                      filterRaces.ts (fonction pure testée), format.ts
    components/               RaceCard, TypeBadge, StatusBadge, Chip, GradientButton, RaceMap(.web)
    features/                 FavoriteButton, AdSlot, usePremium, FeatureGate (derrière les flags)
    config/                   features.ts (flags, tous false), env.ts
    i18n/                     index.ts + locales/fr.json, en.json
    state/                    SearchContext (filtres partagés liste/carte)
    theme/                    couleurs, dégradés par type de course
    types/race.ts             copie du contrat partagé
    __tests__/                tests unitaires
```

## Feature flags
`src/config/features.ts` : `accounts`, `favorites`, `alerts`, `ads`, `premium` — tous à `false` en V1.
Le badge « Sponsorisé » s'affiche dès qu'une course a `is_sponsored = true` (indépendamment des flags).

## Langues
FR et EN, détection de la langue de l'appareil (`expo-localization`), bascule manuelle dans l'onglet « À propos » (choix mémorisé).
Toutes les chaînes sont dans `src/i18n/locales/` ; un test vérifie la parité des clés.
