# Garde-fou de lisibilité : pour chacun des 9 morceaux (carré central), luminance du 15e centile
# (zones sombres) et du 85e centile (zones claires). Met à jour js/catalog.js (champs lo / hi).
import json, re, subprocess, sys

def lum(c):
    f = lambda v: (v / 255) ** 2.2
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])

path = 'js/catalog.js'
src = open(path, encoding='utf-8').read()
out = []
for line in src.splitlines():
    m = re.match(r'  (\{.*\}),$', line)
    if not m:
        out.append(line); continue
    a = json.loads(m.group(1))
    S = 60
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', a['file'], '-vf', f"crop='min(iw,ih)':'min(iw,ih)',scale={S}:{S}:flags=area",
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    lo, hi = [], []
    for i in range(9):
        r0, c0 = (i // 3) * 20, (i % 3) * 20
        v = sorted(lum(b[((r0 + y) * S + c0 + x) * 3:((r0 + y) * S + c0 + x) * 3 + 3]) for y in range(20) for x in range(20))
        lo.append(round(v[int(len(v) * .15)], 3)); hi.append(round(v[int(len(v) * .85)], 3))
    a['lo'], a['hi'] = lo, hi
    out.append('  ' + json.dumps(a, ensure_ascii=False) + ',')
open(path, 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
print('ok')
