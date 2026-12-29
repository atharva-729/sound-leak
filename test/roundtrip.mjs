// Phase 0 — offline sanity check. NO audio hardware.
//
// For each synthetic payload: frame + chunk it, run every chunk through
// ggwave.encode -> waveform -> ggwave.decode, reassemble (in order AND shuffled),
// then assert the reconstructed bytes and whole-file SHA-256 match the original.
//
//   node test/roundtrip.mjs
//
// Exits non-zero if anything fails to round-trip.

import { createRequire } from 'module';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createHash } from 'crypto';
import { buildFrames, parseFrame, Reassembler } from '../shared/protocol.js';
import { gzip, gunzip } from '../shared/pack.js';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// Silence the WASM's debug printf by overriding Module.print.
const factory = require('ggwave');
const ggwave = await factory({ print() {}, printErr() {} });
if (ggwave.disableLog) ggwave.disableLog();
const instance = ggwave.init(ggwave.getDefaultParameters());
const PROTOCOL = ggwave.ProtocolId.GGWAVE_PROTOCOL_AUDIBLE_FAST;
const VOLUME = 10;

const sha256hex = (buf) => createHash('sha256').update(buf).digest('hex');

// Send one frame string through the codec and recover it.
function throughAir(frame) {
  const waveform = ggwave.encode(instance, frame, PROTOCOL, VOLUME);
  const res = ggwave.decode(instance, waveform);
  if (!res || res.length === 0) return null;
  const u8 = new Uint8Array(res.buffer, res.byteOffset, res.length);
  return new TextDecoder().decode(u8);
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Reassemble a payload from its frames, optionally shuffled, and verify.
async function verify(name, fileBytes, encoding, dataStr, order) {
  const expectedSha = sha256hex(fileBytes);
  const frames = buildFrames({ name, data: dataStr, encoding, sha: expectedSha });
  const feed = order === 'shuffled' ? shuffle(frames) : frames;

  const rx = new Reassembler();
  let decodedCount = 0;
  for (const frame of feed) {
    const recovered = throughAir(frame);
    if (recovered === null) throw new Error(`decode returned nothing for a frame of ${name}`);
    if (recovered !== frame) {
      throw new Error(`frame corrupted (${order}) in ${name}\n  sent: ${JSON.stringify(frame)}\n  got:  ${JSON.stringify(recovered)}`);
    }
    decodedCount++;
    rx.ingest(parseFrame(recovered));
  }

  if (!rx.complete) throw new Error(`reassembly incomplete for ${name}: missing ${JSON.stringify(rx.missing)}`);
  if (rx.start.sha !== expectedSha) throw new Error(`start-frame sha mismatch for ${name}`);

  const assembled = rx.assemble();
  const payloadBytes = encoding === 'utf8' ? Buffer.from(assembled, 'utf8') : Buffer.from(assembled, 'base64');
  const recoveredBytes = encoding === 'gz'
    ? Buffer.from(await gunzip(new Uint8Array(payloadBytes)))
    : payloadBytes;
  const gotSha = sha256hex(recoveredBytes);

  const bytesEqual = Buffer.compare(Buffer.from(fileBytes), recoveredBytes) === 0;
  const shaOk = gotSha === expectedSha;
  if (!bytesEqual || !shaOk) {
    throw new Error(`SHA/byte mismatch for ${name} (${order}): bytesEqual=${bytesEqual} shaOk=${shaOk}`);
  }
  return { frames: frames.length, decodedCount, bytes: fileBytes.length };
}

function pickEncoding(name, fileBytes) {
  // Text payloads go as utf8; binary (the PNG) goes as base64 so the channel stays text-safe.
  if (name.endsWith('.png') || name.endsWith('.bin')) {
    return { encoding: 'b64', dataStr: Buffer.from(fileBytes).toString('base64') };
  }
  return { encoding: 'utf8', dataStr: Buffer.from(fileBytes).toString('utf8') };
}

// --- run -------------------------------------------------------------------
const payloadsDir = join(ROOT, 'payloads');
if (!existsSync(payloadsDir)) {
  console.error('payloads/ not found — run:  python make_payloads.py');
  process.exit(2);
}
const files = readdirSync(payloadsDir).filter((f) => !f.startsWith('.')).sort();
if (files.length === 0) {
  console.error('payloads/ is empty — run:  python make_payloads.py');
  process.exit(2);
}

console.log('SoundLeak Phase 0 — offline round-trip (no audio)\n');
console.log('payload          bytes  frames  in-order  shuffled  gzip-path');
console.log('-------          -----  ------  --------  --------  ---------');

let failed = 0;
for (const name of files) {
  const fileBytes = readFileSync(join(payloadsDir, name));
  const { encoding, dataStr } = pickEncoding(name, fileBytes);
  try {
    const a = await verify(name, fileBytes, encoding, dataStr, 'in-order');
    await verify(name, fileBytes, encoding, dataStr, 'shuffled');
    // Also exercise the compressed wire path: gzip -> base64 -> frames -> codec -> gunzip.
    const gzData = Buffer.from(await gzip(new Uint8Array(fileBytes))).toString('base64');
    await verify(name, fileBytes, 'gz', gzData, 'in-order');
    console.log(
      `${name.padEnd(15)} ${String(a.bytes).padStart(5)}  ${String(a.frames).padStart(6)}  ${'MATCH ✓'.padEnd(8)}  ${'MATCH ✓'.padEnd(8)}  ${'MATCH ✓'}  [${encoding}]`
    );
  } catch (e) {
    failed++;
    console.log(`${name.padEnd(15)} FAILED`);
    console.error('   ' + e.message.replace(/\n/g, '\n   '));
  }
}

console.log('');
if (failed) {
  console.error(`✗ ${failed} payload(s) failed to round-trip`);
  process.exit(1);
}
console.log('✓ all payloads round-trip through ggwave in-memory, SHA-256 verified');
