// Lire pas à pas : appli de la classe.
import { NIV, DIT } from './contenu.js';
import { FIREBASE, EMAIL_CLASSE } from './config.js';
import * as D from './donnees.js';
import { store } from './donnees.js';
import { parler, dire, arreterVoix } from './voix.js';
import * as M from './micro.js';

const VOY = 'aeiouyéèêàâ';
const SON = { a: 'a', i: 'i', o: 'o', u: 'u', 'é': 'é', e: 'e' };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const melange = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
const prendre = (a, n) => melange(a).slice(0, n);
const CLE_ACTIF = 'lpap-eleve-actif';
let actifId = localStorage.getItem(CLE_ACTIF);
let vueCourante = '';
const eleve = () => store.eleves.find(e => e.id === actifId) || null;
const choisirEleve = id => { actifId = id; if (id) localStorage.setItem(CLE_ACTIF, id); else localStorage.removeItem(CLE_ACTIF) };

// ---------- Affichage des mots : voyelles en rouge, consonnes en bleu, e final muet en gris ----------
function mot(w) {
  const m = w.match(/^([A-Za-zÀ-ÿ]+)(.*)$/); if (!m) return esc(w);
  const s = m[1]; let h = '';
  for (let i = 0; i < s.length; i++) { const lo = s[i].toLowerCase(); let c = VOY.includes(lo) ? 'v' : 'c'; if (lo === 'e' && i === s.length - 1 && s.length >= 3) c = 'muet'; h += `<span class="${c}">${esc(s[i])}</span>` }
  return h + esc(m[2]);
}
const texte = t => t.split(/([A-Za-zÀ-ÿ]+)/).map((x, i) => i % 2 ? mot(x) : esc(x)).join('');

function vue(n) {
  for (const v of ['connexion', 'eleves', 'code', 'suivi', 'test', 'chemin', 'intro', 'exo', 'fin']) $('v-' + v).hidden = v !== n;
  vueCourante = n;
  const e = eleve();
  $('qui').innerHTML = e && ['chemin', 'intro', 'exo', 'fin'].includes(n) ? `<span>${esc(e.nom)}</span><button class="petit" id="changer">Changer d'élève</button>` : '';
  const b = $('changer'); if (b) b.onclick = () => { arreter(); choisirEleve(null); eleves() };
  if (n === 'chemin') chemin();
  window.scrollTo(0, 0);
}

// ---------- Élèves ----------
function eleves() {
  $('liste').innerHTML = store.eleves.length ? store.eleves.map(e => `<button class="eleve" data-id="${esc(e.id)}"><b>${esc(e.nom)}</b><span class="seg">${NIV.map((_, j) => `<i class="${j < e.niveau ? 'f' : ''}"></i>`).join('')}</span><span>${e.niveau >= NIV.length ? 'Bilan réussi' : 'En cours : ' + esc(NIV[Math.min(e.niveau, NIV.length - 1)].nom.replace('La lettre ', ''))}</span></button>`).join('')
    : '<p>Aucun élève pour l\'instant. Ajoutez les prénoms ci-dessous.</p>';
  $('liste').querySelectorAll('.eleve').forEach(b => b.onclick = () => { choisirEleve(b.dataset.id); vue('chemin') });
  $('n-mode').textContent = store.mode === 'local' ? 'Mode local : les progrès sont gardés sur cette tablette seulement.' : 'Suivi partagé entre les tablettes de la classe.';
  vue('eleves'); afficherPrep();
}
$('ajout').addEventListener('submit', ev => { ev.preventDefault(); const n = $('nom').value.trim(); if (!n) return; D.ajouterEleve(n); $('nom').value = '' });

// Préparation du micro de la tablette (téléchargement unique du modèle).
function afficherPrep() {
  const p = $('prep'), v = M.vosk; p.hidden = false; p.className = 'prep';
  if (v.etat === 'pret') { p.className = 'prep pret'; p.textContent = '✓ Micro de la tablette prêt (marche aussi sans internet).' }
  else if (v.etat === 'chargement') p.innerHTML = `<span>Préparation du micro de la tablette (une seule fois) : ${v.progres} %</span><span class="jauge"><i style="width:${v.progres}%"></i></span>`;
  else if (v.etat === 'erreur') { p.innerHTML = '<span>Le micro de la tablette n\'a pas pu se préparer.</span><button class="petit" id="b-prep">Réessayer</button>'; $('b-prep').onclick = () => { M.vosk.etat = 'absent'; M.preparerVosk() } }
  else p.hidden = true;
}
M.surEtatVosk(() => { if (vueCourante === 'eleves') afficherPrep() });

