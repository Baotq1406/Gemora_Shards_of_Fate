// Offline only. Use the same browser as the art exporter for Vorbis decoding.
// Read individual ZIP entries through stdout to avoid extracting unrelated files.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import catalog from '../assets/source/sfx/mixes.js';

const { sfxFiles, sfxPacks, sfxMixes } = catalog;
const output = new URL('../apps/game-client/public/audio/sfx/', import.meta.url);
const rate = 32000;
const check = process.argv.includes('--check');
const clips = {};
const sources = {};
for (const [group, entries] of Object.entries(sfxMixes)) {
  for (const [name, cue] of Object.entries(entries)) {
    if (![group, name].every(key => /^[a-z0-9-]+$/.test(key))) throw new Error('Invalid SFX name');
    const path = group + '/' + name + '.wav';
    clips[path] = cue;
    if (check) {
      // Validate the file before decodeAudioData transfers its buffer and
      // resamples to the context rate, which hides incorrect input rates.
      const file = await readFile(new URL(path, output));
      if (file.length !== 44 + 2 * Math.round(rate * cue.duration / 1000) ||
          file.toString('ascii', 0, 4) !== 'RIFF' || file.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
          file.readUInt16LE(20) !== 1 || file.readUInt16LE(22) !== 1 ||
          file.readUInt32LE(24) !== rate || file.readUInt16LE(34) !== 16)
        throw new Error('Expected mono 32 kHz 16-bit PCM WAV: ' + path);
      sources[path] = file.toString('base64');
      continue;
    }
    for (const { source } of cue.layers) {
      if (!source || sources[source]) continue;
      if (Object.hasOwn(sfxFiles, source)) {
        const file = await readFile(new URL('../assets/source/sfx/' + sfxFiles[source], import.meta.url));
        sources[source] = file.toString('base64');
        continue;
      }
      const [pack, clip] = source.split('/');
      const [zip, folder, extension] = sfxPacks[pack];
      const archive = fileURLToPath(new URL('../assets/source/sfx/' + zip, import.meta.url));
      const entry = folder + '/' + clip + '.' + extension;
      // Windows ships bsdtar with ZIP support. GNU tar does not read ZIPs.
      const [reader, flag] = process.platform === 'win32' ? ['tar', '-xOf'] : ['unzip', '-p'];
      sources[source] = execFileSync(reader, [flag, archive, entry], { windowsHide: true }).toString('base64');
    }
  }
}

// Decode to a mono signal at the delivery rate. No audio device or network needed.
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' });
let samples;
try {
  const page = await browser.newPage();
  samples = await page.evaluate(async ({ sources, rate }) => {
    const context = new OfflineAudioContext(1, 1, rate);
    const result = {};
    for (const [id, encoded] of Object.entries(sources)) {
      const raw = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
      const sound = await context.decodeAudioData(raw.buffer);
      const mono = new Float32Array(sound.length);
      for (let ch = 0; ch < sound.numberOfChannels; ch++) {
        const channel = sound.getChannelData(ch);
        for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / sound.numberOfChannels;
      }
      // Avoid spreading an entire buffer into a single call for longer cues.
      const bytes = new Uint8Array(mono.buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      result[id] = btoa(binary);
    }
    return result;
  }, { sources, rate });
} finally {
  await browser.close();
}
for (const [id, encoded] of Object.entries(samples)) {
  const bytes = Buffer.from(encoded, 'base64');
  samples[id] = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
}

const frames = ms => Math.round(rate * ms / 1000);
const peak = data => data.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
function mix({ duration, layers, peak: db }) {
  const out = new Float32Array(frames(duration));
  for (const { at, gain, source, speed, note, decay } of layers) {
    const start = frames(at);
    if (source) {
      const data = samples[source];
      const level = peak(data);
      // Keep 2 ms before the onset so soft attacks survive trimming.
      const offset = Math.max(0, data.findIndex(x => Math.abs(x) > level * 0.02) - frames(2));
      for (let i = start; i < out.length; i++) {
        const p = offset + (i - start) * speed;
        const j = Math.floor(p);
        if (j + 1 >= data.length) break;
        const value = data[j] + (data[j + 1] - data[j]) * (p - j);
        out[i] += value * gain / level * Math.min(1, (i - start) / frames(0.5));
      }
    } else {
      // A soft mallet with a brighter, faster-decaying inharmonic overtone.
      const omega = 2 * Math.PI * 440 * 2 ** ((note - 69) / 12);
      for (let i = start; i < out.length; i++) {
        const t = (i - start) / rate;
        const envelope = Math.exp(-5300 * t / decay);
        const ring = Math.sin(t * omega) + 0.23 * envelope * Math.sin(t * omega * 2.014)
          + 0.12 * envelope ** 2 * Math.sin(t * omega * 3.81);
        out[i] += gain * ring * envelope * (1 - Math.exp(-740 * t));
      }
    }
  }
  const fade = Math.min(frames(40), out.length / 5);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= (1 - Math.cos(Math.PI * i / fade)) / 2;
  const scale = 10 ** (db / 20) / peak(out);
  return out.map(x => x * scale);
}

function wave(data) {
  const bytes = Buffer.alloc(44 + data.length * 2);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20); // PCM
  bytes.writeUInt16LE(1, 22); // Mono
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(data.length * 2, 40);
  data.forEach((x, i) => bytes.writeInt16LE(Math.round(x * 32767), 44 + i * 2));
  return bytes;
}

let size = 0;
for (const [path, cue] of Object.entries(clips)) {
  const data = check ? samples[path] : mix(cue);
  const db = 20 * Math.log10(peak(data));
  if (data.length !== frames(cue.duration) || !Number.isFinite(db) || db > -3 ||
      Math.abs(db - cue.peak) > 0.1 || data[0] !== 0 || data.at(-1) !== 0)
    throw new Error('Invalid duration, peak or waveform endpoints: ' + path);
  size += 44 + 2 * data.length;
  if (!check) {
    const url = new URL(path, output);
    await mkdir(new URL('.', url), { recursive: true });
    await writeFile(url, wave(data));
  }
}
for (const file of await readdir(output, { recursive: true })) {
  if (file.endsWith('.wav') && !clips[file.replaceAll('\\', '/')]) throw new Error('Unlisted SFX: ' + file);
}
console.log(check ? 'Checked' : 'Exported', Object.keys(clips).length, 'SFX ·', size, 'bytes');
