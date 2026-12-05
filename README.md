# Eight Pillars

Un objectif, huit piliers, soixante-quatre actions quotidiennes. Une application web gratuite, sans compte, qui fonctionne hors ligne et garde toutes les données sur l'appareil.

*One goal, eight pillars, sixty-four daily actions. Free, private, offline.*

## Le principe

- Une grille de 9 × 9 : l'objectif au centre, 8 piliers autour, 8 actions par pilier.
- Chaque action a ses jours prévus. Un jour prévu : faite, +1 ; manquée, −1.
- Une journée entre dans la courbe dès qu'on coche une action, qu'on écrit au journal ou qu'on la valide.
- Onglets : **Aujourd'hui** (score du jour, actions à cocher, journal), **Grille**, **Progrès** (score total, réalisation, série, courbe, piliers).
- La Grille a trois niveaux de zoom : les **piliers** (l'objectif et les 8 piliers, avec un reflet métallique sous le doigt ou la souris), un **bloc** ouvert (un pilier et ses 8 actions) et la **grille entière** (les 64 actions). On passe de l'un à l'autre en touchant un pilier, avec les boutons du haut, par un pincement ou avec Ctrl + molette ; chaque passage donne l'impression de zoomer.
- Dans un bloc ou la grille entière, deux modes. **Cocher** (par défaut) : toucher une action prévue aujourd'hui la valide, comme dans Aujourd'hui. **Modifier** : toucher une case ouvre l'éditeur. Un appui long ouvre l'éditeur dans les deux modes.
- L'interrupteur **Réussite** colore chaque case du rouge au vert selon son taux de réalisation sur 30 jours, avec le pourcentage écrit dessus.
- Une grille vide affiche des consignes en gris (objectif de l'année, une question par pilier, un exemple par action, dans `js/guide.js`) ; elles ne sont jamais enregistrées.
- Présentation au premier lancement avec Paul, étudiant qui veut finir major de sa promo ; relançable depuis l'aide.
- Anglais, français, espagnol ; thème sombre par défaut, clair en option.
- Export et import d'une sauvegarde JSON : grille, journées, cartes, morceaux et clics (accepte aussi l'ancien format `{grid, days}` ; les cartes démarrent alors à zéro).

Inspiré de la méthode Harada (Open Window 64). Non affilié au Harada Education Institute.

## Les tableaux et la collection

Chaque pilier dévoile un tableau du domaine public, découpé en 3 × 3. Les 8 cases d'action portent chacune un morceau ; la case du pilier porte le 9e, révélé quand les 8 autres sont gagnés. Le nom de chaque action prend la texture de son morceau. L'interface reste graphite : toute la couleur vient des tableaux.

- **Semaine du lundi au dimanche.** Un morceau a autant d'étapes de flou que son action a de jours prévus dans la semaine. Chaque validation le rend plus net ; il n'est jamais net avant la dernière occurrence.
- **Toutes les occurrences faites** : le morceau est gagné pour de bon. Sinon, il redevient flou la semaine suivante. Une action sans jour prévu ne fait rien gagner.
- **9 morceaux gagnés** : le tableau devient une carte dans la Collection (depuis Progrès), avec titre, artiste, date, musée, une courte inscription et sa rareté. Un nouveau tableau démarre pour ce pilier.
- **Tirage** : jamais une carte déjà possédée ni le tableau d'un autre pilier. Le cadre de rareté se voit dès le début ; le titre et l'artiste restent cachés jusqu'à la fin.
- **Perte** : un pilier qui termine deux semaines d'affilée avec un score négatif perd sa dernière carte, qui retourne dans le tirage.

### Chances et bonus

| Niveau du pilier | Commune | Rare | Épique | Légendaire |
|---|---|---|---|---|
| 0 (par défaut) | 60 % | 25 % | 12 % | 3 % |
| 1 | 45 % | 32 % | 17 % | 6 % |
| 2 (maximum) | 30 % | 38 % | 23 % | 9 % |

Une image complétée sans aucune semaine ratée fait monter le pilier d'un niveau (jusqu'à 2). Une image complétée avec au moins une semaine ratée le remet à 0. Les valeurs sont dans `BONUS` (`js/cards.js`) ; `tools/test-cards.mjs` vérifie qu'un grand nombre de tirages les respecte à 1 point près.

