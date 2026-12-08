# ParcSignal — PLAN

> Statut : **validé avec ajustements** (voir § 0). Phase 1 prête à démarrer.
> Date : 7 décembre 2026.

## 0. Décisions validées (7 décembre 2026)

| Sujet | Décision |
|---|---|
| 4 écarts au brief (Playwright seul, texte hybride, doublons par empreinte, appareil photo natif) | **Validés** |
| Fournisseur de plaque | **ImmatriculationAPI (regcheck.org.uk), à l'usage : 0,20 € la consultation**, crédits par blocs de 100. Testé le 8 décembre 2026 sur GJ-924-TJ, GJ-320-WM, GJ-614-WM : les trois reconnues. apiplaqueimmatriculation.com (59 € HT/800) reste en secours facultatif. Rentable au-delà de ~295 consultations par mois seulement. Username du compte dans `IMMATAPI_USERNAME` (serveur) |
| Quota | Une fiche compte **dès que ses supports sont générés** (pas à la création). Une fiche abandonnée avant génération ne compte pas |
| Carrousel 4:5 | **Fond flou** par défaut (photo entière, jamais de voiture coupée) ; recadrage possible à la vérification |
| Meta | App créée au nom de **Taochy** ; garages pilotes déclarés **testeurs** en attendant la revue |
| Hébergement | **Scaleway Paris** |
| Société qui facture (raison sociale, SIRET, régime TVA) | **à fournir** — ne bloque pas la Phase 1 |
| Nom de domaine | **à fournir** — nécessaire avant la Phase 2 (e-mails, revue Meta, URL publiques des médias) |

## 0 ter. Plaques réunionnaises : vérifié le 7 décembre 2026

Appel réel à apiplaqueimmatriculation.com (jeton de démonstration) sur les trois plaques des échantillons :

| Plaque | Résultat | Écart avec l'annonce publiée |
|---|---|---|
| GJ-924-TJ | RENAULT CLIO 5, « 1.0 TCE 90 EQUILIBRE », 30/09/2022, essence, 5 CV, 91 ch, manuelle | modèle avec génération (« CLIO 5 ») |
| GJ-320-WM | HYUNDAI I10 III, « 1.0 MPi », 05/10/2022, essence, 4 CV, 67 ch, manuelle | **pas de finition** (« Eco Initia » à saisir) |
| GJ-614-WM | HYUNDAI I10 III, « 1.0 67 EDITION 1 », 05/10/2022, essence, 4 CV, 67 ch, manuelle | **finition fausse** (la fiche papier dit « ECO Initia ») |

- Les plaques DOM fonctionnent.
- Jamais renvoyés : **places, couleur, nombre de rapports** → champs « à compléter ».
- La finition est absente ou fausse dans 2 cas sur 3 → toujours modifiable, avec un message « vérifiez la finition ».
- Le modèle est nettoyé (génération retirée, casse : « i10 ») et le libellé commercial découpé en motorisation + finition.
- Les réponses (VIN masqué) servent de jeux de test et de données au mode démo.
- Fournisseur de secours : l'interface est prête, mais aucun second fournisseur n'est branché tant que son format de réponse n'est pas vérifié avec une vraie clé.

## 0 bis. Ce que révèlent `/landing` et `/samples`

### Principe commun des bannières : détourage + décor fixe
Les bannières des deux garages sont un **montage** : la voiture est **détourée** puis posée sur un **décor fixe propre au garage**. Le détourage est donc **obligatoire en Phase 1** (et non une option).

Chaîne de rendu (worker) :
1. photo source = « vue bannière » du garage (avant droit ; repli : avant gauche) ;
2. détourage via `BackgroundRemover` (Photoroom en production, coût ~0,02 $/image ; implémentation locale ou factice en démo) ;
3. retouche fixe de la voiture détourée (contraste, saturation, netteté : préréglage sharp par garage) + ombre portée au sol ;
4. composition Playwright : décor → voiture → bandeaux, logo, textes → export.

Pas d'IA générative sur la voiture : elle redessinerait le produit vendu.

### Bannière Nad Autos
- **Décor à reconstruire une fois** (enseigne NAD AUTOS, palmiers, parc, Audi garée), sans voiture au premier plan. `clio/02-avant-droit.jpg` est en fait déjà une sortie ChatGPT (voiture posée sur ce décor), pas une photo brute.
  → Méthode : demander au garage une photo de l'emplacement vide ; à défaut, reconstruire le décor une fois par retouche à partir des trois bannières. Le décor est un **fichier de charte** (téléversé dans les réglages), pas du code.
