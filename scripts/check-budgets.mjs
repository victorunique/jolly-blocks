import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST = path.resolve('dist');
const MAX_INITIAL_GZIP_BYTES = 250 * 1024;
const MAX_PRECACHE_BYTES = 3 * 1024 * 1024;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const indexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const initialRefs = new Set();
for (const match of indexHtml.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)) {
  initialRefs.add(match[1].slice(1));
}

let initialGzipBytes = 0;
for (const rel of initialRefs) {
  const data = fs.readFileSync(path.join(DIST, rel));
  initialGzipBytes += zlib.gzipSync(data, { level: 9 }).length;
}

const allFiles = walk(DIST);
let totalPrecacheBytes = 0;
for (const file of allFiles) {
  const rel = path.relative(DIST, file);
  if (rel === '_headers' || rel === '404.html' || rel === 'sw.js') continue;
  const data = fs.readFileSync(file);
  const isText = /\.(html|js|css|svg|webmanifest|json)$/i.test(rel);
  totalPrecacheBytes += isText ? zlib.gzipSync(data, { level: 9 }).length : data.length;
}

const initialKiB = (initialGzipBytes / 1024).toFixed(1);
const precacheMiB = (totalPrecacheBytes / (1024 * 1024)).toFixed(2);
console.log(`Budget report: initial JS+CSS gzip = ${initialKiB} KiB (limit 250 KiB), precache = ${precacheMiB} MiB (limit 3.00 MiB)`);

if (initialGzipBytes > MAX_INITIAL_GZIP_BYTES) {
  console.error(`Initial bundle exceeds 250 KiB gzip budget (${initialKiB} KiB).`);
  process.exit(1);
}
if (totalPrecacheBytes > MAX_PRECACHE_BYTES) {
  console.error(`Precache exceeds 3 MiB budget (${precacheMiB} MiB).`);
  process.exit(1);
}
