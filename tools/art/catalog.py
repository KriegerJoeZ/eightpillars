# Écrit js/catalog.js à partir du fichier produit par fetch.py (…-final.json).
# Puis lancer percentiles.py pour les champs lo / hi.
import json, sys
d = json.load(open(sys.argv[1], encoding='utf-8'))
order = {'legendary': 0, 'epic': 1, 'rare': 2, 'common': 3}
fix = {'Rembrandt (Rembrandt van Rijn)': 'Rembrandt van Rijn', 'El Greco (Domenikos Theotokopoulos)': 'El Greco',
       'Auguste Renoir': 'Pierre-Auguste Renoir', 'Joseph Mallord William Turner': 'J. M. W. Turner'}
out = []
for x in d:
    m = x['museum']
    out.append(dict(id=x['key'], rarity=x['rarity'], artist=fix.get(x['artist'], x['artist']), date=x['date'],
        museum='The Metropolitan Museum of Art' if m == 'met' else 'Rijksmuseum',
        ref=x['id'] if m == 'rijks' else 'Met object ' + x['id'], title=x['title'], src=x['src'],
        api=('https://collectionapi.metmuseum.org/public/collection/v1/objects/' + x['id']) if m == 'met' else ('https://data.rijksmuseum.nl/search/collection?objectNumber=' + x['id']),
        license=('CC0 1.0 — Open Access (isPublicDomain: true)' if m == 'met' else 'Public domain — CC0 1.0 / Public Domain Mark'),
        file=x['file'], w=x['w'], h=x['h'], color=x['color'], lum=x['lum']))
out.sort(key=lambda a: (order[a['rarity']], a['id']))
js = ('// Catalogue des tableaux (généré par tools/art/catalog.py et percentiles.py, ne pas éditer à la main).\n'
      '// Toutes les œuvres sont dans le domaine public, vérifiées une par une via les API officielles :\n'
      '// Met (isPublicDomain) et Rijksmuseum (Linked Art, marque Public Domain / CC0).\n'
      '// color : couleur dominante pré-calculée ; lum : luminance moyenne des 9 morceaux (carré central) ;\n'
      '// lo / hi : 15e et 85e centiles de luminance de chaque morceau (tools/art/percentiles.py).\n'
      'export const ART = [\n' + ''.join('  ' + json.dumps(a, ensure_ascii=False) + ',\n' for a in out) +
      '];\n\nexport const ART_BY_ID = Object.fromEntries(ART.map((a) => [a.id, a]));\n')
open('js/catalog.js', 'w', encoding='utf-8', newline='\n').write(js)
print(len(out))
