# ParcSignal — PLAN

> Statut : **proposition, en attente de validation.** Aucun code n'est écrit avant ton feu vert.
> Date : 7 décembre 2026.

## 0. Ce qui manque pour démarrer

Le dépôt est vide. Ces fichiers, cités dans le brief, ne sont pas là :

| Fichier attendu | Ce qui en dépend | Bloquant pour |
|---|---|---|
| `/landing/index.html` (v2) + `yaris-*.webp` | Vérifier que le produit tient **exactement** les promesses de la landing (formules, canaux, wording) | Validation finale du plan (§ 9) |
| `/samples/` : bannière Nad Autos originale (1080×1350 et 1080×1080 si elle existe), photos d'exemple | Gabarit pixel-perfect + test de comparaison d'images (critère Phase 1) | PR 4 |
| `/samples/story-spec.md` | Gabarit story | PR 5 |
| **Polices** utilisées par la bannière actuelle (fichiers .ttf/.otf + licence), **logo vectoriel** (SVG/PDF), codes couleur | Reproduire « à l'identique » | PR 4 |

Ce plan s'appuie donc sur le brief seul. Je le relirai quand la landing sera ajoutée.

---

## 1. Architecture

```
                  ┌─────────────────────────────── Téléphone (PWA) ──────────────────────────────┐
                  │ Next.js App Router · Tailwind · OCR plaque (tesseract.js WASM) · caméra natif │
                  └───────────────┬──────────────────────────────────────────────────────────────┘
                                  │ HTTPS (Server Actions + Route Handlers)
┌─────────────────────────────────▼────────────────────────────────┐        ┌──────────────────────┐
│ app (Next.js, Node runtime)                                      │        │ worker (Node)        │
│  · auth (Auth.js : magic link + Google)                          │ BullMQ │  · render (Playwright│
│  · domaine : garages, VO, photos, textes, règles                 ├───────►│    → PNG / PDF)      │
│  · PlateProvider (principal → secours → cache)                   │ Redis  │  · video (ffmpeg)    │
│  · AI (Claude : texte, classement des vues)                      │        │  · publish (Meta)    │
│  · Stripe (webhooks), quotas                                     │        │  · scheduled jobs    │
└──────────┬──────────────────────────────┬────────────────────────┘        └──────────┬───────────┘
           │                              │                                            │
   PostgreSQL (Prisma)            Stockage S3 (UE)  ◄──────────────────────────────────┘
```

