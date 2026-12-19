import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ICONS_DIR = path.resolve('public/icons');
const AUDIO_DIR = path.resolve('public/audio');

fs.mkdirSync(ICONS_DIR, { recursive: true });
fs.mkdirSync(AUDIO_DIR, { recursive: true });

// ---- Minimal CRC32 + PNG Encoder (zero external deps) ----
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function roundedBoxSdf(px, py, cx, cy, halfW, halfH, r) {
  const qx = Math.abs(px - cx) - (halfW - r);
  const qy = Math.abs(py - cy) - (halfH - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function renderIcon(size, maskable) {
  const buf = Buffer.alloc(size * size * 4);
  const bg = [255, 245, 231, 255]; // #FFF5E7
  const fill = [255, 208, 90, 255]; // #FFD05A
  const hi = [255, 232, 165, 255];
  const ink = [56, 44, 80, 255]; // #382C50
  const scale = maskable ? 0.62 : 0.78;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const half = size * scale * 0.5;
  const r = half * 0.34;
  const stroke = Math.max(4, size * 0.045);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let col = bg;
      const d = roundedBoxSdf(x + 0.5, y + 0.5, cx, cy, half, half, r);
      if (d <= stroke * 0.5 && d >= -stroke * 0.5) {
        col = ink;
      } else if (d < -stroke * 0.5) {
        col = y < cy - half * 0.48 ? hi : fill;
      }
      // Eyes
      const eyeY = cy - half * 0.1;
      const eyeOff = half * 0.32;
      const eyeR = half * 0.11;
      if (Math.hypot(x - (cx - eyeOff), y - eyeY) <= eyeR || Math.hypot(x - (cx + eyeOff), y - eyeY) <= eyeR) {
        col = ink;
      }
      // Smile arc
      const sx = x - cx;
      const sy = y - (cy + half * 0.12);
      const smileR = half * 0.28;
      const dist = Math.hypot(sx, sy);
      if (sy > 0 && Math.abs(dist - smileR) <= stroke * 0.42 && Math.abs(sx) <= smileR * 0.88) {
        col = ink;
      }
      const idx = (y * size + x) * 4;
      buf[idx] = col[0];
      buf[idx + 1] = col[1];
      buf[idx + 2] = col[2];
      buf[idx + 3] = col[3];
    }
  }
  return encodePng(size, size, buf);
}

fs.writeFileSync(path.join(ICONS_DIR, 'icon-192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(ICONS_DIR, 'icon-512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(ICONS_DIR, 'maskable-512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(ICONS_DIR, 'apple-touch-icon.png'), renderIcon(180, false));

// ---- Original Procedural Web Audio WAV Generator ----
const SAMPLE_RATE = 16000;

function writeWav(filename, samples) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(AUDIO_DIR, filename), buf);
}

function midiToHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function addMarimbaNote(buf, startSec, durationSec, midi, gain) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durationSec * SAMPLE_RATE);
  const freq = midiToHz(midi);
  for (let i = 0; i < len && startIdx + i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.008);
    const decay = Math.exp(-t * 7.5);
    const tone = Math.sin(2 * Math.PI * freq * t) + 0.22 * Math.sin(2 * Math.PI * freq * 4 * t) * Math.exp(-t * 20);
    buf[startIdx + i] += tone * attack * decay * gain;
  }
}

function addBassNote(buf, startSec, durationSec, midi, gain) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durationSec * SAMPLE_RATE);
  const freq = midiToHz(midi);
  for (let i = 0; i < len && startIdx + i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.015) * Math.exp(-t * 2.8);
    buf[startIdx + i] += (Math.sin(2 * Math.PI * freq * t) + 0.18 * Math.sin(2 * Math.PI * freq * 2 * t)) * env * gain;
  }
}

function addSoftClick(buf, startSec, gain) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(0.035 * SAMPLE_RATE);
  let seed = 12345;
  for (let i = 0; i < len && startIdx + i < buf.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const noise = (seed / 4294967296) * 2 - 1;
    const t = i / SAMPLE_RATE;
    buf[startIdx + i] += noise * Math.exp(-t * 90) * gain;
  }
}

