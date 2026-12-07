# /samples — données réelles des garages pilotes

## nadautos/
Trois VO réels publiés en décembre 2026, avec la bannière telle que livrée par le garage, les photos nommées par vue, la fiche papier et le texte effectivement publié (`post-publie.txt`).

| Dossier | Véhicule | Vues présentes | Particularités |
|---|---|---|---|
| `clio/` | Renault Clio TCe 90 Équilibre, 10 900 € | 8 vues complètes | `doublon-de-03.jpg` : même photo que l'arrière gauche, ré-encodée (taille différente) → test de détection de doublon par empreinte |
| `troc/` | VW T-Roc 1.0 TSI 110, 14 900 € | 7 vues (pas d'avant droit) | pas de fiche papier → les infos viennent de la bannière |
| `i10/` | Hyundai i10 1.0 67 Eco Initia, 8 900 € | 7 vues (pas d'avant droit) | 4 places ; garantie 3 mois sur la fiche, non reprise dans le texte |

Nommage : `00-banniere`, `01-avant-gauche`, `02-avant-droit`, `03-arriere-gauche`, `04-arriere-droit`, `05-tdb-1`, `06-tdb-2`, `07-sieges-avant`, `08-sieges-arriere`. Vue manquante = fichier absent. Les noms d'origine (WhatsApp, IMG_xxxx) sont perdus : l'IA de reconnaissance des vues doit être testée sur des copies renommées au hasard.

Repère des côtés : voiture vue de face → le côté visible à **droite** de l'image est le côté **gauche** de la voiture ; vue de dos → le côté visible à **gauche** de l'image est le côté **gauche**.

`garage.json` : charte, coordonnées, gabarit de texte et règles de Nad Autos.
`story-spec.md` + `story-references/` : la story 1080×1920 actuelle (aperçus 337×600 du modèle Canva).

## popcar/
Bannière Pop Car (Toyota Yaris 10 900 €) et photo du parc correspondante — charte différente de Nad Autos (fond bleu, éclat « POP Car » rouge). Accord écrit de Pop Car à obtenir avant toute utilisation publique.

## Ce qui n'existe pas (à savoir pour la bannière « à l'identique »)
- Les bannières Nad Autos sont **générées dans ChatGPT** (image), pas montées dans un logiciel : il n'y a **ni fichier source, ni police, ni logo vectoriel**.
- Polices : italique grasse condensée pour le nom du modèle et le prix (proche de *Barlow Condensed ExtraBold Italic* / *Oswald*), sans-serif grasse pour les pictos (proche de *Montserrat Bold*). Toutes en licence OFL (Google Fonts) — choisir la plus proche, faire valider par le client.
- Logo : à vectoriser depuis l'enseigne (photo nette du panneau à demander au client), ou recadrer le rond « NAD AUTOS » de la bannière en PNG transparent.
- Couleurs relevées sur la bannière : rouge `#E8101A` (cadre, bandeau prix, pastille finition), noir `#0B0C0B` (bandeaux), blanc `#F9F9F9` (textes).
- Critère réaliste : « le client ne voit pas la différence sur son téléphone », pas une égalité au pixel.
