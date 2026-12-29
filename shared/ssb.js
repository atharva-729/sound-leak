// Single-sideband frequency shift, so ggwave's ultrasound band (15.0–19.1 kHz) can be
// moved up out of human hearing and back again. Both ends share DELTA_HZ, so they always
// agree. TX up-shifts the whole encoded waveform (clean SSB via FFT — no lower image). RX
// down-shifts the mic stream by simple heterodyne mixing; ggwave is frequency-selective, so
// the sum/alias term lands outside its analysis bins and is ignored.
//
//   ggwave ultrasound 15.0–19.1 kHz  --(+DELTA)-->  19.0–23.1 kHz  (inaudible, under 24 kHz Nyquist)
//
// 23.1 kHz must stay below the device ceiling (speaker-out / mic-in). Verified by the
// ceiling test before enabling this. Env-free: works in Node and the browser.

export const DELTA_HZ = 4000;
export const SAMPLE_RATE = 48000;

function nextPow2(n) { let p = 1; while (p < n) p <<= 1; return p; }

// In-place iterative radix-2 FFT. inverse=true also divides by N.
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inverse ? 2 : -2) * Math.PI / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// TX: up-shift a real waveform by deltaHz (upper sideband only), returned same length,
// peak-normalised to ~0.95 to avoid clipping.
export function upshift(x, deltaHz = DELTA_HZ, fs = SAMPLE_RATE) {
  const L = x.length, N = nextPow2(L);
  const re = new Float32Array(N), im = new Float32Array(N);
  re.set(x);
  fft(re, im, false);
  const K = Math.round(deltaHz * N / fs);
  const half = N / 2;
  const yre = new Float32Array(N), yim = new Float32Array(N);
  // keep only positive-frequency content, moved up K bins (drops the lower sideband)
  for (let k = 1; k < half; k++) {
    const t = k + K;
    if (t < half) { yre[t] = re[k]; yim[t] = im[k]; }
  }
  // Hermitian symmetry -> real output
  for (let t = 1; t < half; t++) { yre[N - t] = yre[t]; yim[N - t] = -yim[t]; }
  fft(yre, yim, true);
  const out = new Float32Array(L);
  let m = 0;
  for (let i = 0; i < L; i++) { out[i] = yre[i]; const a = Math.abs(out[i]); if (a > m) m = a; }
  if (m > 0) { const s = 0.95 / m; for (let i = 0; i < L; i++) out[i] *= s; }
  return out;
}

// RX: a stateful down-mixer. Call it per audio block (phase stays continuous across blocks).
// Returns a new Float32Array of the down-shifted samples to feed ggwave.decode.
export function makeDownmixer(deltaHz = DELTA_HZ, fs = SAMPLE_RATE) {
  let n = 0;
  const w = 2 * Math.PI * deltaHz / fs;
  return (block) => {
    const out = new Float32Array(block.length);
    for (let i = 0; i < block.length; i++) out[i] = block[i] * 2 * Math.cos(w * (n + i));
    n += block.length;
    return out;
  };
}
