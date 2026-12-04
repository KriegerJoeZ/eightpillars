# Télécharge chaque image depuis l'API du musée, la convertit en WebP (~1200 px),
# calcule la couleur dominante et la luminance de chacun des 9 morceaux (carré central).
import json, sys, os, subprocess, urllib.request, time, colorsys

res, dl, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(dl, exist_ok=True); os.makedirs(out, exist_ok=True)
items = json.load(open(res, encoding='utf-8'))
FF = 'ffmpeg'
# Bordures et cadres photographiés avec l'œuvre (détectés avec cropdetect, ou relevés à la main pour
# le cadre doré de Rosa Bonheur) : on les retire, avec une petite marge en plus.
CROP = {
    'cole-oxbow': '3956:2688:24:22', 'degas-dance': '3584:3888:64:60', 'homer-gulfstream': '3868:2352:68:58',
    'pissarro-montmartre': '3842:3086:106:64', 'rembrandt-aristotle': '3772:4000:20:0', 'renoir-charpentier': '3714:2964:142:148',
    'renoir-seashore': '3020:3810:82:72', 'sargent-madamex': '1950:3712:194:138', 'vangogh-cypresses': '3818:2998:86:106',
    'vangogh-olive': '3770:2980:24:28', 'cezanne-cards': '3890:3104:6:4', 'seurat-circus': '3914:2610:6:10',
    'gauguin-ia-orana': '2898:3704:18:8', 'eakins-net': '2334:1538:124:0', 'bonheur-horsefair': '3744:1800:128:120',
}
def crop_vf(key):
    if key not in CROP: return ''
    w, h, x, y = map(int, CROP[key].split(':'))
    m = round(min(w, h) * 0.005)
    return f'crop={w - 2 * m}:{h - 2 * m}:{x + m}:{y + m},'

def raw(path, vf, n):
    r = subprocess.run([FF, '-v', 'error', '-i', path, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True)
    b = r.stdout
    return [tuple(b[i:i + 3]) for i in range(0, n * 3, 3)]

def lum(c):
    f = lambda v: (v / 255) ** 2.2
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])

def dominant(px):
    # Histogramme grossier ; on favorise les teintes saturées et pas trop sombres.
    buckets = {}
    for p in px:
        h, l, s = colorsys.rgb_to_hls(*(v / 255 for v in p))
        if l < .12 or l > .92: w = .2
        else: w = .35 + s
        k = (p[0] // 32, p[1] // 32, p[2] // 32)
        b = buckets.setdefault(k, [0, 0, 0, 0])
        b[0] += w; b[1] += p[0] * w; b[2] += p[1] * w; b[3] += p[2] * w
    w, r, g, bl = max(buckets.values(), key=lambda b: b[0])
    return '#%02x%02x%02x' % (round(r / w), round(g / w), round(bl / w))

for it in items:
    key = it['key']
    src = os.path.join(dl, key + '.jpg')
    if not os.path.exists(src) or os.path.getsize(src) < 5000:
        for i in range(3):
            try:
                req = urllib.request.Request(it['img'], headers={'User-Agent': 'EightPillarsCatalog/1.0'})
                with urllib.request.urlopen(req, timeout=120) as r, open(src, 'wb') as f: f.write(r.read())
                break
            except Exception as e:
                print('retry', key, e, file=sys.stderr); time.sleep(4)
    dst = os.path.join(out, key + '.webp')
    subprocess.run([FF, '-v', 'error', '-y', '-i', src, '-vf', crop_vf(key) + "scale='if(gt(iw,ih),min(1200,iw),-2)':'if(gt(iw,ih),-2,min(1200,ih))':flags=lanczos",
                    '-c:v', 'libwebp', '-quality', '74', '-compression_level', '6', dst], check=True)
    probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', dst], capture_output=True, text=True).stdout.strip()
    w, h = map(int, probe.split(',')[:2])
    px = raw(dst, 'scale=32:32:flags=area', 32 * 32)
    pieces = raw(dst, "crop='min(iw,ih)':'min(iw,ih)',scale=3:3:flags=area", 9)
    it.update(file=f'art/{key}.webp', w=w, h=h, color=dominant(px), lum=[round(lum(p), 3) for p in pieces], kb=round(os.path.getsize(dst) / 1024))
    print(key, w, h, it['color'], it['kb'], 'KB', file=sys.stderr)

json.dump(items, open(res.replace('.json', '-final.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
