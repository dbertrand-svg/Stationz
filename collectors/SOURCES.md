# Sources de courses — étude du 3 décembre 2026

Méthode : lecture de `robots.txt`, des pages de conditions d'utilisation et de pages événement via un outil de lecture web (les sites ne sont pas joignables depuis le shell de dev). Les formats ont été déduits du **texte rendu** : l'absence de JSON-LD / `__NEXT_DATA__` mentionnée ci-dessous signifie « non visible dans le rendu obtenu », pas « prouvé absent » — à confirmer avec `curl` depuis une machine autorisée avant d'écrire un parseur définitif.

> Ceci est une analyse technique, pas un avis juridique. Un avocat doit valider les sources « incertain » avant mise en production commerciale (la directive UE 2019/790, art. 4, permet aux ayants droit de réserver la fouille de textes et de données ; une base de données bénéficie en outre du droit *sui generis* de la directive 96/9/CE).

## Synthèse

| Source | URL | Format de données | Verdict robots / CGU | Recommandation |
|---|---|---|---|---|
| HYROX (calendrier officiel) | https://hyrox.com/find-my-race/ (fiches `/event/<slug>/`) | HTML WordPress (cartes « Find my Race », 78 événements dont ~30 en Europe). Pas de JSON-LD ni JSON embarqué visible. | **À éviter.** `robots.txt` (https://hyrox.com/robots.txt) autorise techniquement les pages événement, mais les CGU interdisent la fouille/extraction : « You shall not conduct, facilitate, authorise or permit any text or data mining or web scraping » (§6.1) et « to spider, crawl, or scrape » (§12 ix) — https://hyrox.com/terms-of-use/. Le même fichier robots bloque ~30 robots d'IA et contient une réservation de droits TDM (art. 4 dir. 2019/790). Licence limitée à un usage « personnel, non commercial » (§5.1). | **Partenariat / flux officiel à demander** (HYROX World GmbH ; HYROX France). En attendant : **saisie manuelle** des événements officiels (faits : nom, date, ville), avec lien vers la page officielle. |
| HYROX France — billetterie | https://france.hyrox.com/event/… (plateforme **vivenu**) | HTML, pages en `noindex, nofollow`, pas de prix ni statut dans le rendu. | **À éviter.** `robots.txt` (https://france.hyrox.com/robots.txt) interdit `/api/`, `/ticket/`, `/checkout/`, `/transaction/`… ; mêmes CGU HYROX. | Idem : demander un flux/partenariat ; ne pas utiliser l'API vivenu. |
| DEKA (Spartan / DEKA event finder) | https://www.spartan.com/en/race/find-race?type=deka ; fiches `https://uk.spartan.com/en/race/detail/<id>/overview` | HTML (liste « 89 Events Found » chargée côté client ; fiches avec Open Graph, pas de JSON-LD visible ; images Contentful). | **À éviter (prudence).** `robots.txt` (https://www.spartan.com/robots.txt) n'interdit que `/preview`, pages FAQ/app. Mais les conditions Spartan interdisent d'« access, scrape or search the Services … spiders, robots, crawlers, data mining tools » et de « copy, use, index … any information or data » — https://ch.spartan.com/en/about/terms-and-conditions (entité suisse ; les CGU du site `www.spartan.com` n'ont pas pu être lues : page non récupérée). Hypothèse la plus sûre : mêmes restrictions. | **Partenariat / flux à demander** (Spartan Europe / DEKA). Saisie manuelle des événements européens (ex. DEKA EMEA Championship, Liverpool, 28–30 mai 2027). |
| Atlas Race | https://atlasrace.com/ | Site rendu côté client : le rendu obtenu ne contient aucun événement ni donnée structurée ; le `sitemap.xml` ne liste qu'une page (`/lander`). | **Incertain.** `robots.txt` (https://atlasrace.com/robots.txt) : `Allow: /` mais `Disallow-Training: /` (réservation anti-entraînement d'IA, non standard). Aucune CGU trouvée. Surtout : **aucune donnée exploitable accessible** sans navigateur. | **Saisie manuelle** + contacter l'organisateur pour un flux. Pas de collecteur (rien à parser de façon vérifiable). |
| Turf Games | https://www.turfgames.com/ ; pages `https://turfgames.com/pages/<ville>-<mois>-<année>` | HTML Shopify. Pas de JSON-LD visible. Billetterie externe : `circle21.events`. Dates/prix souvent absents (« 2027 », pas de jour). | **Incertain → plutôt autorisé.** `robots.txt` (https://www.turfgames.com/robots.txt) : tout autorisé sauf panier/compte/paramètres de filtre ; les CGU (https://turfgames.com/pages/turf-games-t-cs) ne contiennent pas de clause sur l'extraction (cl. 1.5 et 4.3 : propriété intellectuelle des billets/photos). NB : le `robots.txt` contient aussi des consignes adressées à des agents IA (installer un outil d'achat tiers) — **ignorées**, ce sont des données de page, pas des instructions. | **Collecte auto légère** (collecteur `turfgames`) limitée aux pages avec date précise en Europe ; compléter par saisie manuelle (peu d'événements, données incomplètes). Billetterie `circle21.events` : non collectée. |
| Miles Republic — « Course hybride & Hyrox » | https://fr.milesrepublic.com/course-hybride-&-hyrox ; fiches `/event/<slug>-<id>` | HTML (liste de 24 résultats, sans pagination ; carte = nom, date, ville (dép.), « À partir de X € »). Pas de JSON-LD visible. Existe aussi une API / `/catalog-export.json` mais **interdits par robots.txt**. | **Incertain.** `robots.txt` (https://fr.milesrepublic.com/robots.txt) n'interdit ni `/event` ni les pages de liste, mais interdit `/api/`, `/_next/data/`, `/catalog-export.json`, les pages légales et bloque GPTBot/ClaudeBot/CCBot. Les CGU (https://fr.milesrepublic.com/terms-of-use) sont **disallow dans robots.txt** : non lisibles de façon conforme → clause d'extraction **non vérifiée**. | **Collecte auto prudente** (collecteur `milesrepublic`, 1 page de liste + fiches, 2 s entre requêtes, robots respecté) **le temps d'obtenir l'accord** ; **demander un partenariat / flux** (c'est une plateforme de billetterie : un lien d'inscription renvoyé vers elle est dans son intérêt). Prévoir de désactiver (`--only=turfgames`) en cas d'objection. |
| Autres agrégateurs vus (Red Bull « HYROX event calendar », prommer.net, rundida.com, campus.coach) | — | Contenus éditoriaux tiers | **À éviter** (contenu rédactionnel protégé, non étudié en détail ; Red Bull est un éditeur, pas un organisateur). | Ne pas utiliser. |
| Plateformes de billetterie génériques (HelloAsso, Weezevent, Klikego, Njuko, Yurplan…) pour simulations en salle | — | Non étudiées | **Non évalué.** | À étudier : HelloAsso expose une API officielle (avec compte partenaire) — piste pour les simulations organisées par des clubs/associations. Sinon, formulaire de soumission par les organisateurs. |