// ---------- Chemin ----------
const CADENAS = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
function chemin() {
  const e = eleve(); if (!e) return eleves();
  $('t-chemin').textContent = (/^[aeiouyéèêàâîôûAEIOUYÉÈÊÀÂÎÔÛhH]/.test(e.nom) ? `Le chemin d'${e.nom}` : `Le chemin de ${e.nom}`);
  $('chemin').innerHTML = NIV.map((n, i) => {
    const fait = i < e.niveau, ouvert = i <= e.niveau;
    const etat = fait ? `Réussi${e.scores[n.id] ? ' · ' + e.scores[n.id] : ''}` : ouvert ? 'À faire' : 'Verrouillé';
    return `<li><button class="st ${n.voy ? 'voy' : ''} ${n.bil ? 'bil' : ''}" data-i="${i}" ${ouvert ? '' : 'disabled'}><span class="rond">${esc(n.lettre)}</span>${fait ? '<span class="badge">✓</span>' : ouvert ? '' : `<span class="badge">${CADENAS}</span>`}<span class="nom">${esc(n.nom)}</span><span class="etat">${esc(etat)}</span></button></li>`
  }).join('');
  $('chemin').querySelectorAll('.st').forEach(b => b.onclick = () => intro(+b.dataset.i));
}

let niv = 0;
function intro(i) {
  niv = i; const n = NIV[i], g = $('grande');
  g.className = 'grande' + (n.voy ? ' voy' : '') + (n.bil ? ' bil' : '');
  $('i-titre').textContent = n.nom;
  if (n.voy) {
    g.textContent = 'a'; g.onclick = () => parler('a');
    $('i-texte').textContent = "Touche chaque voyelle pour entendre son son. Ensuite, écoute un son et trouve la bonne lettre, 10 fois.";
    $('i-ex').innerHTML = Object.keys(SON).map(v => `<button class="tuile v" data-s="${SON[v]}">${v}</button>`).join('');
  } else if (n.bil) {
    g.textContent = '★'; g.onclick = () => dire('Bravo, voici le bilan.');
    $('i-texte').textContent = `Le bilan mélange ${n.lettres} : 10 syllabes, 10 mots, puis 6 petites phrases avec une question. Il faut 8 bonnes lectures sur 10 dans chaque partie.`;
    $('i-ex').innerHTML = n.syl.slice(0, 3).map(s => `<button class="tuile" data-s="${s}">${mot(s)}</button>`).join('');
  } else {
    g.textContent = n.lettre; g.onclick = () => parler(n.son);
    $('i-texte').textContent = (n.occ ? `Touche la lettre pour entendre son son. Ce son est court, on ne peut pas le faire durer. ` : `Touche la lettre pour entendre son son : « ${n.lettre}${n.lettre}${n.lettre} ». `) + (n.note ? n.note + ' ' : '') + `Puis lis 10 syllabes et mots. Avec 8 bonnes lectures, la lettre suivante s'ouvre.`;
    $('i-ex').innerHTML = n.syl.slice(0, 5).map(s => `<button class="tuile" data-s="${s}">${mot(s)}</button>`).join('');
  }
  $('i-ex').querySelectorAll('.tuile').forEach(b => b.onclick = () => parler(b.dataset.s));
  vue('intro');
}
$('go').onclick = () => demarrerExo();
$('refaire').onclick = () => demarrerExo();

// ---------- Exercices ----------
let items = [], k = 0, res = [];
function demarrerExo() {
  const n = NIV[niv];
  if (n.voy) { const vs = Object.keys(SON); items = Array.from({ length: 10 }, () => { const r = vs[Math.floor(Math.random() * vs.length)]; return { type: 'ecoute', rep: r, choix: melange([r, ...prendre(vs.filter(x => x !== r), 2)]) } }) }
  else if (n.bil) { items = [...melange(n.syl).map(t => ({ type: 'lire', t, part: 0, g: 'syl' })), ...melange(n.mots).map(t => ({ type: 'lire', t, part: 1, g: 'mot' })), ...melange(n.phr).map(p => ({ type: 'lire', t: p[0], q: p[1], rep: p[2][0], choix: melange(p[2]), part: 2, g: 'phr' }))] }
  else items = [...prendre(n.syl, n.n[0]).map(t => ({ type: 'lire', t, g: 'syl' })), ...prendre(n.mots, n.n[1]).map(t => ({ type: 'lire', t, g: 'mot' })), ...prendre(n.phr, n.n[2]).map(t => ({ type: 'lire', t, g: 'phr' }))];
  k = 0; res = []; vue('exo'); montrer();
}
function points() { $('points').innerHTML = items.map((_, i) => `<i class="${i < res.length ? (res[i] ? 'o' : 'k') : i === k ? 'cur' : ''}"></i>`).join('') }

