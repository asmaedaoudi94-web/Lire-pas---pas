// Reconnaissance de la lecture à voix haute, avec deux moteurs :
// - « tablette » (Vosk) : tourne dans la tablette, sans internet ; on lui donne une courte liste
//   de réponses possibles (la syllabe attendue et ses voisines), il choisit la plus proche.
// - « chrome » : la reconnaissance vocale de Chrome (Google), meilleure pour les mots et les phrases.
const URL_MODELE = 'model/fr.tar.gz';
const CACHE_MODELE = 'lpap-modele-1';

export const chromeDispo = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
export const vosk = { etat: 'absent', progres: 0, ortho: {}, erreur: '' };
const ecouteursVosk = [];
export const surEtatVosk = f => ecouteursVosk.push(f);
const prevenir = () => ecouteursVosk.forEach(f => { try { f(vosk) } catch (e) { } });
let modele = null;

function chargerScript(src) {
  return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s) });
}
// Télécharge le modèle une seule fois (gardé dans la tablette), puis le charge.
export async function preparerVosk() {
  if (vosk.etat === 'chargement' || vosk.etat === 'pret') return;
  vosk.etat = 'chargement'; vosk.progres = 0; prevenir();
  try {
    vosk.ortho = await (await fetch('model/orthographes.json')).json();
    const cache = await caches.open(CACHE_MODELE);
    let rep = await cache.match(URL_MODELE);
    if (!rep) {
      const r = await fetch(URL_MODELE);
      if (!r.ok) throw new Error('modèle introuvable');
      const total = +r.headers.get('content-length') || 46e6, lecteur = r.body.getReader(), morceaux = [];
      let recu = 0;
      for (;;) {
        const { done, value } = await lecteur.read(); if (done) break;
        morceaux.push(value); recu += value.length; vosk.progres = Math.min(99, Math.round(recu * 100 / total)); prevenir();
      }
      await cache.put(URL_MODELE, new Response(new Blob(morceaux), { headers: { 'content-type': 'application/gzip' } }));
      rep = await cache.match(URL_MODELE);
    }
    const url = URL.createObjectURL(await rep.blob());
    if (!window.Vosk) await chargerScript('vendor/vosk.js');
    modele = await window.Vosk.createModel(url, -1);
    vosk.etat = 'pret'; vosk.progres = 100; prevenir();
  } catch (e) {
    console.error('vosk', e); vosk.etat = 'erreur'; vosk.erreur = String(e && e.message || e); prevenir();
  }
}

// ---------- Micro de la tablette ----------
let actx = null;
async function ouvrirFlux() {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') await actx.resume();
  return flux;
}

// Écoute avec la tablette. grammaire : liste de mots possibles (ou null pour tout écouter).
// Rend { fin: Promise<string[]>, arreter() } ; fin donne les textes entendus.
function ecouterVosk({ grammaire, duree, onPret, onEntendu }) {
  let reco = null, flux = null, source = null, noeud = null, finir, fini = false, minuteur = null;
  const textes = [];
  const fin = new Promise(r => finir = r);
  const nettoyer = () => {
    try { noeud && noeud.disconnect(); source && source.disconnect() } catch (e) { }
    try { flux && flux.getTracks().forEach(t => t.stop()) } catch (e) { }
  };
  const arreter = () => {
    if (fini) return; fini = true; clearTimeout(minuteur); nettoyer();
    if (!reco) return finir(textes);
    // On attend le dernier résultat avant de juger.
    const r = reco; let rendu = false;
    const rendre = () => { if (rendu) return; rendu = true; try { r.remove() } catch (e) { } finir(textes) };
    r.on('result', () => setTimeout(rendre, 50));
    try { r.retrieveFinalResult() } catch (e) { }
    setTimeout(rendre, 900);
  };
  (async () => {
    try {
      flux = await ouvrirFlux();
      if (fini) return nettoyer();
      reco = grammaire ? new modele.KaldiRecognizer(actx.sampleRate, JSON.stringify(grammaire)) : new modele.KaldiRecognizer(actx.sampleRate);
      reco.setWords(true);
      reco.on('result', m => { const t = m.result && m.result.text; if (t) { textes.push(t); onEntendu && onEntendu(textes.slice(), true) } });
      reco.on('partialresult', m => { const t = m.result && m.result.partial; if (t) onEntendu && onEntendu([...textes, t], false) });
      source = actx.createMediaStreamSource(flux);
      noeud = actx.createScriptProcessor(4096, 1, 1);
      noeud.onaudioprocess = ev => { if (!fini) try { reco.acceptWaveform(ev.inputBuffer) } catch (e) { } };
      source.connect(noeud); noeud.connect(actx.destination);
      onPret && onPret();
      minuteur = setTimeout(arreter, duree);
    } catch (e) { console.error('micro tablette', e); fini = true; nettoyer(); finir(null) }
  })();
  return { fin, arreter };
}

