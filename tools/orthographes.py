"""Fabrique model/orthographes.json : pour chaque syllabe et chaque mot de l'appli, les écritures
que le modèle Vosk connaît et qui se prononcent pareil (« mi » -> « mi », « mie », « mis »...).
Usage : python3 orthographes.py DOSSIER_MODELE site/js/contenu.js site/model/orthographes.json"""
import json, re, subprocess, sys, itertools

def manquants(modele, mots):
    code = ("import sys,json\nfrom vosk import Model,KaldiRecognizer\nm=Model(sys.argv[1])\n"
            "KaldiRecognizer(m,16000,json.dumps(json.load(open(sys.argv[2])),ensure_ascii=False))\n")
    open('/tmp/_mots.json', 'w').write(json.dumps(mots, ensure_ascii=False))
    p = subprocess.run([sys.executable, '-c', code, modele, '/tmp/_mots.json'], capture_output=True, text=True)
    out = set()
    for w in re.findall(r"vocabulary: '(.*)'", p.stderr):
        try: w = json.loads('"' + w.replace('\\\\', '\\') + '"')
        except Exception: pass
        out.add(w)
    return out

V = {'a':['a','as','at','ah','à','ha','ât'],'i':['i','is','it','ie','y','ies','hi','ient'],'o':['o','os','ot','eau','eaux','au','aux','ô','ôt','haut','oh'],
     'u':['u','us','ut','ue','ues','ût','hu','hue'],'é':['é','és','ée','ées','er','ez','ai'],'e':['e','eu','eux','heu','œufs']}
CI = {'c':['c','k','qu'],'g':['g','gu'],'f':['f','ph'],'s':['s'],'z':['z'],'r':['r','rh'],'t':['t','th']}
CF = {'c':['c','que','k','ke','ques'],'g':['gue','g','gues'],'s':['sse','s','ce','sses','ces'],'z':['ze','se','zes','ses'],'b':['be','b','bbe','bes'],
      'd':['de','d','des'],'f':['f','fe','ffe','phe','ff','ffes'],'l':['l','le','lle','les','lles'],'m':['me','m','mme','mes','mmes'],'p':['pe','p','ppe','pes'],
      'r':['r','re','rre','res'],'t':['te','t','tte','tes','ttes'],'v':['ve','ves']}
VI = {'a':['a','ha','â'],'i':['i','hi','y'],'o':['o','ho','au','hau'],'u':['u','hu']}

def ecritures(s):
    f = [s]
    if s[-1] in V:
        v, pre = s[-1], s[:-1]
        for a in [p + pre[1:] for p in CI.get(pre[0], [pre[0]])]:
            for e in V[v]:
                if a.endswith(('c', 'g')) and e[0] in 'iéye': continue
                if e.startswith('h'): continue
                f.append(a + e)
    else:
        v, c = s[0], s[1:]
        for a in VI[v]:
            for b in CF[c]: f.append(a + b)
    return list(dict.fromkeys(f))

modele, contenu, sortie = sys.argv[1:4]
js = open(contenu, encoding='utf8').read()
syl = sorted(set(re.findall(r"'([a-zé]{2,3})'", ' '.join(re.findall(r"syl:\[([^\]]*)\]", js)))))
mots = sorted(set(w.lower() for w in re.findall(r"'([A-Za-zÀ-ÿ]+)'", ' '.join(re.findall(r"mots:\[([^\]]*)\]", js)))))
cand = {s: ecritures(s) for s in syl}
tous = sorted(set(itertools.chain(*cand.values())) | set(mots))
absents = manquants(modele, tous)
res = {'syl': {s: [w for w in ws if w not in absents][:5] for s, ws in cand.items()},
       'mot': {m: [m] for m in mots if m not in absents}}
json.dump(res, open(sortie, 'w', encoding='utf8'), ensure_ascii=False, indent=0)
print('syllabes reconnues', sum(1 for v in res['syl'].values() if v), '/', len(syl), '; mots', len(res['mot']), '/', len(mots))
print('syllabes sans écriture :', [s for s, v in res['syl'].items() if not v])