- Les trois bannières (Clio 1:1, i10 et T-Roc 4:5) servent de **références de comparaison**.
- Mise en page : cadre rouge `#E8101A`, bandeau noir avec **marque + modèle** (italique grasse condensée), **motorisation** dessous, **finition dans une pastille rouge** (absente si pas de finition, cas T-Roc), rond logo au centre, « TARIF : 10 900 € » en biais, 6 pictos, pied « VÉHICULE RÉVISÉ / CT · FINANCEMENT POSSIBLE ».
- Picto boîte : **« MANUELLE »** en valeur, **« BOÎTE »** dessous ; si le nombre de rapports est connu : **« BOÎTE (6 RAPPORTS) »**.
- La version est découpée en **motorisation** (`TCe 90`, `1.0 67 ch`) + **finition** (`Équilibre`, `Eco Initia`), champs séparés pré-remplis par l'IA, modifiables.
- Polices OFL proches (Barlow Condensed ExtraBold Italic, Montserrat Bold), logo recadré en attendant mieux. Critère : **« le garage ne voit pas la différence sur son téléphone »** (comparaison d'images avec seuil + validation visuelle).

### Bannière Pop Car
- Paysage **1586×992**, exportée en **3840 px de large**, JPG qualité 100. Police **Poppins** (800 italique marque/modèle/prix, 700 italique pastilles).
- Calques : photo avant droit dans la fenêtre transparente du décor (`fond-banniere.png`, zone transparente 0,150 → 976,772) → décor → logo HD (avec **aplats blancs sous les lettres transparentes**) → **voiture détourée, grande** (bord gauche à x=0, jusqu'aux pastilles x≈990, roues au-dessus du bandeau y≤765) → textes.
- Pastilles : puissance (ch), énergie, année + 1re mise en circulation, km « Kilométrage garanti », CV fiscaux ; prix « 7 900 € TTC » incliné ~3°.
- `banniere-originale-v1-…png` contient « Reprise possible » : **référence de mise en page uniquement, jamais reproduite**.

### Stories
- Nad Autos : spécification Canva au pixel (`story-spec.md`), 1080×1920, 3 aperçus de référence. Publiée ~3 min après le carrousel, Instagram **et** Facebook.
- Pop Car : même structure, bandeaux bleu marine, logo en haut à droite, **jamais « Waze »** → « 📍 POP CAR — Sainte-Clotilde » + adresse ; **2160×3840**.
  → Un seul gabarit de story paramétré (couleurs, logo, pied de page, dimensions), pas deux copies.

### Texte
- Les `post-publie.txt` (3 Nad Autos + 1 Pop Car) sont les **tests de non-régression** du moteur de texte : reproduits caractère pour caractère.
- Nad Autos : aucun champ rédigé par l'IA. Pop Car : **une seule ligne IA**, l'accroche `✨`, soumise au même contrôle de règles.
- Règles par garage, avec un piège testé : Pop Car interdit « garantie » mais impose « kilométrage garanti ». Les expressions interdites sont des **mots entiers** (« garantie » ne doit pas attraper « garanti »).
- Pop Car : ne **jamais** reprendre la couleur de la fiche papier (souvent fausse).
- Nouveaux champs : puissance réelle en ch (Pop Car), date de 1re mise en circulation.

### Différences produit apportées par Pop Car
| Sujet | Nad Autos | Pop Car | Conséquence |
|---|---|---|---|
| Canaux auto | Instagram + Facebook | **Facebook seulement** | Canaux activés par garage ; la connexion Meta n'exige pas de compte Instagram |
| Vues | 8 (+2 libres) | **5** (pas de sièges) | Liste de vues **par garage** |
| Carrousel | ≤ 10 | **≤ 9** | Maximum par garage |
| Résolution | 1080 | **4K**, photos d'origine, JPG q100 | Taille d'export par gabarit. ⚠️ Facebook limite la taille des photos envoyées par l'API (de l'ordre de 4 Mo, à vérifier) : on réduit la qualité JPEG au minimum nécessaire si besoin |

### Doublon
`clio/doublon-de-03.jpg` = `03-arriere-gauche.jpg` ré-encodé : test direct du dHash. Classement des vues testé sur des copies aux noms aléatoires.

### Landing : alignement décidé
| Promesse de la landing | Décision |
|---|---|
| Découverte : « Photos studio » | **Détourage livré en Phase 1** (obligatoire pour la bannière) |
| Découverte : « plaques masquées » | **Option livrée en Phase 1, désactivée par défaut** |
| « Vidéo IA » | Landing corrigée : « vidéo verticale », sans « IA » |
| Pro : vidéo, relances, pub Meta locale | Phase 3 : afficher « bientôt » d'ici là |
| « Annonce prête en 30 secondes » | Objectif mesuré : supports générés ≤ 30 s après la dernière photo |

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
  settings     Json  // canaux actifs, liste des vues, vue bannière, carrousel max, tailles d'export, maskPlates=false…
  memberships, vehicles, channelConnections, subscription, costEvents
}

