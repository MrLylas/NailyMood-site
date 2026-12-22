# NailyMood — site publié

Build statique de **NailyMood**, un studio de nail art dans le navigateur :
dessinez, colorez et habillez une main en 3D, entièrement côté client.

- **Application :** https://mrlylas.github.io/NailyMood-site/
- **Source :** dépôt privé `MrLylas/NailyMood` (ce dépôt ne contient que le build)

## Installation sur iPhone / iPad

1. Ouvrir https://mrlylas.github.io/NailyMood-site/ dans **Safari**
2. **Partager → Sur l'écran d'accueil**
3. L'app s'ouvre en plein écran et fonctionne hors-ligne (modèle 3D compris)

## Mise à jour

Les mises à jour sont publiées depuis le dépôt de développement par
`npm run deploy`, qui reconstruit l'app, incrémente le cache du service worker
et pousse le résultat ici. Un appareil déjà installé récupère la nouvelle
version à sa prochaine ouverture.

## Notes techniques

- PWA : `manifest.webmanifest`, `sw.js` (cache-first, précache le shell et le
  modèle 3D), icônes 192/512/maskable + `apple-touch-icon`
- Build : Vite 6 + React 18 + Three.js ; chemins relatifs (`base: './'`) pour
  fonctionner aussi sous un sous-dossier
- Aucun backend : tout tourne dans le navigateur