const MICRO = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
let essais = 0, session = null, auto = null, jeton = 0;

// Quel micro utiliser pour cette lecture ? (1er essai et 2e essai peuvent différer)
function moteurPour(it, essai) {
  const enLigne = navigator.onLine && M.chromeDispo;
  const voskOk = M.vosk.etat === 'pret';
  if (it.g === 'syl') {
    const g = voskOk && M.grammaireSyllabe(it.t);
    if (g && (essai === 0 || !enLigne)) return { moteur: 'vosk', g };
    if (enLigne) return { moteur: 'chrome' };
    return g ? { moteur: 'vosk', g } : null;
  }
  if (enLigne) return { moteur: 'chrome' };
  if (!voskOk) return null;
  if (it.g === 'mot') { const g = M.grammaireMot(it.t, NIV[niv].mots || []); return g ? { moteur: 'vosk', g } : null }
  return { moteur: 'vosk', g: null };
}
function microDispo(it) { return !!moteurPour(it, 0) }

function montrer() {
  points(); const it = items[k], c = $('carte'), a = $('actions'); c.className = 'carte';
  if (it.type === 'ecoute') {
    $('consigne').textContent = 'Écoute, puis touche la bonne lettre.';
    c.innerHTML = '<button class="ecouter" id="re">Réécouter le son</button>'; $('re').onclick = () => parler(SON[it.rep]);
    a.innerHTML = it.choix.map(x => `<button class="choix" data-x="${x}">${x}</button>`).join('');
    a.querySelectorAll('.choix').forEach(b => b.onclick = () => noter(b.dataset.x === it.rep));
    parler(SON[it.rep]); return;
  }
  $('consigne').textContent = { syl: 'Lis la syllabe.', mot: 'Lis le mot.', phr: 'Lis la phrase.' }[it.g];
  c.innerHTML = `<div class="lu ${it.g === 'phr' ? 'phr' : ''}">${texte(it.t)}</div><button class="ecouter" id="re">Écouter le modèle</button>`;
  $('re').onclick = () => parler(it.t);
  essais = 0;
  a.innerHTML = (microDispo(it) ? `<button class="gros micro" id="micro">${MICRO}<span>Je lis au micro</span></button><p class="entendu" id="entendu" aria-live="polite"></p>` : '<p class="entendu">Le micro n\'est pas disponible pour l\'instant : l\'adulte valide la lecture.</p>') +
    '<div class="adulte"><span>Validation de l\'adulte :</span><button class="petitbtn ok" id="bien">Bien lu</button><button class="petitbtn ko" id="pas">À revoir</button></div>';
  $('bien').onclick = () => { arreter(); lu(true) }; $('pas').onclick = () => { arreter(); lu(false) };
  if ($('micro')) $('micro').onclick = ecouterLecture;
}

function montrerEntendu(t) { const m = $('entendu'); if (m) m.textContent = t ? 'J\'ai entendu : « ' + t + ' »' : '' }
function etatMicro(on, duree) {
  const c = $('carte'), b = $('micro'), m = $('entendu'); if (!c || !b) return;
  c.classList.toggle('ecoute', on); b.classList.toggle('actif', on);
  b.innerHTML = MICRO + '<span>' + (on ? 'Lis maintenant !' : (essais ? 'Je relis au micro' : 'Je lis au micro')) + '</span>';
  const j = $('jauge'); if (j) j.remove();
  if (on) {
    c.insertAdjacentHTML('beforeend', '<div class="jauge" id="jauge"><i></i></div>'); const i = $('jauge').firstChild;
    requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transitionDuration = duree + 'ms'; i.style.width = '0%' }));
    if (m) m.innerHTML = '<b class="go">À toi ! Lis à voix haute.</b>';
  }
}
function arreter() {
  clearTimeout(auto); auto = null; jeton++;
  if (session) { try { session.arreter() } catch (e) { } session = null }
  etatMicro(false);
}