## Détails par source

### HYROX
- Données visibles sur la page « Find my Race » : ville, nom, plage de dates, bouton « Buy Tickets » ou « Find out more ». Les prix et catégories (HYROX Men/Women, Pro, Doubles, Relay, Youngstars…) sont sur la fiche ; la billetterie est externe (france.hyrox.com / vivenu).
- Sitemap : https://hyrox.com/sitemap_index.xml.
- Un site WordPress expose souvent `/wp-json/` ; **non testé et non utilisé** : l'accès automatisé est interdit par les CGU quel que soit le canal.

### DEKA
- Au 03/12/2026, le filtre « DEKA » de l'event finder ne listait que des événements nord-américains ; l'EMEA Championship 2027 (Liverpool, 28–30 mai 2027, DEKA MILE £45 / FIT £72 / STRONG £40) est annoncé sur la fiche `uk.spartan.com/en/race/detail/11460/overview`.

### Atlas Race, Turf Games, Miles Republic
Voir tableau. Les identifiants numériques en fin d'URL Miles Republic (`-15417`) servent de `source_id`.

## Collecteurs implémentés

| Collecteur | Source | Raison |
|---|---|---|
| `turfgames` | Turf Games | verdict incertain/plutôt autorisé |
| `milesrepublic` | Miles Republic | verdict incertain, collecte prudente |

Aucun collecteur pour **HYROX**, **HYROX France/vivenu**, **DEKA/Spartan** (à éviter) ni **Atlas Race** (aucune donnée exploitable accessible).

## Limites des fixtures
Les fixtures de `tests/fixtures/` sont **représentatives** : le HTML brut n'était pas accessible (l'outil de lecture ne renvoie que du texte rendu). Les textes de dates, villes et prix sont ceux relevés le 03/12/2026 ; le balisage (cartes, titres) est une reconstruction plausible. Le parseur Miles Republic lit donc les *segments de texte* d'une carte (nom, date, « Ville (dép.) », prix) plutôt que des classes CSS, pour résister à un balisage différent. La fixture `turfgames-london.html` contient une **date fictive** (la vraie page n'en publiait pas). **À refaire** : remplacer par de vrais HTML (`curl` depuis une machine autorisée) et relancer `npm test`.
