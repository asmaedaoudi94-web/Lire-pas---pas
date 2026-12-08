# Lire pas à pas

Appli web pour apprendre à lire, pas à pas : voyelles, puis f, l, m, r, s, v, z, puis p, t, c, b, d, g.
Les sons et les syllabes sont enregistrés par l'enseignante. L'enfant lit au micro, l'appli vérifie,
et une lettre s'ouvre après 8 bonnes lectures sur 10. Un bilan arrive après chaque groupe de 3 consonnes.

- `site/` : l'appli (ouverte dans Chrome sur les tablettes, installable sur l'écran d'accueil).
- `site/js/contenu.js` : syllabes, mots et phrases.
- `site/js/config.js` : réglages Firebase (suivi commun des élèves).
- `tools/` : préparation du modèle de reconnaissance vocale et test sur les syllabes enregistrées.

La publication est automatique (GitHub Pages) à chaque modification de la branche `main`.

Reconnaissance vocale : [Vosk](https://alphacephei.com/vosk/) (modèle `vosk-model-small-fr-0.22`, licence Apache 2.0)
dans la tablette pour les syllabes, et la reconnaissance vocale de Chrome pour les mots et les phrases.
