# ParcSignal — PLAN

> Statut : **validé avec ajustements** (voir § 0). Phase 1 prête à démarrer.
> Date : 7 décembre 2026.

## 0. Décisions validées (7 décembre 2026)

| Sujet | Décision |
|---|---|
| 4 écarts au brief (Playwright seul, texte hybride, doublons par empreinte, appareil photo natif) | **Validés** |
| Fournisseur de plaque | Test gratuit des plaques réunionnaises d'abord (GJ-320-WM, GJ-924-TJ), puis apiplaqueimmatriculation.com, pack 59 € HT/mois pour 800 requêtes. Clé : **à fournir** |
| Quota | Une fiche compte **dès que ses supports sont générés** (pas à la création). Une fiche abandonnée avant génération ne compte pas |
| Carrousel 4:5 | **Fond flou** par défaut (photo entière, jamais de voiture coupée) ; recadrage possible à la vérification |
| Meta | App créée au nom de **Taochy** ; garages pilotes déclarés **testeurs** en attendant la revue |
| Hébergement | **Scaleway Paris** |
| Société qui facture (raison sociale, SIRET, régime TVA) | **à fournir** — ne bloque pas la Phase 1 |
| Nom de domaine | **à fournir** — nécessaire avant la Phase 2 (e-mails, revue Meta, URL publiques des médias) |

## 0 bis. Ce que révèlent `/landing` et `/samples`