// Une lecture au micro : on écoute, on compare à ce qui est attendu, 2 essais.
function ecouterLecture() {
  if (session) return;
  const it = items[k], choix = moteurPour(it, essais); if (!choix) return;
  const duree = it.g === 'phr' ? 9000 : 5500, monJeton = ++jeton;
  arreterVoix();
  const m0 = $('entendu'); if (m0) m0.innerHTML = '<b>Le micro s\'allume…</b>';
  let reussi = false;
  const verifier = (textes) => {
    if (monJeton !== jeton || reussi) return;
    const vus = choix.g ? textes.map(t => decoder(t, choix.g)) : textes;
    montrerEntendu((vus[0] || '').trim());
    if (correspondAlgo(it, textes, choix)) { reussi = true; s.arreter() }
  };
  const s = session = M.ecouter({
    moteur: choix.moteur, grammaire: choix.g ? choix.g.mots : null, duree,
    onPret: () => { if (monJeton === jeton) etatMicro(true, duree) },
    onEntendu: (t) => verifier(t),
  });
  s.fin.then(textes => {
    if (monJeton !== jeton) return;
    session = null; etatMicro(false);
    if (textes === null) { const m = $('entendu'); if (m) m.textContent = "Le micro n'a pas pu s'allumer : l'adulte valide la lecture."; return }
    const ok = reussi || correspondAlgo(it, textes, choix);
    const entendu = (choix.g ? textes.map(t => decoder(t, choix.g)) : textes)[0] || '';
    resultat(ok, entendu.trim());
  });
}
// Les mots reconnus par la tablette sont des orthographes (« mie ») : on les ramène à la syllabe (« mi »).
function decoder(t, g) { return t.split(/\s+/).filter(w => w && w !== '[unk]').map(w => g.proprio[w] || w).join(' ') }
function correspondAlgo(it, textes, choix) {
  if (choix.g) return textes.some(t => t.split(/\s+/).some(w => choix.g.proprio[w] === (it.g === 'mot' ? it.t.toLowerCase() : it.t)));
  return textes.some(t => correspond(it, t));
}
function resultat(ok, entendu) {
  const m = $('entendu');
  if (ok) { if (m) m.innerHTML = '<b class="go">Bravo, c\'est bien lu !</b>'; dire('Bravo !'); auto = setTimeout(() => lu(true), 600); return }
  essais++; if (!m) return;
  // Après 2 essais : 6 secondes pour que l'adulte corrige avec « Bien lu » si le micro s'est trompé.
  if (essais >= 2) {
    m.textContent = (entendu ? 'J\'ai entendu « ' + entendu + ' ». ' : '') + 'On le revoit plus tard.';
    const bb = $('bien'); if (bb) bb.classList.add('attente');
    const mb = $('micro'); if (mb) mb.hidden = true;
    const ad = document.querySelector('.adulte span'); if (ad) ad.textContent = 'Le micro s\'est trompé ? Touchez :';
    clearTimeout(auto); auto = setTimeout(() => { auto = null; lu(false) }, 6000); return;
  }
  m.innerHTML = '<b class="stop">Le micro est arrêté.</b> ' + esc((entendu ? 'J\'ai entendu « ' + entendu + ' ». ' : 'Je n\'ai rien entendu. ') + 'Tu as encore une chance !');
}

// Clé phonétique simple du français : deux écritures qui se prononcent pareil donnent la même clé.
function phon(w) {
  w = w.toLowerCase().normalize('NFC').replace(/[^a-zàâäéèêëîïôöûüùçœ]/g, '');
  w = w.replace(/^([a-zç]{1,2})es$/, '$1é').replace(/œu|eu/g, 'ø').replace(/eau|au|[ôö]/g, 'o').replace(/ou/g, 'w').replace(/(er|ez|et)$/, 'é').replace(/ai|ei|[èêë]/g, 'é')
    .replace(/qu|ck|k/g, 'K').replace(/c(?=[eéiy])/g, 's').replace(/c/g, 'K').replace(/ç/g, 's').replace(/g(?=[eéiy])/g, 'j').replace(/gu(?=[eéiy])/g, 'g')
    .replace(/ph/g, 'f').replace(/h/g, '').replace(/y/g, 'i').replace(/[àâä]/g, 'a').replace(/[îï]/g, 'i').replace(/[ûüù]/g, 'u')
    .replace(/([aeiouéøw])s(?=[aeiouéøw])/g, '$1z').replace(/(.)\1+/g, '$1');
  if (w.length > 2) w = w.replace(/e$/, ''); if (w.length > 2) w = w.replace(/[stxdp]$/, ''); return w;
}
const mots = t => t.split(/[^A-Za-zÀ-ÿœ]+/).filter(Boolean);
function correspond(it, heard) {
  if (!it || !heard || !heard.trim()) return false;
  const h = mots(heard).map(phon), tout = h.join('');
  if (it.g === 'phr') { const cible = mots(it.t).map(phon); const ok = cible.filter(c => h.includes(c)).length; return ok / cible.length >= 0.8 }
  const cles = new Set([phon(it.t)]); if (DIT[it.t]) cles.add(phon(DIT[it.t]));
  if (h.some(x => cles.has(x)) || cles.has(tout)) return true;
  // Syllabe seule : la reconnaissance en fait souvent un mot (« mi » → « ami »). On accepte si la syllabe s'y entend.
  if (it.g === 'syl' && [...cles].some(c => h.some(x => x.includes(c)) || tout.includes(c))) return true;
  // Tolérance d'un son pour les mots de 3 sons ou plus.
  const proche = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) };
  return [...cles].some(c => c.length >= 3 && (h.some(x => proche(c, x)) || proche(c, tout)));
}

