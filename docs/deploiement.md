# Déploiement sur un VPS (Docker + nginx)

Pilote : VPS Hostinger KVM 2, Paris, partagé avec d'autres applications.
L'image `ghcr.io/emmanueltaochy/parcsignal` est construite par le workflow « Image Docker ».
Elle contient aussi `deploy/` (compose, nginx, init-env.sh).

## Installation

```bash
mkdir -p /opt/parcsignal && cd /opt/parcsignal
docker pull ghcr.io/emmanueltaochy/parcsignal:latest
docker run --rm --entrypoint tar ghcr.io/emmanueltaochy/parcsignal:latest -C /app/deploy -c . | tar -x
sh init-env.sh https://parcsignal.taochyconsulting.fr
nano .env            # SEED_DEMO_EMAIL, SUPERADMIN_EMAILS, IMMATAPI_USERNAME…
docker compose up -d
docker compose run --rm app npm run db:seed
```

nginx :

```bash
cp nginx-parcsignal.conf /etc/nginx/sites-available/parcsignal
ln -s /etc/nginx/sites-available/parcsignal /etc/nginx/sites-enabled/parcsignal
nginx -t && systemctl reload nginx
certbot --nginx -d parcsignal.taochyconsulting.fr
```

Sans `EMAIL_SERVER`, le lien de connexion s'affiche dans les journaux :
`docker compose logs app | grep -A1 "Lien de connexion"`.

## Mise à jour

```bash
cd /opt/parcsignal && sh update.sh
```

Le script tire la nouvelle image, met à jour la landing (`/opt/parcsignal/landing`, servie par nginx)
et redémarre. Si `nginx-parcsignal.conf` a changé, le recopier dans `/etc/nginx/sites-available/parcsignal`
(sans écraser les lignes ajoutées par certbot) puis `nginx -t && systemctl reload nginx`.

## Domaines (parcsignal.com)

| Adresse | Rôle |
|---|---|
| `parcsignal.com` | landing + sites des garages (`/site/<garage>`) |
| `www.parcsignal.com` | redirige vers `parcsignal.com` |
| `app.parcsignal.com` | application |
| `parcsignal.taochyconsulting.fr` | ancienne adresse, redirige vers l'application |

`.env` : `APP_URL=https://app.parcsignal.com`, `AUTH_URL=https://app.parcsignal.com`,
`PUBLIC_SITE_URL=https://parcsignal.com`.

## Changer de domaine

1. DNS du nouveau domaine vers le VPS ; `server_name` dans la conf nginx ; `certbot --nginx -d <domaine>`.
2. `APP_URL` et `AUTH_URL` dans `.env`, puis `docker compose up -d`.
3. Meta : URI de redirection `https://<domaine>/api/meta/retour`. Stripe : URL du webhook.
4. Ancien domaine : `return 301 https://<domaine>$request_uri;`.

## Sauvegardes

Le service `sauvegarde` écrit chaque jour `sauvegardes/parcsignal-AAAA-MM-JJ.sql.gz` (14 jours gardés).
Restauration : `gunzip -c sauvegardes/<fichier> | docker compose exec -T db psql -U parcsignal parcsignal`.
Les photos sont dans le volume Docker `parcsignal_fichiers`.

## Stripe : abonnements et parrainage

1. **Webhook** (Stripe → Développeurs → Webhooks) : URL `https://app.parcsignal.com/api/stripe/webhook`,
   événements `checkout.session.completed`, `customer.subscription.*` et **`invoice.paid`** (commissions de parrainage).
   Copier la clé de signature dans `STRIPE_WEBHOOK_SECRET`.
2. **Stripe Connect** (Stripe → Connect → Commencer) : activer Connect en mode « plateforme », comptes **Express**,
   pays France. C'est ce qui permet de virer les commissions sur le compte bancaire des garages parrains.
3. **Coupon filleul** : rien à faire, ParcSignal crée le coupon `parrainage-10` (−10 % pendant 12 mois) au premier filleul.
   Pour utiliser un coupon existant, renseigner `STRIPE_REFERRAL_COUPON`.
4. **Relevés de commissions** (autofacturation) : renseigner `PLATFORM_LEGAL_NAME`, `PLATFORM_ADDRESS` et `PLATFORM_SIRET`
   (la société qui édite ParcSignal). Faire valider le modèle de relevé et la TVA par le comptable.

Règles du parrainage (dans `src/domain/referral/referral.ts`) : le filleul paie −10 % pendant 12 mois ; le parrain touche
20 % du montant HT payé par le filleul, sur ses 12 premières factures payées, viré par Stripe dès que la facture est payée
(si le parrain a relié son compte ; sinon la commission attend et part dès qu'il le fait).