// ---------- Micro de Chrome ----------
function ecouterChrome({ duree, onPret, onEntendu, onErreur }) {
  const R = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
  R.lang = 'fr-FR'; R.interimResults = true; R.maxAlternatives = 5; R.continuous = true;
  const finals = [], alternatives = [];
  let partiel = '', finir, fini = false, minuteur = null, erreur = null;
  const fin = new Promise(r => finir = r);
  const tout = () => [[...finals, partiel].join(' ').trim(), ...alternatives].filter(Boolean);
  R.onstart = () => { onPret && onPret(); minuteur = setTimeout(arreter, duree) };
  R.onresult = ev => {
    partiel = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const res = ev.results[i];
      if (res.isFinal) { finals.push(res[0].transcript); for (let j = 1; j < res.length; j++) alternatives.push(res[j].transcript) }
      else partiel += res[0].transcript;
    }
    onEntendu && onEntendu(tout(), false);
  };
  R.onerror = ev => { erreur = ev.error; if (onErreur) onErreur(ev.error) };
  R.onend = () => { if (!fini) { fini = true; clearTimeout(minuteur); setTimeout(() => finir(erreur && !finals.length && !partiel ? null : tout()), 0) } };
  function arreter() { clearTimeout(minuteur); try { R.stop() } catch (e) { } setTimeout(() => { if (!fini) { fini = true; finir(tout()) } }, 1500) }
  try { R.start() } catch (e) { fini = true; finir(null) }
  return { fin, arreter };
}

export function ecouter(opts) {
  return opts.moteur === 'vosk' ? ecouterVosk(opts) : ecouterChrome(opts);
}

// ---------- Ce que la tablette sait reconnaître ----------
// Grammaire pour une syllabe : la syllabe attendue et ses voisines (même consonne, ou même voyelle).
const consonnes = s => s.replace(/[aiouée]/g, ''), voyelle = s => s.replace(/[^aiouée]/g, '');
const forme = s => s.replace(/[aiouée]/g, 'V').replace(/[^V]/g, 'C');
export function grammaireSyllabe(cible) {
  const O = vosk.ortho.syl || {};
  if (!O[cible] || !O[cible].length) return null;
  const voisines = Object.keys(O).filter(s => s !== cible && O[s].length &&
    (consonnes(s) === consonnes(cible) || (voyelle(s) === voyelle(cible) && forme(s) === forme(cible))));
  const mots = [], proprio = {};
  for (const s of [cible, ...voisines]) for (const w of O[s]) if (!(w in proprio)) { proprio[w] = s; mots.push(w) }
  return { mots: [...mots, '[unk]'], proprio };
}
export function grammaireMot(cible, autres) {
  const O = vosk.ortho.mot || {}, cle = cible.toLowerCase();
  if (!O[cle]) return null;
  const mots = [], proprio = {};
  for (const m of [cle, ...autres.map(x => x.toLowerCase())]) for (const w of (O[m] || [])) if (!(w in proprio)) { proprio[w] = m; mots.push(w) }
  return { mots: [...mots, '[unk]'], proprio };
}
