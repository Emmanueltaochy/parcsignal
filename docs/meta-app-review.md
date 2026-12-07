# Application Meta de ParcSignal : configuration et revue d’app

L’application Meta est au nom de Taochy. Pendant le pilote, Nad Autos et Pop Car sont **testeurs**
de l’application : la publication fonctionne pour eux sans revue d’app (mode développement).
La revue d’app n’est nécessaire que pour ouvrir ParcSignal à d’autres garages.

## 1. Créer l’application

1. developers.facebook.com → Mes applications → Créer → type **Entreprise**.
2. Produits : **Facebook Login for Business** et **Instagram Graph API** (API Instagram avec connexion Facebook).
3. Paramètres → De base : domaine de l’application, URL de la politique de confidentialité, URL des
   conditions, icône 1024×1024, catégorie « Entreprise et pages ».
4. Facebook Login → Paramètres : URI de redirection OAuth valide :
   `https://<domaine>/api/meta/retour`
5. Rôles → Testeurs : ajouter le compte Facebook administrateur de chaque page pilote.
6. Copier l’identifiant et la clé secrète dans `META_APP_ID` et `META_APP_SECRET`.
   `META_GRAPH_VERSION` fixe la version de l’API (par défaut `v24.0`) : la monter après lecture du journal des modifications.
7. Générer `APP_ENCRYPTION_KEY` (`openssl rand -base64 32`) : les jetons de page sont chiffrés en AES-256-GCM.
   Elle est obligatoire en production dès que `META_APP_ID` est renseigné.

## 2. Autorisations demandées

| Autorisation | Pourquoi |
|---|---|
| `pages_show_list` | Lister les pages gérées pour choisir celle du garage |
| `pages_read_engagement` | Lire le lien (permalink) de la publication créée |
| `pages_manage_posts` | Publier la photo multiple et la story sur la page |
| `business_management` | Pages détenues via un Business Manager |
| `instagram_basic` | Identifier le compte Instagram professionnel relié à la page |
| `instagram_content_publish` | Publier le carrousel et la story Instagram |

Rien d’autre : pas de messagerie, pas de publicité, pas de catalogue.
**Le catalogue « Automotive Inventory » (annonces automobiles Meta) n’est pas utilisé** et n’est promis nulle part.

## 3. Appels utilisés

- Instagram : `POST /{ig-user}/media` (`is_carousel_item`, puis `media_type=CAROUSEL` avec `children`,
  ou `media_type=STORIES`), attente `status_code=FINISHED`, puis `POST /{ig-user}/media_publish`.
- Facebook : `POST /{page}/photos` avec `published=false` pour chaque image, puis `POST /{page}/feed`
  avec `attached_media[n]` ; story : `POST /{page}/photos` (`published=false`) puis `POST /{page}/photo_stories`.
- Les images sont servies par des liens signés valables 24 h (bucket privé, Scaleway Paris).
  Meta doit pouvoir les télécharger : `APP_URL` doit être l’URL publique en HTTPS.

## 4. Dossier de revue d’app (quand on ouvre à d’autres garages)

Pour chaque autorisation, Meta demande une description et une **vidéo d’écran** :

1. Connexion : Réglages → Facebook et Instagram → Connecter Facebook → choix de la page.
2. Création d’un VO, photos, supports générés.
3. Écran de vérification : le vendeur relit le texte et appuie sur « Tout est bon ✓ ».
   **Rien n’est publié sans cette validation humaine** (point à mettre en avant).
4. Publier → « Maintenant » → la publication apparaît sur la page et sur Instagram.
5. Suivi : état, lien vers la publication.

Texte type : « ParcSignal aide les garages de voitures d’occasion à publier leurs véhicules sur
leur propre page Facebook et leur propre compte Instagram. Le garage relit et valide chaque
publication avant envoi. Nous ne publions que du contenu créé et validé par le garage. »

Prérequis : vérification de l’entreprise (Business Verification) au nom de la société de Taochy,
politique de confidentialité en ligne, URL de suppression des données.

## 5. Erreurs et reprises

- Jeton expiré ou retiré (codes 190, 102, 10, 200) : connexion marquée « expirée », le propriétaire
  est invité à reconnecter ; pas de nouvel essai automatique.
- Limites de débit, pannes (codes 1, 2, 4, 17, 32, 341, 613, HTTP 5xx) : 3 nouveaux essais (1 min, 5 min, 15 min).
- Autres refus : échec affiché au vendeur avec le message de Meta, bouton « Réessayer ».
- Une nouvelle programmation annule la précédente (pas de doublon sur la page).
- Si le texte ou les supports changent après validation, la publication programmée échoue
  avec « validez-le à nouveau » : rien ne part sans validation de la version finale.
- Au démarrage du worker, les publications en retard (redémarrage) sont relancées.
