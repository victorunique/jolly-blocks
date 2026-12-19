import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const REQUIRED_FILES = [
  'index.html',
  'sw.js',
  'manifest.webmanifest',
  '_headers',
  '404.html',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'audio/music-sunny-stack.v1.wav',
  'audio/sfx-move.v1.wav',
  'audio/sfx-rotate.v1.wav',
  'audio/sfx-soft-drop.v1.wav',
  'audio/sfx-hard-drop.v1.wav',
  'audio/sfx-lock.v1.wav',
  'audio/sfx-clear-1.v1.wav',
  'audio/sfx-clear-2.v1.wav',
  'audio/sfx-clear-3.v1.wav',
  'audio/sfx-clear-4.v1.wav',
  'audio/sfx-level-up.v1.wav',
  'audio/sfx-new-best.v1.wav',
  'audio/sfx-game-over.v1.wav',
];

const missing = REQUIRED_FILES.filter((rel) => !fs.existsSync(path.join(DIST, rel)));
if (missing.length > 0) {
  console.error('Missing required dist assets:', missing);
  process.exit(1);
}

const swContent = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
const notInManifest = REQUIRED_FILES.filter(
  (rel) => rel !== 'sw.js' && rel !== '_headers' && rel !== '404.html' && !swContent.includes(rel),
);
if (notInManifest.length > 0) {
  console.error('Assets missing from SW precache manifest:', notInManifest);
  process.exit(1);
}

console.log(`Asset check passed: all ${REQUIRED_FILES.length} required files present and precached.`);
