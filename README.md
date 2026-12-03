# Eight Pillars

Un objectif, huit piliers, soixante-quatre actions quotidiennes. Une application web gratuite, sans compte, qui fonctionne hors ligne et garde toutes les données sur l'appareil.

*One goal, eight pillars, sixty-four daily actions. Free, private, offline.*

## Le principe

- Une grille de 9 × 9 : l'objectif au centre, 8 piliers autour, 8 actions par pilier.
- Chaque action a ses jours prévus. Un jour prévu : faite, +1 ; manquée, −1.
- Une journée entre dans la courbe dès qu'on coche une action, qu'on écrit au journal ou qu'on la valide.
- Onglets : **Aujourd'hui** (score du jour, actions à cocher, journal), **Grille** (édition), **Progrès** (score total, réalisation, série, courbe, piliers).
- Présentation au premier lancement avec Paul, étudiant qui veut finir major de sa promo ; relançable depuis l'aide.
- Anglais, français, espagnol ; thème sombre par défaut, clair en option.
- Export et import d'une sauvegarde JSON (accepte aussi l'ancien format `{grid, days}`).

Inspiré de la méthode Harada (Open Window 64). Non affilié au Harada Education Institute.

## Lancer en local

Aucun outil de build : ce sont des fichiers statiques.

```
python -m http.server 8765 --bind 127.0.0.1
```

Puis ouvrir http://localhost:8765.

## Organisation

- `index.html`, `css/app.css`
- `js/app.js` : coquille, onglets, thème, langue, service worker
- `js/model.js` : modèle de données, score, courbe, import
- `js/store.js` : état et stockage local (`localStorage`)
- `js/i18n.js` : textes EN / FR / ES
- `js/views/` : les trois onglets ; `js/editor.js`, `js/settings.js`, `js/tour.js`, `js/paul.js`
- `sw.js`, `manifest.webmanifest` : application installable et hors ligne
- `icons/` : logo et icônes, régénérés par `node tools/make-icons.mjs`

## Mettre une nouvelle version en ligne

Ajouter tout nouveau fichier à la liste `ASSETS` de `sw.js` et changer le nom `CACHE` (par exemple `eight-pillars-v2`).
