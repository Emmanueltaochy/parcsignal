#!/bin/sh
# Crée /opt/parcsignal/.env avec des secrets tirés au hasard sur le serveur.
# Ne remplace jamais un .env existant. Usage : sh init-env.sh https://parcsignal.exemple.fr
set -e
URL="${1:?Adresse publique manquante, ex. https://parcsignal.taochyconsulting.fr}"
[ -f .env ] && { echo ".env existe déjà : rien n'est modifié."; exit 0; }
rnd() { head -c 32 /dev/urandom | base64 | tr -d '\n'; }
hex() { head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
umask 077
cat > .env <<ENV
# ParcSignal — production. Ce fichier contient des secrets : ne jamais le partager.
APP_URL=$URL
AUTH_URL=$URL
AUTH_SECRET=$(rnd)
APP_ENCRYPTION_KEY=$(rnd)
POSTGRES_PASSWORD=$(hex)

# Compte propriétaire créé par l'initialisation, et administrateurs (tableau des coûts).
SEED_DEMO_EMAIL=
SUPERADMIN_EMAILS=

# Plaques : username du compte ImmatriculationAPI.
IMMATAPI_USERNAME=
APIPLAQUE_TOKEN=

# E-mails de connexion (SMTP). Vide : le lien de connexion s'affiche dans les journaux.
EMAIL_SERVER=
EMAIL_FROM=ParcSignal <connexion@taochyconsulting.fr>

# Services facultatifs : vides = mode démo.
PHOTOROOM_API_KEY=
ANTHROPIC_API_KEY=
META_APP_ID=
META_APP_SECRET=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_DECOUVERTE=
STRIPE_PRICE_PRO=
STRIPE_PRICE_PARC=
STRIPE_TAX_RATES=
ENV
echo ".env créé (secrets générés). Complétez-le avec : nano .env"
