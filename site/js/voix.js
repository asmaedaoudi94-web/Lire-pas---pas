// Ce que l'appli fait entendre : la voix de l'enseignante pour les sons et les syllabes,
// la voix de synthèse française pour le reste (mots, phrases, encouragements).
import { DIT, SONS, VOIXSYL, VOIXSON } from './contenu.js';

const SON_VOY = { a: 'a', i: 'i', o: 'o', u: 'u', 'é': 'é', e: 'e' };
const fichier = (dossier, k) => `audio/${dossier}/${encodeURIComponent(k.replace(/é/g, 'E'))}.m4a`;
let lecteur = null;

function voixFr() {
  const vs = speechSynthesis.getVoices(), L = v => (v.lang || '').replace('_', '-').toLowerCase();
  return vs.find(v => L(v) === 'fr-fr' && v.localService) || vs.find(v => L(v) === 'fr-fr') || vs.find(v => L(v).startsWith('fr'));
}
function synthese(t, vitesse = 0.7, fin) {
  try {
    const s = speechSynthesis; s.cancel();
    const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR';
    const v = voixFr(); if (v) u.voice = v; u.rate = vitesse;
    if (fin) u.onend = fin;
    s.speak(u);
  } catch (e) { }
}
function jouer(src) {
  try { speechSynthesis.cancel() } catch (e) { }
  try { lecteur = new Audio(src); lecteur.play().catch(() => { }) } catch (e) { }
}
// Syllabe inverse sans enregistrement : on la fait lire comme un mot (« om » → « homme »).
function inverse(t) {
  if (!/^[aiou][rsvzptcbdlmfg]$/.test(t)) return null;
  const v = t[0], c = t[1];
  return 'h' + v + ({ c: 'que', g: 'gue' }[c] || (v === 'o' ? c + c + 'e' : c + 'e'));
}
export function arreterVoix() {
  try { if (lecteur) { lecteur.pause(); lecteur = null } } catch (e) { }
  try { speechSynthesis.cancel() } catch (e) { }
}
export function parler(t) {
  arreterVoix();
  if (VOIXSYL.has(t)) return jouer(fichier('syl', t));
  if (SONS[t] && VOIXSON.has(SONS[t])) return jouer(fichier('son', SONS[t]));
  if (SON_VOY[t]) return synthese(SON_VOY[t]);
  synthese(DIT[t] || inverse(t) || t);
}
export function dire(phrase) { arreterVoix(); synthese(phrase, 0.85) }
try { speechSynthesis.getVoices() } catch (e) { }
