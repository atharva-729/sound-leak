// Optional payload compression for SoundLeak.
// Uses the platform-native gzip (CompressionStream / DecompressionStream), which exists
// in modern browsers AND in Node 18+, so the same code path is used live and in tests.
// No dependency, no WASM. SHA-256 is always taken over the ORIGINAL bytes, so compression
// is transparent to the integrity check — the receiver just un-gzips before verifying.
//
// Wire note: this rides on the existing START-frame `encoding` field. Values:
//   'utf8' — text payload, uncompressed            (payload bytes == UTF-8 of the text)
//   'b64'  — binary payload, uncompressed, base64   (payload bytes == base64-decoded)
//   'gz'   — ORIGINAL bytes gzipped, then base64     (un-gzip after base64-decode)
// So no frame-format change was needed; a receiver that doesn't know 'gz' simply can't
// decode a compressed run, which is why both decoders here were taught it.

async function pipe(bytes, Stream, format) {
  const s = new Stream(format);
  const writer = s.writable.getWriter();
  writer.write(bytes);
  writer.close();
  const reader = s.readable.getReader();
  const parts = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
  }
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export async function gzip(bytes) {
  return pipe(bytes, CompressionStream, 'gzip');
}

export async function gunzip(bytes) {
  return pipe(bytes, DecompressionStream, 'gzip');
}

// Decide the smallest honest representation of a payload.
// Returns { data, encoding, rawLen, sentLen } where `data` is the text to chunk.
// gzip is only chosen when it actually wins (random/already-compressed data like keys
// or PNGs won't shrink — gzip even adds ~18 B of header/trailer — so those fall back).
export async function packPayload(bytes, { isBinary, bytesToBase64, decodeText }) {
  const rawLen = bytes.length;
  // the uncompressed baseline, exactly as before compression existed
  const rawEncoding = isBinary ? 'b64' : 'utf8';
  const rawData = isBinary ? bytesToBase64(bytes) : decodeText(bytes);

  let gz;
  try {
    gz = await gzip(bytes);
  } catch {
    gz = null;
  }
  // Compare transmitted-character counts: gzip is base64'd (+33%), raw text is 1:1,
  // raw binary is base64'd too. Only switch if the gzip path sends fewer characters.
  if (gz) {
    const gzData = bytesToBase64(gz);
    if (gzData.length < rawData.length) {
      return { data: gzData, encoding: 'gz', rawLen, sentLen: gz.length, compressed: true };
    }
  }
  return { data: rawData, encoding: rawEncoding, rawLen, sentLen: rawLen, compressed: false };
}
