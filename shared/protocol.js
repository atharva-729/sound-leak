// Shared framing/chunking protocol for SoundLeak.
// Pure string logic, no audio and no crypto — works in Node (import) and in the
// browser (<script type="module">). SHA-256 is computed by the caller (Node `crypto`
// or the browser's SubtleCrypto) and passed in, so this file stays environment-free.
//
// Wire format (all ASCII; ggwave's per-message limit is ~140 bytes, so frames stay small):
//   START : SLK:S:<total>:<encoding>:<shaHex>:<name>
//   DATA  : SLK:D:<seq>:<chunk>
// The last field (name / chunk) is the rest of the string, so ':' inside it is harmless.

export const PREFIX = 'SLK';
export const CHUNK_SIZE = 100; // chars of payload per DATA frame; keeps each frame well under 140B

export function chunkString(s, size = CHUNK_SIZE) {
  const out = [];
  for (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));
  if (out.length === 0) out.push(''); // always at least one (possibly empty) chunk
  return out;
}

export function frameStart({ total, encoding, sha, name }) {
  return `${PREFIX}:S:${total}:${encoding}:${sha}:${name}`;
}

export function frameData(seq, chunk) {
  return `${PREFIX}:D:${seq}:${chunk}`;
}

// Build the full ordered list of frames for a payload.
// `data` is the text to transmit (utf8 text, or base64 for binary); `sha` is the
// hex SHA-256 of the ORIGINAL file bytes; `encoding` is 'utf8' or 'b64'.
export function buildFrames({ name, data, encoding, sha }) {
  const chunks = chunkString(data);
  const frames = [frameStart({ total: chunks.length, encoding, sha, name })];
  chunks.forEach((c, i) => frames.push(frameData(i, c)));
  return frames;
}

export function parseFrame(line) {
  if (typeof line !== 'string' || !line.startsWith(PREFIX + ':')) return null;
  const parts = line.split(':');
  const type = parts[1];
  if (type === 'S') {
    const total = parseInt(parts[2], 10);
    const encoding = parts[3];
    const sha = parts[4];
    const name = parts.slice(5).join(':');
    if (!Number.isFinite(total) || !encoding || !sha) return null;
    return { type: 'start', total, encoding, sha, name };
  }
  if (type === 'D') {
    const seq = parseInt(parts[2], 10);
    const chunk = parts.slice(3).join(':');
    if (!Number.isFinite(seq)) return null;
    return { type: 'data', seq, chunk };
  }
  return null;
}

// Collects frames as they arrive (in any order, with duplicates) and reassembles.
export class Reassembler {
  constructor() {
    this.reset();
  }
  reset() {
    this.start = null;
    this.chunks = new Map();
  }
  // Accepts a parsed frame (from parseFrame). Returns true if it was new/useful.
  ingest(frame) {
    if (!frame) return false;
    if (frame.type === 'start') {
      if (!this.start) {
        this.start = frame;
        return true;
      }
      return false;
    }
    if (frame.type === 'data') {
      if (!this.chunks.has(frame.seq)) {
        this.chunks.set(frame.seq, frame.chunk);
        return true;
      }
    }
    return false;
  }
  get received() {
    return this.chunks.size;
  }
  get total() {
    return this.start ? this.start.total : null;
  }
  get complete() {
    return !!this.start && this.chunks.size === this.start.total;
  }
  get missing() {
    if (!this.start) return null;
    const m = [];
    for (let i = 0; i < this.start.total; i++) if (!this.chunks.has(i)) m.push(i);
    return m;
  }
  // Joined payload string (still in start.encoding). Throws if incomplete.
  assemble() {
    if (!this.complete) throw new Error('reassembly incomplete');
    let out = '';
    for (let i = 0; i < this.start.total; i++) out += this.chunks.get(i);
    return out;
  }
}