function lu(b) {
  arreter();
  const it = items[k]; if (!it.q) return noter(b);
  it.lu = b;
  $('consigne').textContent = 'Question : ' + it.q; dire(it.q);
  const a = $('actions'); a.innerHTML = it.choix.map(x => `<button class="choix mot" data-x="${esc(x)}">${texte(x)}</button>`).join('');
  a.querySelectorAll('.choix').forEach(bt => bt.onclick = () => { const ok = bt.dataset.x === it.rep; it.comp = ok; res.push(it.lu && ok); points(); a.querySelectorAll('.choix').forEach(x => x.disabled = true); $('carte').className = 'carte ' + (ok ? 'bien' : 'pas'); dire(ok ? 'Oui, bravo !' : 'Non, c\'est ' + it.rep); setTimeout(suivant, 1400) });
}
function noter(b) { res.push(b); $('carte').className = 'carte ' + (b ? 'bien' : 'pas'); points(); setTimeout(suivant, 650) }
function suivant() { arreter(); k++; if (k < items.length) montrer(); else fin() }
function fin() {
  const n = NIV[niv], e = eleve(), bons = res.filter(Boolean).length; let ok, txt;
  if (n.bil) {
    const parts = [0, 1, 2].map(p => { const r = res.filter((_, i) => items[i].part === p); return [r.filter(Boolean).length, r.length] });
    ok = parts.every(([b, t]) => b >= Math.ceil(t * .8));
    txt = `Syllabes ${parts[0][0]}/${parts[0][1]}, mots ${parts[1][0]}/${parts[1][1]}, phrases ${parts[2][0]}/${parts[2][1]} (une phrase compte si elle est bien lue et la question réussie ; questions réussies : ${items.filter(it => it.q && it.comp).length}/${items.filter(it => it.q).length}).` + (ok ? ` Les lettres ${n.lettres} sont acquises.` : ' Il faut 8 sur 10 dans chaque partie. On réessaie bientôt !');
  } else { ok = bons >= 8; txt = ok ? (niv + 1 < NIV.length ? `La suite est ouverte : ${NIV[niv + 1].nom}.` : '') : 'Il faut 8 bonnes lectures sur 10. On s\'entraîne encore un peu !' }
  const sc = `${bons}/${res.length}`;
  if (e) {
    const seance = { d: new Date().toISOString(), n: n.id, s: sc, ok, r: items.filter((_, i) => !res[i]).map(it => it.type === 'ecoute' ? it.rep : it.t) };
    let niveau = e.niveau; const scores = { ...e.scores };
    if (ok) { niveau = Math.max(e.niveau, niv + 1); const old = scores[n.id]; if (!old || parseInt(old) < bons) scores[n.id] = sc }
    D.enregistrerSeance(e, seance, niveau, scores);
  }
  $('f-score').textContent = sc; $('f-score').className = 'score' + (ok ? '' : ' rate');
  $('f-titre').textContent = ok ? (n.bil ? 'Bilan réussi, bravo !' : 'Bravo, c\'est réussi !') : 'Presque !';
  $('f-texte').textContent = txt; dire(ok ? 'Bravo !' : 'Presque !'); vue('fin');
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { arreter(); arreterVoix(); if (b.dataset.go === 'eleves') eleves(); else vue(b.dataset.go) }));

