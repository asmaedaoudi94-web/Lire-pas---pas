// Données de la classe : élèves, progrès et code enseignant.
// Mode « en ligne » (Firebase) : partagées entre les 12 tablettes, et gardées sur la tablette si le wifi coupe.
// Mode « local » : sur cette tablette seulement (quand Firebase n'est pas encore réglé).
import { FIREBASE, CLASSE } from './config.js';

const CLE_LOCALE = 'lire-pas-a-pas-v2';
export const store = { eleves: [], pin: null, mode: FIREBASE ? 'enligne' : 'local', connecte: !FIREBASE };
const ecouteurs = [];
export const surChangement = f => ecouteurs.push(f);
const prevenir = () => ecouteurs.forEach(f => { try { f() } catch (e) { console.error(e) } });

let fb = null, auth = null, db = null, abonnements = [];
const trier = () => store.eleves.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
const nouvelId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

// ---------- Mode local ----------
function chargerLocal() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(CLE_LOCALE)) } catch (e) { }
  store.eleves = (d && Array.isArray(d.eleves)) ? d.eleves : [];
  store.pin = d && d.pin || null;
  store.eleves.forEach(e => { e.seances = e.seances || []; e.scores = e.scores || {}; e.niveau = e.niveau || 0 });
  trier();
}
function sauverLocal() {
  try { localStorage.setItem(CLE_LOCALE, JSON.stringify({ eleves: store.eleves, pin: store.pin })) } catch (e) { }
  prevenir();
}

// ---------- Démarrage ----------
export async function demarrer() {
  if (!FIREBASE) { chargerLocal(); return { connecte: true } }
  fb = await import('../vendor/firebase.js');
  const app = fb.initializeApp(FIREBASE);
  auth = fb.getAuth(app);
  db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  return new Promise(res => {
    let premier = true;
    fb.onAuthStateChanged(auth, u => {
      abonnements.forEach(f => f()); abonnements = [];
      store.eleves = []; store.pin = null; store.connecte = !!u;
      if (u) abonner();
      if (premier) { premier = false; res({ connecte: !!u }) } else prevenir();
    });
  });
}
const refClasse = () => fb.doc(db, 'classes', CLASSE);
const refEleves = () => fb.collection(db, 'classes', CLASSE, 'eleves');
const refEleve = id => fb.doc(db, 'classes', CLASSE, 'eleves', id);
function abonner() {
  abonnements.push(fb.onSnapshot(refEleves(), snap => {
    store.eleves = snap.docs.map(d => ({ id: d.id, niveau: 0, scores: {}, seances: [], ...d.data() }));
    trier(); prevenir();
  }, err => console.error('élèves', err)));
  abonnements.push(fb.onSnapshot(refClasse(), snap => {
    store.pin = snap.exists() ? (snap.data().pin || null) : null; prevenir();
  }, err => console.error('classe', err)));
}

export async function connecter(email, mdp) { await fb.signInWithEmailAndPassword(auth, email, mdp) }
export async function deconnecter() { if (auth) await fb.signOut(auth) }
// Vérifie le mot de passe du compte de la classe (pour « Code oublié »).
export async function verifierMotDePasse(mdp) {
  const u = auth.currentUser; if (!u) return false;
  try { await fb.reauthenticateWithCredential(u, fb.EmailAuthProvider.credential(u.email, mdp)); return true } catch (e) { return false }
}

// ---------- Opérations ----------
const erreur = e => console.error('enregistrement', e);
export function ajouterEleve(nom) {
  const e = { nom, niveau: 0, scores: {}, seances: [], cree: Date.now() };
  if (!FIREBASE) { store.eleves.push({ id: nouvelId(), ...e }); trier(); return sauverLocal() }
  fb.addDoc(refEleves(), e).catch(erreur);
}
// Ajoute une séance, et met à jour l'étape et les scores si besoin.
export function enregistrerSeance(el, seance, niveau, scores) {
  if (!FIREBASE) { el.seances.push(seance); el.niveau = niveau; el.scores = scores; return sauverLocal() }
  fb.updateDoc(refEleve(el.id), { seances: fb.arrayUnion(seance), niveau, scores }).catch(erreur);
}
export function retirerEleve(el) {
  if (!FIREBASE) { store.eleves = store.eleves.filter(x => x.id !== el.id); return sauverLocal() }
  fb.deleteDoc(refEleve(el.id)).catch(erreur);
}
export function definirPin(pin) {
  if (!FIREBASE) { store.pin = pin; return sauverLocal() }
  store.pin = pin; prevenir();
  fb.setDoc(refClasse(), { pin }, { merge: true }).catch(erreur);
}