model Brand { garageId, logoKey, logoSvgKey?, bannerBackdropKey /* décor fixe */, primary, secondary, accent, textColor,
              fontFamily, templateSlug /* "nad-autos" | "generic" */, mentions (Json) }

model TextTemplate { garageId, body /* syntaxe {{marque}} … */, version, updatedAt }

model GarageRule { garageId, kind /* FORBIDDEN_PHRASE | SAME_TEXT_ALL_CHANNELS | STRIKE_PRICE_FORMAT */,
                   config (Json), enabled }

model User { id, email, name?, image? }
model Membership { userId, garageId, role /* OWNER | SELLER */ }

model Vehicle {           // fiche VO
  id, garageId, createdById, createdAt,
  plate, vin?, make, model, version?, engine? /* « TCe 90 » */, trim? /* « Équilibre » */, year, firstRegistration?, energy,
  fiscalPower?, powerHp? /* ch */, gearbox /* MANUAL | AUTO */, gears?, seats?, color?,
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

Avancement : **Phases 1, 2 et 3 livrées** (PR 1 à 10 + Phase 3), toutes testées en mode démo (unitaires + parcours mobiles iPhone/Android).
Reste à faire avec de vraies clés : plaque, Photoroom, IA, S3 Scaleway, Meta (garages testeurs), Stripe (prix et taux de TVA). Boost local : parcours simulé seulement, la version réelle attend le compte publicitaire de chaque garage et l'autorisation `ads_management`. Décor Nad Autos à fournir.

PR 5, ce qui est vérifié et ce qui ne l'est pas :
- vérifié : `doublon-de-03.jpg` signalé dès l'envoi et dans le récapitulatif (distance 0 ; paire non doublon la plus proche des photos pilotes : 23 ; seuil 12) ; vues manquantes ; vue facultative passée ; fichier illisible refusé avec un message ;
- HEIC : converti en JPEG dans le téléphone (le serveur ne le décode pas) ;
- **pas encore vérifié** : le classement des vues par Claude (`src/server/vision.ts`, modèle `claude-opus-5-5`, miniature 480 px, effort bas, repli automatique en cas de refus). Il faut une clé `ANTHROPIC_API_KEY` ; sans clé, la démo reprend la vue choisie par le vendeur. Test prévu sur les photos pilotes renommées au hasard dès que la clé est là.

**Phase 1 — Studio**

| PR | Contenu | Tests |
|---|---|---|
| 1 | Squelette : Next.js + TS + Tailwind + PWA (manifest, icônes, service worker), Prisma + schéma, docker-compose (pg, redis, minio), Auth.js, README, `.env.example`, CI GitHub Actions | lint, typecheck, Vitest vide |
| 2 | Multi-garage, rôles, réglages garage (charte, adresse, horaires, Waze, vue bannière), gabarit de texte + règles (données), seed depuis `samples/nadautos/garage.json` | les 3 `post-publie.txt` reproduits **à l'identique** ; « reprise » et « garantie » sous toutes leurs formes ; prix barré |
| 3 | Fiche VO (version découpée en motorisation + finition) : scan OCR (tesseract.js + regex SIV `AA-123-AA`), saisie manuelle, `PlateProvider` (2 fournisseurs + cache + Fake), champs complémentaires, quota | normalisation plaque, fallback, cache, quota |
| 4 | **Détourage** (`BackgroundRemover` : Photoroom + local/factice) + **bannières** Nad Autos 4:5 et 1:1, Pop Car 1586×992 @3840 (Playwright, worker) + option plaques masquées | **comparaison d'images** vs les 3 bannières Nad Autos et l'aperçu Pop Car (seuil) + planche avant/après pour validation du garage |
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
| Coût API plaque si volume faible | Marge des premiers mois | Paiement à l'usage (0,20 €), cache 180 jours, suivi dans le tableau des coûts |

---

## 11. Questions ouvertes

1. **Décor Nad Autos** : le garage peut-il prendre une photo de l'emplacement vide devant l'enseigne (même cadrage) ? Sinon je reconstruis le décor par retouche.
2. **Vue bannière Nad Autos** quand l'avant droit manque (i10, T-Roc) : on prend l'avant gauche tel quel (voiture tournée dans l'autre sens) ? Inverser l'image en miroir retournerait aussi la plaque et les logos.
3. Société qui facture, nom de domaine, clé API plaque et clé Photoroom : plus tard.
