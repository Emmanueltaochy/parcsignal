# ParcSignal

Le studio des marchands VO : scan de plaque, photos guidées, bannière, story, texte d'annonce, publication Facebook et Instagram.
Le plan, les choix techniques et le phasage sont dans [`PLAN.md`](PLAN.md).

## Mise en route (mode démo, sans aucune clé)

Prérequis : Node.js 22 et Docker (ou un PostgreSQL 16 local).

```bash
cp .env.example .env
```

```bash
docker compose up -d postgres
```

```bash
npm install
```

```bash
npx prisma migrate dev
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Ouvrez http://localhost:3000, saisissez `demo@parcsignal.test` : en démo, le lien de connexion s'affiche dans le terminal de `npm run dev`. Touchez-le, vous arrivez sur le parc de Nad Autos.

Le bandeau vert en haut liste les services simulés. Chaque service passe en réel dès que sa clé est renseignée dans `.env` (voir [`.env.example`](.env.example)) ; `DEMO_MODE=true` force la simulation partout.

| Service | Sans clé (démo) | Avec clé |
|---|---|---|
| Plaque | données factices | API plaque (principale + secours, avec cache) |
| Détourage | détourage simulé | Photoroom |
| IA | gabarit seul ; la vue choisie par le vendeur est reprise telle quelle | API Claude (texte, contrôle des vues photo) |
| Stockage | disque local `./.data/storage`, servi par des liens signés | S3 (Scaleway Paris), liens pré-signés |
| File de tâches | en mémoire, dans l'application | Redis + `npm run worker` |
| E-mail | lien écrit dans la console | SMTP (Brevo) |
| Meta | publication simulée (connexion factice) | Graph API Instagram + Facebook, voir [`docs/meta-app-review.md`](docs/meta-app-review.md) |
| Stripe | paiement simulé (la formule choisie s'active tout de suite) | Checkout, portail client, webhook `/api/stripe/webhook`, TVA par territoire |

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | application en développement |
| `npm run worker` | worker des tâches de fond (seulement avec `REDIS_URL`) |
| `npm test` | tests unitaires (Vitest) |
| `npm run test:e2e` | parcours mobile iPhone et Android (Playwright) sur une application démarrée ; variables `E2E_BASE_URL` et `SERVER_LOG` (journal du serveur, pour lire le lien de connexion) |
| `npm run lint` / `npm run typecheck` | contrôles statiques |
| `npm run db:migrate` / `npm run db:seed` | migrations / données des garages pilotes |
| `npm run icons` | régénère les icônes de la PWA |

## Production

`AUTH_SECRET` est obligatoire hors développement (`openssl rand -base64 32`), ainsi que `APP_ENCRYPTION_KEY` dès que Meta est configuré.
Chromium (rendus) et ffmpeg (vidéo) doivent être présents sur la machine du worker. Le tableau des coûts `/admin` est réservé aux e-mails de `SUPERADMIN_EMAILS`. Les données (base, photos, rendus) restent dans l'UE : Scaleway, région Paris.

## Arborescence

```
prisma/            schéma, migrations, seed
src/app/           écrans (Next.js App Router)
src/domain/        logique métier testée (formules et quotas, réglages garage, texte d’annonce et règles…)
src/lib/           configuration, base, file de tâches
src/worker/        tâches de fond (rendus, vidéo, publications)
tests/e2e/         parcours mobiles Playwright
landing/           landing marketing (référence de ce que le produit promet)
samples/           données réelles des garages pilotes (bannières, photos, textes publiés)
```
