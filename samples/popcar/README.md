# Pop Car — données pilotes

**Différences majeures avec Nad Autos**
- **Facebook uniquement** (pas d'Instagram) : carrousel + story publiés sur la Page Facebook.
- 5 vues (avant G, avant D, arrière G, arrière D, tableau de bord), pas de sièges. Carrousel ≤ 9 images.
- Bannière **paysage 1586×992** (pas 4:5), exportée en **3840 px de large**, JPG qualité 100. Story 2160×3840. Photos toujours en résolution d'origine.
- Story : JAMAIS « Waze » → « 📍 POP CAR — Sainte-Clotilde » + adresse postale.

**Bannière** (voir `references/banniere-actuelle-i10-apercu.png`, rendu actuel validé)
- Décor = `charte/fond-banniere.png` (pastilles vides, bandeau bas sans « Reprise »). `banniere-originale-v1-…png` est l'ancienne version, **avec « Reprise possible » qu'il ne faut jamais reproduire** : seulement pour la mise en page des textes.
- Ordre des calques : photo avant droit (décor, à gauche, bord gauche à x=0) → fond → logo HD (`charte/logo-hd-sans-fond.png`, en haut à gauche) → **voiture détourée** par-dessus le logo → textes Poppins.
- ⚠️ Le logo HD a les lettres « POP » et « Car » **transparentes** : placer des aplats blancs dessous (trous dans le logo 1536×1024 : P1 408,376–668,725 ; O 675,343–968,664 ; P2 974,310–1230,644 ; Car 832,649–1115,780).
- Règle client : la voiture doit être GRANDE — bord gauche à x=0, s'étend jusqu'aux pastilles (x ≈ 990), roues juste au-dessus du bandeau bas (y ≤ ~765), quitte à cacher une grande partie du logo.
- Textes : marque (noir), modèle (rouge foncé, très gros), finition (sans répéter le modèle) ; pastilles « 67 CH / Puissance », « ESSENCE / Énergie », « ANNÉE 2022 / 1ère mise en circulation : 05/10/2022 », « 95 380 KM / Kilométrage garanti », « 4 CV / Puissance fiscale » + chiffre dans le badge rond ; prix « 7 900 € TTC » incliné ~3° dans le parallélogramme rouge.

`i10/` : Hyundai i10 GJ-614-WM, publiée le 07/12/2026 — 5 photos, fiche papier, `vehicule.json`, `post-publie.txt`.

⚠️ Accord écrit de Pop Car à obtenir avant toute utilisation publique (landing).
