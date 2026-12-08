"""Teste le modèle Vosk sur les syllabes enregistrées par l'enseignante (même logique que l'appli).
Usage : python3 evaluer.py DOSSIER_MODELE site"""
import json, re, subprocess, sys
from vosk import Model, KaldiRecognizer, SetLogLevel
SetLogLevel(-1)
modele, site = sys.argv[1:3]
m = Model(modele)
O = json.load(open(f'{site}/model/orthographes.json', encoding='utf8'))['syl']
cons = lambda s: re.sub('[aiouée]', '', s); voy = lambda s: re.sub('[^aiouée]', '', s)
forme = lambda s: re.sub('[^V]', 'C', re.sub('[aiouée]', 'V', s))
STRAT = 'large'
def grammaire(c):
    if STRAT == 'large': vois = [s for s in O if s != c and O[s] and (cons(s) == cons(c) or (voy(s) == voy(c) and forme(s) == forme(c)))]
    elif STRAT == 'consonne': vois = [s for s in O if s != c and O[s] and cons(s) == cons(c)]
    else: vois = []
    mots, proprio = [], {}
    for s in [c] + vois:
        for w in O[s]:
            if w not in proprio: proprio[w] = s; mots.append(w)
    return mots + ['[unk]'], proprio
def audio(s):
    f = f"{site}/audio/syl/{s.replace('é', 'E')}.m4a"
    return subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'lavfi', '-t', '0.4', '-i', 'anullsrc=r=16000:cl=mono', '-i', f, '-f', 'lavfi', '-t', '0.6', '-i', 'anullsrc=r=16000:cl=mono',
        '-filter_complex', '[1:a]aresample=16000,aformat=channel_layouts=mono[s];[0:a][s][2:a]concat=n=3:v=0:a=1', '-ar', '16000', '-ac', '1', '-f', 's16le', '-'], capture_output=True).stdout
def entendre(son, mots, proprio):
    r = KaldiRecognizer(m, 16000, json.dumps(mots, ensure_ascii=False)); r.AcceptWaveform(son)
    t = json.loads(r.FinalResult()).get('text', '')
    return [proprio.get(w, '?') for w in t.split() if w != '[unk]']
sons = {s: audio(s) for s in O}
for STRAT in ["large", "consonne", "seule"]:
    ok = tot = fa = fat = 0; rates = []
    for c in O:
        if not O[c]: continue
        mots, proprio = grammaire(c); tot += 1
        if c in entendre(sons[c], mots, proprio): ok += 1
        else: rates.append(c)
        autres = [s for s in O if s != c and cons(s) == cons(c)][:2] + [s for s in O if s != c and voy(s) == voy(c) and forme(s) == forme(c)][:2]
        for s in autres:
            if s in sons:
                fat += 1
                if c in entendre(sons[s], mots, proprio): fa += 1
    print(f'[{STRAT}] Syllabes bien reconnues : {ok}/{tot} ; fausses acceptations : {fa}/{fat}')
    print('Syllabes ratées :', ' '.join(rates))
    print('Syllabes sans écriture dans le modèle :', ' '.join(s for s in O if not O[s]))
    