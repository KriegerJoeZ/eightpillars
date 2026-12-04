# Résout la liste des œuvres candidates via les API officielles et vérifie le domaine public.
import json, sys, re, urllib.request, urllib.parse, time

UA = {'User-Agent': 'EightPillarsCatalog/1.0'}

def get(url, accept=None):
    h = dict(UA)
    if accept: h['Accept'] = accept
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=40) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception as e:
            err = e; time.sleep(1.5)
    raise err

def met(oid):
    d = get(f'https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}')
    return dict(museum='met', id=str(oid), title=d['title'], artist=d['artistDisplayName'], date=d['objectDate'],
                pd=bool(d['isPublicDomain']), img=d['primaryImage'], src=d['objectURL'],
                license='CC0 (Open Access, isPublicDomain)')

def met_search(q, artist):
    d = get('https://collectionapi.metmuseum.org/public/collection/v1.1/search?' + urllib.parse.urlencode({'q': q, 'hasImages': 'true', 'limit': 25}))
    for oid in (d.get('objectIDs') or [])[:25]:
        o = met(oid)
        if o['pd'] and o['img'] and artist.lower() in o['artist'].lower():
            return o
    return None

def aic(aid):
    d = get(f'https://api.artic.edu/api/v1/artworks/{aid}?fields=id,title,artist_title,artist_display,date_display,is_public_domain,image_id')['data']
    return dict(museum='aic', id=str(d['id']), title=d['title'], artist=d['artist_title'] or d['artist_display'], date=d['date_display'],
                pd=bool(d['is_public_domain']), img=f"https://www.artic.edu/iiif/2/{d['image_id']}/full/1200,/0/default.jpg" if d['image_id'] else None,
                src=f"https://www.artic.edu/artworks/{d['id']}", license='CC0 (is_public_domain)')

def aic_search(q, artist):
    d = get('https://api.artic.edu/api/v1/artworks/search?' + urllib.parse.urlencode({'q': q, 'limit': 15, 'fields': 'id,artist_title,is_public_domain,image_id'}))
    for x in d['data']:
        if x.get('is_public_domain') and x.get('image_id') and artist.lower() in (x.get('artist_title') or '').lower():
            return aic(x['id'])
    return None

def rijks(num):
    s = get('https://data.rijksmuseum.nl/search/collection?objectNumber=' + num)
    uri = s['orderedItems'][0]['id']
    d = get(uri, 'application/ld+json')
    txt = json.dumps(d)
    pd = 'publicdomain/' in txt
    imgs = re.findall(r'https://iiif\.micr\.io/[A-Za-z0-9]+/full/max/0/default\.jpg', txt)
    names = [n.get('content') for n in d.get('identified_by', []) if n.get('type') == 'Name']
    print('   RK names:', names[:3], file=sys.stderr)
    title = next((n['content'] for n in d.get('identified_by', []) if n.get('type') == 'Name' and any(l.get('_label') == 'English' for l in n.get('language', []))), None)
    return dict(museum='rijks', id=num, title=title, artist=None, date=None, pd=pd,
                img=imgs[0].replace('/full/max/', '/full/1200,/') if imgs else None,
                src='https://www.rijksmuseum.nl/en/collection/' + num, license='Public Domain (CC0 / PDM)')

if __name__ == '__main__':
    cands = json.load(open(sys.argv[1], encoding='utf-8'))
    import os
    prev = {x['key']: x for x in json.load(open(sys.argv[2], encoding='utf-8')) if x} if os.path.exists(sys.argv[2]) else {}
    out = []
    for c in cands:
        if c['key'] in prev and prev[c['key']]['id'] == str(c['k']) or (c['key'] in prev and not str(c['k']).isdigit() and prev[c['key']]['museum'] != 'rijks'):
            o = prev[c['key']]; o['rarity'] = c['r']; out.append(o); continue
        time.sleep(1)
        try:
            m, k = c['m'], c['k']
            if m == 'met': o = met(k) if str(k).isdigit() else met_search(k, c['a'])
            elif m == 'aic': o = aic(k) if str(k).isdigit() else aic_search(k, c['a'])
            else: o = rijks(k)
        except Exception as e:
            o = None; print('ERR', c, e, file=sys.stderr)
        if o:
            o.update(rarity=c['r'], key=c['key'])
            if c.get('a') and o['artist'] is None: o['artist'] = c['a']
            for f,g in (('t','title'),('d','date')):
                if c.get(f): o[g] = c[f]
        print(c['key'], '->', o and (o['pd'], bool(o['img']), o['artist'], '|', (o['title'] or '?')[:60], '|', o['date']), file=sys.stderr)
        out.append(o)
    json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