### Bannière Nad Autos
- La bannière **n'est pas un montage sur la photo 3/4 avant gauche** : c'est une **photo dédiée, prise devant l'enseigne NAD AUTOS** (pour la Clio, c'est `02-avant-droit.jpg`, recadrée et rehaussée). Le fond (enseigne, palmiers, Audi garée) est le même sur les trois bannières : le garage a un **emplacement photo** devant l'enseigne.
  → Chaque garage aura une **« vue bannière »** paramétrable (Nad Autos : vue 2, avant droit devant l'enseigne). L'écran de prise de vue le dira : « Avant droit — garez la voiture devant l'enseigne ».
  → Pour l'i10 et le T-Roc, cette photo n'est pas dans les échantillons : **seule la bannière Clio peut servir de test de comparaison**. Si possible, fournir la photo « devant l'enseigne » de l'i10 et du T-Roc.
- La photo est **rehaussée** (contraste, saturation, netteté : rendu « ChatGPT »). On reproduit ce rendu par un préréglage sharp fixe par garage, sans IA générative (une IA qui redessine la voiture modifierait le produit vendu).
- Mise en page relevée : cadre rouge `#E8101A`, bandeau noir avec **marque + modèle** (italique grasse condensée), **motorisation** dessous, **finition dans une pastille rouge** (absente si pas de finition, cas T-Roc), rond logo au centre, bandeau « TARIF : 10 900 € » en biais, 6 pictos, pied « VÉHICULE RÉVISÉ / CT / FINANCEMENT POSSIBLE ».
  → La version doit être découpée en **motorisation** (`TCe 90`, `1.0 67 ch`) + **finition** (`Équilibre`, `Eco Initia`). Champs séparés dans la fiche, pré-découpés par l'IA, modifiables.
- Formats d'origine : Clio **carré** (1254²), i10 et T-Roc **4:5** (1122×1402). On produit 1080×1080 et 1080×1350 ; le 4:5 est utilisé dans le carrousel.
- Les bannières d'origine varient entre elles (« MANUELLE / BOÎTE » vs « BOÎTE MANUELLE ») : on fige **une** version, à faire valider par le garage.
- Pas de police ni de logo source : polices Google Fonts OFL les plus proches (Barlow Condensed ExtraBold Italic, Montserrat Bold), logo recadré de la bannière en attendant une photo nette de l'enseigne. Critère retenu : **« le garage ne voit pas la différence sur son téléphone »**, mesuré par une comparaison d'images avec seuil + validation visuelle du garage.

### Story Nad Autos
Spécification Canva complète (positions au pixel) : gabarit direct, comparé aux 3 aperçus de référence. Règles de repli des vues manquantes et de réduction du titre encodées. Publiée ~3 min après le carrousel, sur Instagram **et** Facebook (répond à la question 11).

### Texte
Les trois `post-publie.txt` sont reproduits exactement par le gabarit de `garage.json` : ce sont les **tests de non-régression** du moteur de texte. Nouvelle règle à encoder : **ne jamais mentionner la garantie**, même si elle figure sur la fiche. Le nombre de rapports n'est pas sur la fiche papier : il vient de l'API SIV ou de la saisie.

### Doublon
`clio/doublon-de-03.jpg` = `03-arriere-gauche.jpg` ré-encodé : test direct du dHash. Pour le classement des vues, les tests utiliseront des copies aux noms aléatoires.

### Pop Car
- Charte **très différente** : format **paysage 3:2** (1200×801), photo fondue vers le blanc, éclat « POP Car », pictos en pilules, prix en biais, pied de page bleu avec téléphone, adresse, horaires.
  → Les formats de bannière sont **définis par gabarit**, pas fixés à 4:5 et 1:1. Instagram accepte le 3:2 (ratio max 1,91:1), mais tout le carrousel prendra ce ratio.
- La bannière affiche **« Reprise possible »** : la règle anti-reprise est bien **propre à Nad Autos**.
- **Accord écrit de Pop Car** requis avant tout usage public (la landing l'utilise déjà comme exemple : à vérifier).

### Landing : écarts avec le brief
| La landing promet | Le brief prévoit | Proposition |
|---|---|---|
| Découverte : « **Photos studio et plaques masquées** » | options désactivées par défaut, hors Phase 1 | Livrer les deux options en **Phase 1** (Photoroom pour le détourage, masquage de plaque par détection + flou) **ou** retirer la ligne de la landing |
| « **Vidéo IA** », Reel « avec musique et options » (Pro) | diaporama ffmpeg, **Phase 3** | Écrire « Vidéo verticale » sans « IA » ; ne pas vendre Pro comme complet avant la Phase 3 (ou afficher « bientôt ») |
| Pro : « relancer les VO qui restent sur le parc », « publicités Meta locales » | **Phase 3** | Même remarque |
| « Votre annonce prête en **30 secondes** » | — | Objectif mesuré : supports générés en ≤ 30 s après la dernière photo (test de performance) |
| « Voir une démo de 60 sec » | — | Le mode démo hors-ligne sert aussi de support à cette vidéo |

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
| Texte d'annonce | **Hybride** : gabarit rempli de façon déterministe ; le LLM ne produit que les champs « rédactionnels » (version nettoyée, ligne d'options, lecture de la fiche papier en option) ; puis contrôle des règles | Un gabarit verrouillé rempli par du code ne peut pas dériver. Le LLM seul risquerait d'ajouter « reprise possible ». Les règles sont vérifiées après coup dans tous les cas. **→ Validé.** |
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
  plate, vin?, make, model, version?, engine? /* « TCe 90 » */, trim? /* « Équilibre » */, year, firstRegistration?, energy,
  fiscalPower?, gearbox /* MANUAL | AUTO */, gears?, seats?, color?,
  mileage?, price?, strikePrice?, options String[], optionsFreeText?,
  generatedAt?, status /* DRAFT | READY | PUBLISHED | RESERVED | SOLD | ARCHIVED */,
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

**Quota** : `count(Vehicle where garageId and generatedAt in [début du mois, fin du mois[ )`, mois calendaire au fuseau du garage (`generatedAt` = première génération des supports). Pas de compteur séparé à désynchroniser.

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
  { "kind": "STRIKE_PRICE_FORMAT", "config": { "format": "💰 {prix} € au lieu de {prixBarre} €" } },
  { "kind": "FORBIDDEN_PHRASE", "config": { "patterns": ["\\bgaranti(e|es)?\\b"], "except": ["Kilométrage garanti"], "label": "Ne pas mentionner la garantie" } }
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
- ⚠️ **Format du carrousel Instagram** : toutes les images d'un carrousel sont recadrées au ratio de la **première**. Bannière 4:5 en tête → les photos (souvent 4:3 paysage) seront rognées en 4:5 si on ne fait rien. Proposition : générer pour chaque photo une **version 4:5 cadrée** (recadrage centré, ajustable sur l'écran de vérification) ou un fond flou. **→ Décidé : fond flou.**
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
- **TVA** : La Réunion est hors du territoire TVA de l'UE ; le taux est de 8,5 %. Stripe Tax ne traite pas forcément les DOM correctement → **taux de taxe manuels** (`TaxRate`) choisis selon l'adresse du garage (RE 8,5 %, métropole 20 %, etc.), table paramétrable. 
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
| 2 | Multi-garage, rôles, réglages garage (charte, adresse, horaires, Waze, vue bannière), gabarit de texte + règles (données), seed depuis `samples/nadautos/garage.json` | les 3 `post-publie.txt` reproduits **à l'identique** ; « reprise » et « garantie » sous toutes leurs formes ; prix barré |
| 3 | Fiche VO (version découpée en motorisation + finition) : scan OCR (tesseract.js + regex SIV `AA-123-AA`), saisie manuelle, `PlateProvider` (2 fournisseurs + cache + Fake), champs complémentaires, quota | normalisation plaque, fallback, cache, quota |
| 4 | **Bannière** Nad Autos 4:5 et 1:1 (Playwright, worker, préréglage photo sharp) + gabarit Pop Car 3:2 + gabarit générique | **comparaison d'images vs `samples/nadautos/clio/00-banniere.png`** (seuil) + planche avant/après pour validation du garage |
| 5 | Prise de vue guidée, import galerie (HEIC → JPEG), dHash doublons, classement IA des vues | `doublon-de-03.jpg` détecté ; vues manquantes (T-Roc, i10 : pas d'avant droit) ; classement sur noms aléatoires |
| 6 | Texte (gabarit + LLM + règles), story (spec Canva, comparée aux 3 aperçus), affichette PDF, carrousel, écran de vérification (réordonner, éditer), téléchargements, kits Leboncoin / Marketplace | parcours E2E mobile complet en mode démo |

**Phase 2 — Publication** : PR 7 connexion Meta + doc revue d'app ; PR 8 publication immédiate/programmée, statuts, relances ; PR 9 Stripe (abonnements, essai, quotas, TVA, portail) ; PR 10 tableau admin des coûts.

**Phase 3 — Croissance** : vidéo ffmpeg, pub Meta locale, comptes vendeurs + stock partagé, statuts VO + bannière « VENDU », relance des VO anciens, tableau de bord.

---

## 10. Risques

| Risque | Impact | Parade |
|---|---|---|
| **Plaques réunionnaises non couvertes** par les API SIV (aucun fournisseur ne mentionne les DOM) | Cœur du parcours | **Premier vrai appel dès qu'une clé est disponible** (GJ-320-WM, GK-040-FH) sur 2 fournisseurs ; saisie manuelle complète toujours possible ; lecture de la carte grise par IA en secours |
| Champs absents (finition, nombre de rapports) | Texte incomplet | Champs éditables, lecture de la fiche papier par IA (option) |
| Bannière « approchante » refusée | Adoption | Photo dédiée devant l’enseigne + préréglage photo fixe ; polices OFL proches ; comparaison d’images + validation du garage sur téléphone |
| Revue d'app Meta longue ou refusée | Phase 2 | Mode développement + testeurs pour les pilotes ; dossier de revue préparé dès la PR 7 |
| Carrousel IG recadré au ratio de la 1re image | Photos rognées | Fond flou 4:5 (décidé) |
| OCR navigateur peu fiable au soleil / plaques sales | Friction | Cadre de visée, regex SIV, champ manuel toujours visible, correction en 1 tap |
| Caméra PWA iOS limitée | Qualité photo | Appareil photo natif via `<input capture>` |
| TVA DOM mal gérée par Stripe Tax | Factures fausses | Taux manuels par région |
| Photos et VIN envoyés à un LLM hors UE | RGPD | Envoyer des images réduites, jamais le VIN au LLM sauf besoin ; DPA Anthropic ; mention dans la politique de confidentialité ; registre des traitements |
| Coût API plaque si volume faible (forfaits mensuels) | Marge des premiers mois | Cache des plaques, pack d'entrée à 59 €/mois, suivi dans le tableau des coûts |

---

## 11. Questions ouvertes

1. **Photo « devant l'enseigne »** de l'i10 et du T-Roc, pour tester trois bannières au lieu d'une.
2. **Landing vs Phase 1** : livrer détourage + plaques masquées dès la Phase 1, ou retirer « Photos studio et plaques masquées » de Découverte ? Et retirer « IA » de « vidéo IA » ?
3. **Ordre des vues** : la vue 2 (avant droit) devient la photo de bannière devant l'enseigne chez Nad Autos. OK ?
4. **Libellé boîte** sur la bannière : « MANUELLE / BOÎTE (6 RAPPORTS) » (Clio) ou « BOÎTE MANUELLE (6 RAPPORTS) » (T-Roc) ?
5. **Pop Car** : gabarit de texte, règles, horaires, et accord écrit pour l'usage public de sa bannière.
6. Société qui facture, nom de domaine, clé API plaque (cf. § 0).