**Un seul dépôt, un seul `package.json`, deux processus** : `app` (Next.js) et `worker` (même code de domaine, point d'entrée `src/worker/index.ts`). Pas de monorepo multi-paquets : inutile à cette taille.

### Choix techniques (et écarts au brief)

| Sujet | Choix | Pourquoi |
|---|---|---|
| Rendu des gabarits | **Playwright (Chromium) uniquement**, pas Satori | « À l'identique » exige du vrai CSS (ombres, `clip-path`, polices exactes, crénage). Satori ne gère qu'un sous-ensemble de CSS. Playwright sort aussi le PDF A4 de l'affichette. Une instance Chromium réutilisée par le worker : ~150–300 ms par rendu. |
| Gabarits | Composants React rendus en HTML statique (`renderToStaticMarkup`) + CSS par garage | Un gabarit = un dossier `templates/<garage-slug>/banner.tsx` versionné dans git, testé par comparaison d'images. Les **valeurs** (couleurs, logo, adresse) viennent de la base ; la **mise en page** fidèle est du code. Pour un nouveau garage, on part d'un gabarit générique paramétrable. |
| Doublons photo | **Hash perceptuel (dHash via sharp)**, pas l'IA | Déterministe, gratuit, instantané. L'IA (Claude vision) sert au classement des vues (« est-ce bien l'avant gauche ? »). |
| Texte d'annonce | **Hybride** : gabarit rempli de façon déterministe ; le LLM ne produit que les champs « rédactionnels » (version nettoyée, ligne d'options, lecture de la fiche papier en option) ; puis contrôle des règles | Un gabarit verrouillé rempli par du code ne peut pas dériver. Le LLM seul risquerait d'ajouter « reprise possible ». Les règles sont vérifiées après coup dans tous les cas. **→ Question Q6.** |
| Prise de vue | Écran guide (silhouette + nom de la vue) **puis appareil photo natif** (`<input type="file" accept="image/*" capture="environment">`) | `getUserMedia` dans une PWA iOS donne une résolution vidéo (souvent 1920×1080 au mieux, pas de flash, pas d'autofocus fin). L'appareil natif donne la vraie qualité photo. Variante « viseur avec silhouette en surimpression » possible en option si les pilotes la préfèrent. |
| File de tâches | BullMQ + Redis ; **file en mémoire si `REDIS_URL` absent** (mode démo) | Rendus, vidéo, publications programmées, relances. |
| Auth | Auth.js v5 : magic link (e-mail via Brevo, prestataire FR) + Google | |
| Hébergement | **Scaleway (Paris)** : Serverless Containers ou une Instance, Managed PostgreSQL, Managed Redis, Object Storage | Données en UE (RGPD), S3 compatible, Chromium + ffmpeg dans une image Docker. Alternative : OVHcloud. Vercel est écarté pour le worker (Chromium + ffmpeg + jobs longs). |
| Tests | Vitest (domaine, règles, gabarits de texte), Playwright test (parcours mobile iPhone/Pixel), **comparaison d'images** (`pixelmatch`) des gabarits vs références | |

---

## 2. Modèle de données (Prisma, résumé)

```prisma
model Garage {            // locataire
  id, slug, name, legalName, siret?, address, accessDirections, wazeQuery,
  openingHours (Json), phone, timezone = "Indian/Reunion", country = "RE",
  brand        Brand?
  textTemplate TextTemplate?
  rules        GarageRule[]
  settings     GarageSettings   // maskPlates=false, backgroundRemoval=false, defaultChannels…
  memberships, vehicles, channelConnections, subscription, costEvents
}

model Brand { garageId, logoKey, logoSvgKey?, primary, secondary, accent, textColor,
              fontFamily, templateSlug /* "nad-autos" | "generic" */, mentions (Json) }

model TextTemplate { garageId, body /* syntaxe {{marque}} … */, version, updatedAt }

model GarageRule { garageId, kind /* FORBIDDEN_PHRASE | SAME_TEXT_ALL_CHANNELS | STRIKE_PRICE_FORMAT */,
                   config (Json), enabled }

model User { id, email, name?, image? }
model Membership { userId, garageId, role /* OWNER | SELLER */ }

model Vehicle {           // fiche VO
  id, garageId, createdById, createdAt,
  plate, vin?, make, model, version?, trim?, year, firstRegistration?, energy,
  fiscalPower?, gearbox /* MANUAL | AUTO */, gears?, seats?, color?,
  mileage?, price?, strikePrice?, options String[], optionsFreeText?,
  status /* DRAFT | READY | PUBLISHED | RESERVED | SOLD | ARCHIVED */,
  plateLookupId?, validatedAt?, validatedById?
  photos, assets, listingText, publications
}

model Photo { vehicleId, slot /* 1..10 ou null si importée hors slot */, position,
              storageKey, width, height, dhash, source /* CAMERA | GALLERY */,
              aiView? /* vue détectée */, aiConfidence?, aiWarning? }

model ListingText { vehicleId, body, generatedBody, editedByUser Boolean,
                    ruleViolations (Json), leboncoinTitle, leboncoinBody }

model Asset { vehicleId, kind /* BANNER_4x5 | BANNER_1x1 | STORY | POSTER_PDF | VIDEO | CAROUSEL_ITEM */,
              storageKey, inputHash /* re-rendu seulement si les données changent */,
              status /* PENDING | DONE | FAILED */, error? }

model PlateLookup { plateNormalized @unique, provider, payload (Json), fetchedAt, expiresAt }

model ChannelConnection { garageId, kind /* META */, fbPageId, igUserId,
                          accessTokenEnc /* chiffré AES-GCM */, scopes, expiresAt?, status }

model Publication { vehicleId, channel /* INSTAGRAM_FEED | INSTAGRAM_STORY | FACEBOOK_FEED | FACEBOOK_STORY */,
                    scheduledAt, status /* SCHEDULED | RUNNING | PUBLISHED | FAILED */,
                    externalId?, permalink?, attempts, lastError?, jobId }

model Subscription { garageId, stripeCustomerId, stripeSubscriptionId?, plan /* DECOUVERTE | PRO | PARC */,
                     status, trialEndsAt, currentPeriodEnd }

model CostEvent { garageId, vehicleId?, kind /* PLATE | AI_TEXT | AI_VISION | BG_REMOVAL | VIDEO_CPU */,
                  provider, units, amountMicros, currency, createdAt }

model AuditLog { garageId, userId, action, entity, entityId, data (Json), createdAt }
```

**Quota** : `count(Vehicle where garageId and createdAt in [début du mois, fin du mois[ )`, mois calendaire au fuseau du garage. Pas de compteur séparé à désynchroniser. → **Q3** (une fiche supprimée compte-t-elle ?).

---

## 3. Modules et interfaces clés

```ts
// src/domain/plate/PlateProvider.ts
interface PlateProvider { name: string; lookup(plate: NormalizedPlate): Promise<PlateData | null> }
// Implémentations : RapidApiPlateProvider, ApiPlaqueImmatProvider, AutomotivApiProvider, FakePlateProvider
// Composition : CachedPlateProvider(FallbackPlateProvider([principal, secours]))
// Chaque appel réel → CostEvent.

// src/domain/channels/ChannelAdapter.ts
interface ChannelAdapter {
  id: ChannelId; mode: "auto" | "kit";
  capabilities(): { carousel: boolean; story: boolean; schedule: boolean; maxMedia: number };
  prepare(vehicle, assets, text): Promise<PreparedPost>;      // kit : titre/texte/ZIP
  publish?(prepared, connection): Promise<{ externalId; permalink }>; // auto seulement
}
// MetaInstagramAdapter, MetaFacebookPageAdapter, LeboncoinKitAdapter, MarketplaceKitAdapter, FakePublisher

// src/domain/text/ : renderTemplate(template, vehicle, garage) → string ; checkRules(text, rules) → Violation[]
// src/domain/ai/   : classifyView(photo) ; draftFields(vehicle) ; readPaperSheet(photo) — interface + FakeAI
// src/domain/render/: renderBanner / renderStory / renderPoster(vehicle, garage) → Buffer
```

Règles Nad Autos encodées comme données :

```json
[
  { "kind": "FORBIDDEN_PHRASE", "config": { "patterns": ["\\breprises?\\b", "\\brepris\\b"], "normalize": "accents+case" } },
  { "kind": "SAME_TEXT_ALL_CHANNELS", "config": { "channels": ["INSTAGRAM_FEED", "FACEBOOK_FEED"] } },
  { "kind": "STRIKE_PRICE_FORMAT", "config": { "format": "💰 {prix} € au lieu de {prixBarre} €" } }
]
```

Le contrôle tourne **après chaque génération et chaque modification manuelle** ; une violation bloque la validation (message clair, mot surligné).

---

## 4. Écrans (mobile d'abord, français, gros boutons)

| # | Écran | Rôle |
|---|---|---|
| 1 | Connexion (e-mail / Google) | tous |
| 2 | Accueil = **liste du parc** (vignette, modèle, prix, statut, jours de parc) + gros bouton « ➕ Nouveau VO » + compteur quota « 7 / 20 ce mois » | tous |
| 3 | **Scan plaque** : viseur caméra, cadre plaque, champ manuel toujours visible | vendeur |
| 4 | **Fiche** : données SIV pré-remplies (modifiables), puis km, prix, prix barré, finition, options (cases + texte libre) | vendeur |
| 5 | **Prise de vue guidée** : 1 écran par vue (silhouette + nom + n°/10), « Prendre » / « Galerie » / « Passer » (9–10), récap en grille avec alertes IA (vue manquante, doublon, vue douteuse) | vendeur |
| 6 | **Génération** (progression simple : « Bannière ✓ Texte ✓ Story… ») | — |
| 7 | **Vérification** : prix + km en gros, carrousel (glisser pour réordonner), texte éditable avec règles, story, affichette ; bouton « Tout est bon ✓ » | vendeur |
| 8 | **Publier** : canaux (cases), « Maintenant » / date-heure, « Valider » ; puis statut avec lien vers le post | vendeur (Pro+) |
| 9 | **Kit Leboncoin** / **Kit Marketplace** : champs + bouton « Copier » chacun, « Télécharger les photos » (ZIP) / « Partager » (Web Share) | vendeur |
| 10 | **Téléchargements** : tous les supports (Découverte) | vendeur |
| 11 | Réglages garage : charte (logo, couleurs, adresse, Waze, horaires), gabarit de texte, règles, options (plaques masquées, détourage) | propriétaire |
| 12 | Canaux : connexion Meta (choix Page + compte IG) | propriétaire |
| 13 | Abonnement : formule, quota, portail Stripe | propriétaire |
| 14 | Équipe (Parc) : inviter des vendeurs | propriétaire |
| 15 | **Admin ParcSignal** (interne) : garages, coûts réels par garage et par mois, marge par VO, erreurs de publication | super-admin |

Accessibilité / soleil : contraste AAA sur les actions, cibles ≥ 56 px, police ≥ 18 px, thème clair par défaut, pas d'information portée par la couleur seule.

---

## 5. Publication Meta : ce qu'il faut savoir avant de coder

- **API** : Instagram Graph API (Content Publishing) pour carrousel (≤ 10 médias) et story (`media_type=STORIES`) ; Pages API pour la publication multi-photos (photos non publiées puis `/{page-id}/feed` avec `attached_media`) et `/{page-id}/photo_stories` pour la story Page.
- **Les médias doivent être en URL publique** : on servira des URL S3 pré-signées (durée ~1 h). Instagram exige du **JPEG** → les PNG de bannière seront convertis.
- ⚠️ **Format du carrousel Instagram** : toutes les images d'un carrousel sont recadrées au ratio de la **première**. Bannière 4:5 en tête → les photos (souvent 4:3 paysage) seront rognées en 4:5 si on ne fait rien. Proposition : générer pour chaque photo une **version 4:5 cadrée** (recadrage centré, ajustable sur l'écran de vérification) ou un fond flou. **→ Q8.**
- **Limite** de publications par compte IG sur 24 h (à vérifier, de l'ordre de 50) : largement suffisant.
- **Connexion** : Facebook Login for Business, jeton de Page longue durée, stocké chiffré.
- **Permissions à demander** (Phase 2) : `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `business_management` (si nécessaire pour lister les actifs du Business Manager). Phase 3 : `ads_management`, `ads_read`.
- **Revue d'app Meta** (document dédié `docs/meta-app-review.md` en PR 7) : vérification d'entreprise (Business Verification) de l'éditeur de ParcSignal, politique de confidentialité et CGU publiques, URL de suppression des données (callback), **une vidéo par permission** montrant le parcours, compte de test et instructions pour le relecteur. Délai réaliste : 1 à 4 semaines, refus fréquents au premier passage.
- **En attendant la revue**, l'app fonctionne en **mode développement** pour les comptes ajoutés comme testeurs : les deux garages pilotes peuvent publier en vrai **si leurs administrateurs sont ajoutés comme testeurs de l'app**. C'est le plan pour tenir la Phase 2 sans attendre Meta.
- **Critère < 2 min** : publication « maintenant » = job immédiat ; IG carrousel = création de N conteneurs en parallèle, attente du statut `FINISHED`, publication. Typiquement 20–60 s.

## 6. Leboncoin et Marketplace

Kits « prêt à copier » uniquement, aucune automatisation du site (CGU). Titre et texte reformatés (pas d'emojis dans le titre Leboncoin, longueur du titre à vérifier), un bouton « Copier » par champ, photos dans l'ordre en ZIP (généré côté navigateur) ou via `navigator.share({ files })` sur mobile. Le catalogue Automotive Inventory de Meta n'est **pas** mentionné. `ChannelAdapter` prévu pour une future passerelle Leboncoin partenaire.

## 7. Abonnements, TVA, quotas

- Stripe Billing : 3 prix mensuels, essai 14 jours **sans moyen de paiement** (`trial_settings.end_behavior.missing_payment_method = "pause"` ou `cancel`), portail client, factures.
- **TVA** : La Réunion est hors du territoire TVA de l'UE ; le taux est de 8,5 %. Stripe Tax ne traite pas forcément les DOM correctement → **taux de taxe manuels** (`TaxRate`) choisis selon l'adresse du garage (RE 8,5 %, métropole 20 %, etc.), table paramétrable. **→ Q9** (entité qui facture).
- Garde-fous : création de fiche refusée au-delà du quota (message + bouton « Changer de formule ») ; fonctionnalités Pro masquées en Découverte ; essai = Pro complet.
- Rôles : propriétaire (facturation, charte, canaux) / vendeur (fiches, photos, publication).

## 8. Mode démo hors-ligne

`DEMO_MODE=true` (automatique si une clé manque, avec bandeau « Démo ») :
- `FakePlateProvider` : quelques plaques fixtures (dont `GJ-320-WM` → Toyota Yaris) ; toute autre plaque → données plausibles déterministes ;
- `FakeAI` : classement des vues par slot déclaré, texte par gabarit seul ;
- `FakePublisher` : publication simulée (statut, faux permalien) ;
- stockage sur disque local (`./.data/storage`) si pas de S3 ; file en mémoire si pas de Redis ;
- Postgres requis (via `docker compose up`), base pré-remplie (`prisma db seed`) avec Nad Autos et Pop Car.

---

## 9. Phasage en PR

**Phase 1 — Studio**

| PR | Contenu | Tests |
|---|---|---|
| 1 | Squelette : Next.js + TS + Tailwind + PWA (manifest, icônes, service worker), Prisma + schéma, docker-compose (pg, redis, minio), Auth.js, README, `.env.example`, CI GitHub Actions | lint, typecheck, Vitest vide |
| 2 | Multi-garage, rôles, réglages garage (charte, adresse, horaires, Waze), gabarit de texte + règles (données), seed Nad Autos / Pop Car | règles (« reprise » sous toutes ses formes, accents, majuscules), rendu du gabarit, prix barré |
| 3 | Fiche VO : scan OCR (tesseract.js + regex SIV `AA-123-AA`), saisie manuelle, `PlateProvider` (2 fournisseurs + cache + Fake), champs complémentaires, quota | normalisation plaque, fallback, cache, quota |
| 4 | **Bannière** Nad Autos 4:5 et 1:1 (Playwright, worker) + gabarit générique | **comparaison d'images vs `/samples`** (seuil à définir), snapshot |
| 5 | Prise de vue guidée, import galerie (HEIC → JPEG), dHash doublons, classement IA des vues | dHash, détection vues manquantes |
| 6 | Texte (gabarit + LLM + règles), story, affichette PDF, carrousel, écran de vérification (réordonner, éditer), téléchargements, kits Leboncoin / Marketplace | parcours E2E mobile complet en mode démo |

**Phase 2 — Publication** : PR 7 connexion Meta + doc revue d'app ; PR 8 publication immédiate/programmée, statuts, relances ; PR 9 Stripe (abonnements, essai, quotas, TVA, portail) ; PR 10 tableau admin des coûts.

**Phase 3 — Croissance** : vidéo ffmpeg, pub Meta locale, comptes vendeurs + stock partagé, statuts VO + bannière « VENDU », relance des VO anciens, tableau de bord.

---

## 10. Risques

| Risque | Impact | Parade |
|---|---|---|
| **Plaques réunionnaises non couvertes** par les API SIV (aucun fournisseur ne mentionne les DOM) | Cœur du parcours | **Premier vrai appel dès qu'une clé est disponible** (GJ-320-WM, GK-040-FH) sur 2 fournisseurs ; saisie manuelle complète toujours possible ; lecture de la carte grise par IA en secours |
| Champs absents (finition, nombre de rapports) | Texte incomplet | Champs éditables, lecture de la fiche papier par IA (option) |
| Bannière « approchante » refusée | Adoption | Comparaison d'images automatisée ; **besoin des polices et du logo d'origine** |
| Revue d'app Meta longue ou refusée | Phase 2 | Mode développement + testeurs pour les pilotes ; dossier de revue préparé dès la PR 7 |
| Carrousel IG recadré au ratio de la 1re image | Photos rognées | Versions 4:5 cadrées (Q8) |
| OCR navigateur peu fiable au soleil / plaques sales | Friction | Cadre de visée, regex SIV, champ manuel toujours visible, correction en 1 tap |
| Caméra PWA iOS limitée | Qualité photo | Appareil photo natif via `<input capture>` |
| TVA DOM mal gérée par Stripe Tax | Factures fausses | Taux manuels par région |
| Photos et VIN envoyés à un LLM hors UE | RGPD | Envoyer des images réduites, jamais le VIN au LLM sauf besoin ; DPA Anthropic ; mention dans la politique de confidentialité ; registre des traitements |
| Coût API plaque si volume faible (forfaits mensuels) | Marge des premiers mois | Cache des plaques, pack d'entrée à 59 €/mois, suivi dans le tableau des coûts |

---

## 11. Questions ouvertes

1. **Fichiers manquants** (§ 0) : peux-tu ajouter `/landing` et `/samples` (bannière d'origine, polices, logo SVG, photos d'exemple, `story-spec.md`) ?
2. **Fournisseur de plaque** : lequel prends-tu en principal pour le premier test (RapidAPI gratuit 10 req/mois suffit pour vérifier GJ-320-WM) ? Peux-tu fournir une clé ?
3. **Quota** : une fiche créée puis supprimée le même mois compte-t-elle ? (Proposition : oui, sauf suppression dans les 10 minutes, pour les erreurs de saisie.)
4. **Prix barré** : sur la bannière aussi, ou seulement dans le texte ?
5. **Options** : le gabarit Nad Autos n'a pas de ligne « options ». Où les afficher (texte ? Leboncoin seulement ?)
6. **Texte** : OK pour l'approche hybride (gabarit déterministe, LLM limité aux champs rédactionnels) ?
7. **Pop Car** : avons-nous sa charte, sa bannière et son gabarit de texte ? Même niveau d'exigence « à l'identique » ?
8. **Carrousel 4:5** : recadrer les photos en 4:5 (ajustable) ou fond flou autour de la photo entière ?
9. **Facturation** : quelle entité facture (siège à La Réunion ? en métropole ?), pour le taux de TVA et les mentions légales ?
10. **Hébergement** : OK pour Scaleway (Paris) ? Un nom de domaine est-il prévu (nécessaire pour les e-mails, la revue Meta et les URL publiques de médias) ?
11. **Story Facebook** : à publier aussi sur la Page, ou Instagram seulement ?
12. **Horaires / Waze / adresse d'accès** de Nad Autos : à me fournir pour le seed (ou je mets des valeurs factices).
13. **Compte Meta** : qui crée l'app Meta et porte la vérification d'entreprise (Taochy ? une société ParcSignal ?) ?