// 32-second seamless cheerful C-major marimba loop (120 BPM => 0.25s per eighth note, 128 eighth notes = 32s)
function generateMusicLoop() {
  const totalSec = 32;
  const buf = new Float32Array(totalSec * SAMPLE_RATE);
  const melody = [
    72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 77, 81, 79, 0, 76, 0,
    72, 0, 76, 79, 84, 0, 81, 79, 76, 74, 72, 0, 74, 0, 0, 0,
    79, 0, 81, 79, 76, 0, 72, 74, 76, 0, 79, 76, 74, 0, 72, 0,
    77, 0, 79, 81, 84, 0, 79, 76, 74, 0, 76, 74, 72, 0, 0, 0,
  ];
  const bass = [48, 55, 53, 55, 48, 52, 50, 55, 57, 52, 53, 48, 53, 55, 48, 48];
  const stepSec = 0.25;
  for (let rep = 0; rep < 2; rep++) {
    for (let i = 0; i < melody.length; i++) {
      const idx = rep * melody.length + i;
      const t = idx * stepSec;
      if (melody[i] > 0) {
        addMarimbaNote(buf, t, 0.32, melody[i] + (rep === 1 && i >= 32 ? 0 : 0), 0.28);
      }
      if (idx % 4 === 2) {
        addSoftClick(buf, t, 0.06);
      }
    }
    for (let b = 0; b < bass.length; b++) {
      const t = (rep * 64 + b * 4) * stepSec;
      addBassNote(buf, t, 0.85, bass[b], 0.22);
    }
  }
  writeWav('music-sunny-stack.v1.wav', buf);
}

function makeSfx(durationSec, renderFn) {
  const buf = new Float32Array(Math.floor(durationSec * SAMPLE_RATE));
  renderFn(buf);
  return buf;
}

generateMusicLoop();
writeWav('sfx-move.v1.wav', makeSfx(0.06, (b) => addMarimbaNote(b, 0, 0.055, 76, 0.35)));
writeWav('sfx-rotate.v1.wav', makeSfx(0.09, (b) => {
  addMarimbaNote(b, 0, 0.05, 79, 0.32);
  addMarimbaNote(b, 0.03, 0.055, 84, 0.3);
}));
writeWav('sfx-soft-drop.v1.wav', makeSfx(0.05, (b) => addMarimbaNote(b, 0, 0.045, 67, 0.28)));
writeWav('sfx-hard-drop.v1.wav', makeSfx(0.12, (b) => {
  addBassNote(b, 0, 0.11, 52, 0.45);
  addSoftClick(b, 0, 0.15);
}));
writeWav('sfx-lock.v1.wav', makeSfx(0.09, (b) => addMarimbaNote(b, 0, 0.08, 60, 0.36)));
writeWav('sfx-clear-1.v1.wav', makeSfx(0.22, (b) => {
  addMarimbaNote(b, 0, 0.14, 72, 0.36);
  addMarimbaNote(b, 0.06, 0.15, 79, 0.36);
}));
writeWav('sfx-clear-2.v1.wav', makeSfx(0.28, (b) => {
  addMarimbaNote(b, 0, 0.14, 72, 0.35);
  addMarimbaNote(b, 0.06, 0.14, 76, 0.35);
  addMarimbaNote(b, 0.12, 0.15, 79, 0.38);
}));
writeWav('sfx-clear-3.v1.wav', makeSfx(0.34, (b) => {
  addMarimbaNote(b, 0, 0.14, 72, 0.34);
  addMarimbaNote(b, 0.06, 0.14, 76, 0.34);
  addMarimbaNote(b, 0.12, 0.14, 79, 0.36);
  addMarimbaNote(b, 0.18, 0.15, 84, 0.4);
}));
writeWav('sfx-clear-4.v1.wav', makeSfx(0.45, (b) => {
  [72, 76, 79, 84, 88].forEach((n, idx) => addMarimbaNote(b, idx * 0.065, 0.2, n, 0.38));
}));
writeWav('sfx-level-up.v1.wav', makeSfx(0.42, (b) => {
  [72, 76, 79, 84].forEach((n, idx) => addMarimbaNote(b, idx * 0.08, 0.18, n, 0.4));
}));
writeWav('sfx-new-best.v1.wav', makeSfx(0.55, (b) => {
  [76, 79, 84, 88, 91].forEach((n, idx) => addMarimbaNote(b, idx * 0.085, 0.22, n, 0.4));
}));
writeWav('sfx-game-over.v1.wav', makeSfx(0.55, (b) => {
  [76, 74, 72, 67].forEach((n, idx) => addMarimbaNote(b, idx * 0.11, 0.24, n, 0.36));
}));

console.log('Generated original PWA icons and Web Audio assets.');
