// crossframed core: shared by the page and tools/build.mjs.
// A puzzle is a short list of crossing answers placed on a small grid; no black squares, empty cells are just paper.
// Published puzzles hold only fingerprints of the answers and the name, plus the reveal sealed with a key
// that only a full grid (or a correct guess) produces, so neither can be read from the page source.
(function (global) {

  // ---- SHA-256 (synchronous, no secure context needed, so it runs in the app's web view too) ----
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  function sha256(str) {
    const bytes = new TextEncoder().encode(str);
    const len = bytes.length, total = ((len + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(total);
    buf.set(bytes); buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(total - 4, len * 8); view.setUint32(total - 8, Math.floor(len / 0x20000000));
    const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const w = new Uint32Array(64);
    const rot = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (hh + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    }
    return [...h].map((x) => x.toString(16).padStart(8, '0')).join('');
  }

  const enc = (s) => new TextEncoder().encode(s);
  const hexToBytes = (h) => Uint8Array.from(h.match(/../g) || [], (x) => parseInt(x, 16));
  const bytesToHex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  // XOR with a SHA-256 keystream. Not serious crypto; it keeps spoilers out of view-source.
  const stream = (key, n) => {
    const out = new Uint8Array(n);
    for (let i = 0, blk = 0; i < n; blk++) { const h = hexToBytes(sha256(`${key}:${blk}`)); for (let j = 0; j < 32 && i < n; j++) out[i++] = h[j]; }
    return out;
  };
  const seal = (text, key) => { const b = enc(text), k = stream(key, b.length); return bytesToHex(b.map((x, i) => x ^ k[i])); };
  const unseal = (hex, key) => {
    const b = hexToBytes(hex), k = stream(key, b.length);
    try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b.map((x, i) => x ^ k[i]))); } catch (e) { return null; }
  };

  // "Albert  Einstein!" -> "albert einstein"; "Gödel" -> "godel"
  const normName = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const answerHash = (id, wordId, answer) => sha256(`crossframed:${id}:${wordId}:${answer.toUpperCase()}`);
  const nameHash = (id, name) => sha256(`crossframed:${id}:name:${normName(name)}`);
  const nameKey = (id, name) => `crossframed:${id}:reveal:${normName(name)}`;
  const gridKey = (id, answers) => `crossframed:${id}:grid:${answers.join('|')}`;

  // entries: [{row, col, dir}] -> numbers in reading order, ids like "3D", cells listed
  function numberWords(entries) {
    const starts = [...new Set(entries.map((e) => e.row * 100 + e.col))].sort((a, b) => a - b);
    return entries.map((e) => {
      const num = starts.indexOf(e.row * 100 + e.col) + 1;
      const cells = Array.from({ length: e.len }, (_, i) => (e.dir === 'A' ? [e.row, e.col + i] : [e.row + i, e.col]));
      return { ...e, num, id: num + e.dir, cells };
    }).sort((a, b) => (a.dir === b.dir ? a.num - b.num : a.dir === 'A' ? -1 : 1));
  }

  // ---- the photo lock ----
  // The page never gets the sharp photo for free. It gets one image per stage (more answers, more detail), each
  // XOR-sealed with a stage key. For every set of k answers there's a small box holding stage k's key, sealed with
  // a key made from those answers, so the right letters open it and nothing else does. The full photo's key rides
  // inside the sealed reveal.
  const xorBytes = (bytes, key) => { const k = stream(key, bytes.length); return bytes.map((x, i) => x ^ k[i]); };
  // solved: [[wordId, ANSWER], ...] -> the key for that exact set of answers
  const stageKey = (id, solved) => `crossframed:${id}:stage:` + solved.map(([w, a]) => `${w}=${a.toUpperCase()}`).sort().join('|');
  const boxId = (key) => sha256(key + ':box').slice(0, 16);

  global.Crossframed = { sha256, seal, unseal, normName, answerHash, nameHash, nameKey, gridKey, numberWords, xorBytes, stageKey, boxId };
})(typeof window !== 'undefined' ? window : globalThis);