// ---------- Espace enseignant ----------
const nomNiv = id => (NIV.find(n => n.id === id) || { nom: id }).nom;
const etape = e => e.niveau >= NIV.length ? 'Bilan réussi' : NIV[e.niveau].nom;
const dateFr = d => { try { return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) } catch (x) { return String(d).slice(0, 10) } };
function aRevoir(e, max) { const c = {}; e.seances.forEach(s => (s.r || []).forEach(t => c[t] = (c[t] || 0) + 1)); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, max).map(([t, n]) => n > 1 ? `${t} (${n} fois)` : t) }
async function hacher(code, sel) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sel + ':' + code));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
let enseignant = false;
$('b-suivi').onclick = () => {
  $('l-code').textContent = store.pin ? 'Code enseignant' : 'Choisissez un code enseignant (4 à 8 chiffres). Les élèves ne doivent pas le connaître.' + (store.mode === 'enligne' ? ' Il servira sur toutes les tablettes.' : '');
  $('code').value = ''; $('m-code').textContent = ''; $('b-oubli').hidden = !store.pin; $('f-oubli').hidden = true; vue('code'); setTimeout(() => $('code').focus(), 50);
};
$('f-code').addEventListener('submit', async ev => {
  ev.preventDefault(); const c = $('code').value.trim();
  if (!store.pin) {
    if (!/^[0-9]{4,8}$/.test(c)) { $('m-code').textContent = 'Le code doit avoir 4 à 8 chiffres.'; return }
    const sel = Math.random().toString(36).slice(2); D.definirPin({ sel, h: await hacher(c, sel) }); ouvrirSuivi();
  } else if (await hacher(c, store.pin.sel) === store.pin.h) ouvrirSuivi();
  else { $('m-code').textContent = 'Code incorrect.'; $('code').value = '' }
});
// Code oublié : en ligne, on redemande le mot de passe du compte de la classe ; en local, une multiplication.
let oubliRep = 0;
$('b-oubli').onclick = () => {
  if (store.mode === 'enligne') {
    $('t-oubli').innerHTML = '<strong>Effacer le code enseignant</strong><br>Les progrès des élèves ne seront pas effacés. Vous choisirez ensuite un nouveau code.';
    $('l-calc').textContent = 'Mot de passe du compte de la classe'; $('calc').type = 'password'; $('calc').inputMode = 'text';
  } else {
    const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4); oubliRep = a * b;
    $('t-oubli').innerHTML = '<strong>Effacer le code enseignant de cette tablette</strong><br>Les progrès des élèves ne seront pas effacés. Vous choisirez ensuite un nouveau code.';
    $('l-calc').textContent = `Pour confirmer, écrivez le résultat de ${a} × ${b}`; $('calc').type = 'text'; $('calc').inputMode = 'numeric';
  }
  $('calc').value = ''; $('m-oubli').textContent = ''; $('f-oubli').hidden = false; $('b-oubli').hidden = true; setTimeout(() => $('calc').focus(), 50);
};
$('b-annul').onclick = () => { $('f-oubli').hidden = true; $('b-oubli').hidden = !store.pin };
$('f-oubli').addEventListener('submit', async ev => {
  ev.preventDefault(); const v = $('calc').value.trim();
  const bon = store.mode === 'enligne' ? await D.verifierMotDePasse(v) : parseInt(v, 10) === oubliRep;
  if (!bon) { $('m-oubli').textContent = store.mode === 'enligne' ? 'Mot de passe incorrect.' : 'Ce n\'est pas le bon résultat.'; $('calc').value = ''; return }
  D.definirPin(null); $('f-oubli').hidden = true; $('b-oubli').hidden = true; $('code').value = '';
  $('l-code').textContent = 'Code effacé. Choisissez un nouveau code enseignant (4 à 8 chiffres).'; $('m-code').textContent = ''; setTimeout(() => $('code').focus(), 50);
});
function ouvrirSuivi() { enseignant = true; choisirEleve(null); $('m-pdf').textContent = ''; $('b-deco').hidden = store.mode !== 'enligne'; tableSuivi(); vue('suivi') }
function tableSuivi() {
  $('t-suivi').innerHTML = store.eleves.map(e => {
    const last = e.seances[e.seances.length - 1];
    const options = NIV.map((n, i) => `<option value="${i}" ${i === e.niveau ? 'selected' : ''}>${esc(n.nom)}</option>`).join('') + `<option value="${NIV.length}" ${e.niveau >= NIV.length ? 'selected' : ''}>Tout réussi</option>`;
    return `<tr><td><b>${esc(e.nom)}</b></td><td><select data-id="${esc(e.id)}" class="placer" aria-label="Étape de ${esc(e.nom)}">${options}</select></td><td>${e.seances.length}</td><td class="nw">${last ? esc(dateFr(last.d) + ' · ' + nomNiv(last.n) + ' ' + last.s) : 'Aucune'}</td><td>${esc(aRevoir(e, 6).join(', ') || 'Rien')}</td><td><button class="retirer" data-id="${esc(e.id)}">Retirer</button></td></tr>`
  }).join('') || '<tr><td colspan="6">Aucun élève.</td></tr>';
  // Placer un élève à une étape (par exemple si le micro s'est trompé) : l'étape choisie s'ouvre.
  $('t-suivi').querySelectorAll('.placer').forEach(s => s.onchange = () => {
    const e = store.eleves.find(x => x.id === s.dataset.id), n = +s.value; if (!e) return;
    const scores = { ...e.scores }; for (let i = 0; i < n; i++) scores[NIV[i].id] = scores[NIV[i].id] || 'validé';
    D.enregistrerSeance(e, { d: new Date().toISOString(), n: (NIV[n] || NIV[NIV.length - 1]).id, s: 'placé par l\'enseignante', ok: true, r: [] }, n, scores);
  });
  $('t-suivi').querySelectorAll('.retirer').forEach(b => b.onclick = () => {
    if (b.dataset.ok) { const e = store.eleves.find(x => x.id === b.dataset.id); if (e) D.retirerEleve(e) }
    else { b.dataset.ok = '1'; b.textContent = 'Confirmer le retrait'; b.classList.add('confirme') }
  });
}
$('b-deco').onclick = async () => { if (!confirm('Déconnecter cette tablette du suivi de la classe ?')) return; await D.deconnecter() };
$('b-pdf').onclick = () => {
  const m = $('m-pdf');
  if (!window.jspdf) { m.textContent = "Le module PDF n'a pas pu se charger."; return }
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 20; const L = 18, W = 174;
  const ligne = (t, taille = 11, gras = false, coul = [27, 34, 51]) => {
    doc.setFont('helvetica', gras ? 'bold' : 'normal'); doc.setFontSize(taille); doc.setTextColor(...coul);
    doc.splitTextToSize(t, W).forEach(l => { if (y > 280) { doc.addPage(); y = 20 } doc.text(l, L, y); y += taille * .45 });
  };
  ligne('Suivi de lecture de la classe', 20, true); y += 2;
  ligne('Rapport du ' + new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' - ' + store.eleves.length + ' élèves', 11, false, [90, 98, 114]); y += 6;
  store.eleves.forEach(e => {
    if (y > 250) { doc.addPage(); y = 20 }
    doc.setDrawColor(31, 79, 214); doc.setLineWidth(.6); doc.line(L, y - 4, L + W, y - 4); y += 2;
    ligne(e.nom, 15, true, [31, 79, 214]);
    ligne('Étape actuelle : ' + etape(e) + '   ·   Séances : ' + e.seances.length);
    const ok = NIV.filter(n => e.scores[n.id]).map(n => n.nom.replace('La lettre ', '') + ' ' + e.scores[n.id]);
    ligne('Étapes réussies : ' + (ok.join(', ') || 'aucune pour l\'instant'));
    ligne('À retravailler : ' + (aRevoir(e, 10).join(', ') || 'rien'), 11, false, [176, 80, 0]); y += 1;
    e.seances.slice(-8).reverse().forEach(s => ligne('   ' + dateFr(s.d) + '  -  ' + nomNiv(s.n) + '  -  ' + s.s + (s.ok ? '  réussi' : '  à refaire') + ((s.r || []).length ? '  (ratés : ' + s.r.join(', ') + ')' : ''), 10, false, [60, 66, 80]));
    y += 7;
  });
  const fichier = 'suivi-lecture-' + new Date().toISOString().slice(0, 10) + '.pdf';
  doc.save(fichier); m.textContent = 'Rapport téléchargé : ' + fichier;
};

