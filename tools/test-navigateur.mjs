// Vérifie dans un vrai Chrome que le micro de la tablette (Vosk) se prépare et reconnaît une syllabe.
// Usage : node tools/test-navigateur.mjs URL FICHIER_WAV SYLLABE
import { chromium } from 'playwright-core';
const [url, wav, syl] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] });
const p = await b.newPage();
p.on('pageerror', e => console.log('Erreur de page :', e.message));
await p.goto(url);
const etat = await p.evaluate(async () => { const M = await import('./js/micro.js'); await M.preparerVosk(); return M.vosk.etat + ' ' + (M.vosk.erreur || '') });
console.log('Micro de la tablette :', etat);
const r = await p.evaluate(async (syl) => {
  const M = await import('./js/micro.js'); const g = M.grammaireSyllabe(syl); if (!g) return 'pas de grammaire';
  const s = M.ecouter({ moteur: 'vosk', grammaire: g.mots, duree: 4000 }); const t = await s.fin;
  return JSON.stringify((t || []).map(x => x.split(' ').map(w => g.proprio[w] || w).join(' ')));
}, syl);
console.log(`Syllabe « ${syl} » entendue comme :`, r);
await b.close();
