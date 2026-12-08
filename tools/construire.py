"""Prépare le site : liste des fichiers à garder hors ligne (sw.js) avec un numéro de version."""
import hashlib, json, os, sys
site = sys.argv[1] if len(sys.argv) > 1 else 'site'
fichiers, h = [], hashlib.sha256()
for d, _, fs in sorted(os.walk(site)):
    for f in sorted(fs):
        p = os.path.relpath(os.path.join(d, f), site).replace(os.sep, '/')
        if p in ('sw.js',) or p.startswith('model/fr') or p.startswith('.'): continue
        fichiers.append(p); h.update(p.encode()); h.update(open(os.path.join(d, f), 'rb').read())
fichiers = ['./'] + [p for p in fichiers]
here = os.path.dirname(os.path.abspath(__file__))
sw = open(os.path.join(here, 'sw-modele.js'), encoding='utf8').read()
sw = sw.replace('__VERSION__', h.hexdigest()[:12]).replace('__FICHIERS__', json.dumps([p if p == './' else '/'.join(map(lambda s: __import__('urllib.parse').parse.quote(s), p.split('/'))) for p in fichiers]))
open(os.path.join(site, 'sw.js'), 'w', encoding='utf8').write(sw)
print(len(fichiers), 'fichiers, version', h.hexdigest()[:12])