// ---------- Tester le micro (enseignante) ----------
const stats = { vosk: [0, 0], chrome: [0, 0] };
$('b-test').onclick = () => {
  $('test-niv').innerHTML = NIV.map((n, i) => n.voy ? '' : `<option value="${i}">${esc(n.nom)}</option>`).join('');
  stats.vosk = [0, 0]; stats.chrome = [0, 0]; grilleTest(); vue('test');
};
$('r-test').onclick = () => { arreter(); tableSuivi(); vue('suivi') };
$('test-niv').onchange = () => grilleTest();
function bilanTest() {
  const f = ([o, t]) => t ? `${o} sur ${t}` : 'pas encore essayé';
  $('test-bilan').textContent = `Micro de la tablette : ${f(stats.vosk)} · Chrome : ${f(stats.chrome)}` + (M.vosk.etat !== 'pret' ? ' (le micro de la tablette n\'est pas encore prêt)' : '');
}
function grilleTest() {
  const n = NIV[+$('test-niv').value], liste = [...n.syl.map(t => ({ t, g: 'syl' })), ...n.mots.slice(0, 6).map(t => ({ t, g: 'mot' }))];
  $('test-grille').innerHTML = liste.map((x, i) => `<div class="test-carte"><span class="etiquette">${x.g === 'syl' ? 'Syllabe' : 'Mot'}</span><div class="lu">${texte(x.t)}</div><div class="row"><button class="gros alt" data-i="${i}" data-m="vosk">Micro tablette</button><button class="gros alt" data-i="${i}" data-m="chrome">Chrome</button></div><p class="res" id="res-${i}"></p></div>`).join('');
  $('test-grille').querySelectorAll('button').forEach(b => b.onclick = () => testerUn(liste[+b.dataset.i], b.dataset.m, $('res-' + b.dataset.i), b));
  bilanTest();
}
function testerUn(it, moteur, sortie, bouton) {
  arreter(); arreterVoix();
  let choix;
  if (moteur === 'vosk') {
    if (M.vosk.etat !== 'pret') { sortie.textContent = 'Le micro de la tablette n\'est pas encore prêt.'; return }
    const g = it.g === 'syl' ? M.grammaireSyllabe(it.t) : M.grammaireMot(it.t, NIV[+$('test-niv').value].mots);
    if (!g) { sortie.textContent = 'La tablette ne connaît pas encore cette syllabe.'; return }
    choix = { moteur, g };
  } else {
    if (!M.chromeDispo) { sortie.textContent = 'Chrome n\'a pas de micro ici.'; return }
    choix = { moteur };
  }
  const monJeton = ++jeton, nomM = moteur === 'vosk' ? 'Tablette' : 'Chrome';
  sortie.innerHTML = 'Le micro s\'allume…';
  let reussi = false;
  const s = session = M.ecouter({
    moteur, grammaire: choix.g ? choix.g.mots : null, duree: 4500,
    onPret: () => { if (monJeton === jeton) { sortie.innerHTML = '<b class="o">Lisez maintenant</b>'; bouton.classList.add('actif') } },
    onEntendu: t => { if (monJeton === jeton && !reussi && correspondAlgo(it, t, choix)) { reussi = true; s.arreter() } },
  });
  s.fin.then(textes => {
    bouton.classList.remove('actif'); if (monJeton !== jeton) return; session = null;
    if (textes === null) { sortie.textContent = 'Le micro n\'a pas pu s\'allumer.'; return }
    const ok = reussi || correspondAlgo(it, textes, choix);
    const vu = ((choix.g ? textes.map(t => decoder(t, choix.g)) : textes)[0] || '').trim();
    stats[moteur][1]++; if (ok) stats[moteur][0]++;
    sortie.innerHTML = `${nomM} : <span class="${ok ? 'o' : 'k'}">${ok ? 'reconnu' : 'pas reconnu'}</span>` + (vu ? ` (entendu « ${esc(vu)} »)` : ' (rien entendu)');
    bilanTest();
  });
}

