# Collecteurs Stationz

Collecte quotidienne des courses (Hyrox, simulations, DEKA, Turf Games…) vers Supabase. Sortie conforme à `RaceInput` (`../shared/race.ts`).

**Avant tout, lire [`SOURCES.md`](SOURCES.md)** : seules les sources dont les CGU/robots.txt le permettent ont un collecteur. HYROX officiel et DEKA/Spartan sont **à éviter** (CGU interdisant l'extraction) : passer par partenariat ou saisie manuelle.

## Installation

```bash
cd collectors
npm ci          # Node 22
npm run typecheck
npm test
```

## Utilisation

```bash
npm run collect:dry                      # affiche le JSON, n'écrit rien
npm run collect:dry -- --only=turfgames  # un seul collecteur
npm run collect                          # upsert Supabase
```

Variables d'environnement :

| Variable | Rôle |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | requises hors `--dry-run` (secrets GitHub, jamais en clair) |
| `BOT_CONTACT` | URL/e-mail de contact dans le User-Agent `StationzBot/1.0 (+contact)` — **à renseigner** (variable GitHub `BOT_CONTACT`) |
| `NOMINATIM_ENABLED=1` | active le repli de géocodage Nominatim (désactivé par défaut ; 1 req/s, cache) |
| `EXCLUDE_TENTATIVE_DATES=1` | écarte les événements « date à confirmer » (par défaut gardés avec `date_precision = 'month'`, date = 1er du mois) |
| `MILES_LISTING_URLS` | URLs de liste Miles Republic séparées par des virgules |
| `MILES_MAX_DETAIL` | nombre max de fiches détail lues (défaut 150) |

Options : `--dry-run`, `--only=a,b`, `--include-past`.

## Fonctionnement

```
src/collectors/<source>.ts   collect() (réseau) + parse(raw) PURE -> RaceInput[]
src/http.ts / robots.ts      client poli : User-Agent, robots.txt vérifié (abstention si illisible), 2 s entre requêtes/hôte, retries
src/normalize.ts             dates FR/EN, prix, pays, formats/catégories, type de course, géocodage statique (+ hook Nominatim)
src/geo-data.ts              villes européennes + communes FR + préfectures (repli département, position approximative)
src/schema.ts                validation zod ; vérifie la compatibilité avec shared/race.ts
src/dedupe.ts                doublons (source, source_id) puis inter-sources (date + ville + type + nom proche)
src/run.ts                   orchestration ; un collecteur en échec n'arrête pas les autres
```

L'upsert appelle `POST /rest/v1/rpc/upsert_races` avec `Prefer: params=single-object` : le tableau JSON de courses est passé comme unique argument `jsonb` de `upsert_races(jsonb)` (quel que soit le nom du paramètre). Codes de sortie : 0 OK, 1 tous les collecteurs en échec ou upsert refusé, 2 variables manquantes.

Règles produit appliquées : pas d'image copiée (`image_url = null`), pas de texte descriptif copié, « HYROX » uniquement dans `race_type`/noms descriptifs, une simulation d'un tiers est `hyrox_sim` (jamais `hyrox`).

## Ajouter une source

1. Vérifier robots.txt et CGU, documenter dans `SOURCES.md`.
2. Créer `src/collectors/<source>.ts` (exporter `collector`, `parse`), ajouter une fixture réelle dans `tests/fixtures/` et des tests.
3. Déclarer le collecteur dans `src/collectors/index.ts`.

## Limites connues

- Fixtures reconstruites (voir `SOURCES.md`) : valider contre le vrai HTML.
- Événements « date à confirmer + mois » gardés avec `date_precision = 'month'` (start_date = 1er du mois) ; `EXCLUDE_TENTATIVE_DATES=1` pour les écarter.
- Communes inconnues : repli sur la préfecture du département (approximatif) ou abandon de l'événement ; compléter `geo-data.ts`.
- La collecte tourne depuis GitHub Actions : à adapter si une source bloque les IP de datacenter (ne pas contourner).