### Les œuvres

48 tableaux : 34 du Metropolitan Museum of Art et 14 du Rijksmuseum. Chaque œuvre a été vérifiée dans le domaine public via l'API officielle du musée (`isPublicDomain` pour le Met ; marque Public Domain / CC0 dans les données Linked Art du Rijksmuseum), puis téléchargée depuis ces API seulement. L'Art Institute of Chicago a refusé les téléchargements (erreur 403) ; ses œuvres ont été remplacées par d'autres du Met et du Rijksmuseum. Les estampes japonaises gardent leurs marges de papier.

Répartition : 18 communes, 14 rares, 10 épiques, 6 légendaires. La page Crédits (depuis la Collection) donne pour chaque œuvre sa source et sa licence.

- `tools/art/candidates.json` : liste des œuvres candidates
- `tools/art/resolve.py` : recherche et vérification via les API
- `tools/art/fetch.py` : téléchargement, recadrage, conversion WebP (1200 px, qualité 74), couleur dominante, luminance des morceaux (ffmpeg requis)
- `tools/art/percentiles.py` puis `tools/art/catalog.py` : écrivent `js/catalog.js`
- `js/art-text.js` : titres et inscriptions en EN / FR / ES

Les images ne sont mises en cache qu'une fois tirées (cache `eight-pillars-art-1`, nommé à la fois dans `sw.js` et `js/art.js` ; changer ce nom si une image est remplacée).

### Clics

À chaque validation, l'appli garde la date, l'heure, la case et la position du doigt dans la case (fractions 0–1), pour une future carte de chaleur. Rien n'est affiché pour l'instant. Au plus 50 000 clics, sur l'appareil seulement.

## Lancer en local

Aucun outil de build : ce sont des fichiers statiques.

```
python -m http.server 8765 --bind 127.0.0.1
```

Puis ouvrir http://localhost:8765.

Tests du moteur des cartes (simulation de semaines) :

```
node tools/test-cards.mjs
```

Pour essayer à une autre date, ajouter `?clock=AAAA-MM-JJ` à l'adresse (par exemple `http://localhost:8765/?clock=2026-12-14`). L'appli travaille alors dans un espace de stockage séparé : les vraies données ne bougent pas.

## Organisation

- `index.html`, `css/app.css`
- `js/app.js` : coquille, onglets, thème, langue, service worker
- `js/model.js` : modèle de données, score, courbe, import
- `js/store.js` : état et stockage local (`localStorage`)
- `js/cards.js` : moteur des cartes (semaines, morceaux, tirage, bonus, perte)
- `js/catalog.js`, `js/art-text.js`, `js/art.js` : œuvres et leur affichage ; `art/` : les images WebP
- `js/i18n.js` : textes EN / FR / ES
- `js/views/` : les trois onglets, la collection et les crédits ; `js/editor.js`, `js/settings.js`, `js/tour.js`, `js/paul.js`
- `sw.js`, `manifest.webmanifest` : application installable et hors ligne
- `icons/` : logo et icônes, régénérés par `node tools/make-icons.mjs`

## Installation sur ordinateur

Sur Chrome ou Edge, un bouton discret « Installer » apparaît en haut à droite quand le navigateur propose l'installation (événement `beforeinstallprompt`). Il reste caché si l'appli est déjà installée ou si le navigateur ne le permet pas. Le manifest (`manifest.webmanifest`) donne le nom, la description, les icônes, l'affichage en fenêtre et deux captures (`screenshots/`), qu'Edge et Chrome montrent dans la fenêtre d'installation.

Tous les chemins sont relatifs : l'appli fonctionne aussi dans un sous-dossier, par exemple `https://<compte>.github.io/eightpillars/`. Vérifié en local en servant le dossier sous `/eightpillars/` : service worker actif avec la portée `/eightpillars/`, appli utilisable hors ligne.

## Mettre une nouvelle version en ligne

Ajouter tout nouveau fichier à la liste `ASSETS` de `sw.js` et changer le nom `CACHE` (par exemple `eight-pillars-v2`).