// ---------- Connexion de la tablette (mode en ligne) ----------
$('c-email').value = EMAIL_CLASSE || '';
$('f-connexion').addEventListener('submit', async ev => {
  ev.preventDefault(); const m = $('m-connexion'); m.textContent = 'Connexion…';
  try { await D.connecter($('c-email').value.trim(), $('c-mdp').value); $('c-mdp').value = ''; m.textContent = '' }
  catch (e) { m.textContent = navigator.onLine ? 'E-mail ou mot de passe incorrect.' : 'Pas d\'internet : il faut le wifi pour la première connexion.' }
});

// ---------- Rafraîchir l'écran quand les données changent (autre tablette, connexion…) ----------
let connecte = false;
D.surChangement(() => {
  const etaitConnecte = connecte;
  connecte = store.mode === 'local' || !!(D.store && document.body.dataset.connecte === '1');
  if (vueCourante === 'eleves') eleves();
  else if (vueCourante === 'suivi') tableSuivi();
  else if (vueCourante === 'chemin') chemin();
});

// ---------- Démarrage ----------
async function lancer() {
  const { connecte } = await D.demarrer();
  if (!connecte) { vue('connexion'); }
  else if (eleve()) vue('chemin'); else eleves();
  if (store.mode === 'enligne') {
    // Si la tablette se connecte ou se déconnecte, on change d'écran.
    D.surChangement(() => { });
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  M.preparerVosk();
}
lancer();
