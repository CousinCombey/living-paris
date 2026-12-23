/** Inverse of tools/bake/codec.py: byte planes -> zigzag deltas -> values. */
export type Sections = Record<string, any>;
const unI2 = (src: Uint8Array, o: number, n: number, c: number) => {
  const out = new Int16Array(n * c);
  for (let j = 0; j < c; j++) { const lo = o + j * 2 * n, hi = lo + n; let v = 0; for (let i = 0, k = j; i < n; i++, k += c) { const z = src[lo + i] | (src[hi + i] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) | 0; out[k] = v; } }
  return out;
};
const unU1 = (src: Uint8Array, o: number, n: number, c: number) => { const out = new Uint8Array(n * c); for (let j = 0; j < c; j++) { let v = 0, p = o + j * n; for (let i = 0, k = j; i < n; i++, k += c) { v = (v + src[p++]) & 255; out[k] = v; } } return out; };
const unU2 = (src: Uint8Array, o: number, n: number) => { const out = new Uint16Array(n); let v = 0; for (let i = 0; i < n; i++) { const z = src[o + i] | (src[o + n + i] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; out[i] = v; } return out; };
const unU4 = (src: Uint8Array, o: number, n: number) => { const out = new Uint32Array(n); let v = 0; for (let i = 0; i < n; i++) { const z = (src[o + i] | (src[o + n + i] << 8) | (src[o + 2 * n + i] << 16) | (src[o + 3 * n + i] << 24)) >>> 0; v = (v + ((z >>> 1) ^ -(z & 1))) | 0; out[i] = v; } return out; };
export function decodeTile(buf: ArrayBuffer): { head: any; s: Sections } {
  const dv = new DataView(buf); if (dv.getUint32(0) !== 0x4c425432) throw new Error('unknown tile format'); // "LBT2"
  const hl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), src = new Uint8Array(buf), o = 8 + hl, s: Sections = {};
  for (const [k, [off, n, t, c]] of Object.entries<any>(head.s)) s[k] = t === 'i2' ? unI2(src, o + off, n / c, c) : t === 'u1' ? unU1(src, o + off, n / c, c) : t === 'u2' ? unU2(src, o + off, n) : unU4(src, o + off, n);
  delete head.s; return { head, s };
}
export function decodeHeight(buf: ArrayBuffer, w: number, h: number): Int16Array {
  const src = new Uint8Array(buf); if (new DataView(buf).getUint32(0) !== 0x4c424832) return new Int16Array(buf); // "LBH2"
  const d = unI2(src, 4, w * h, 1); for (let r = 0; r < h; r++) { let v = 0; for (let i = r * w, e = i + w; i < e; i++) { v = (v + d[i]) | 0; d[i] = v; } } return d;
}

/** Where a tile's water is, on a 10 m grid: enough to tell which way a river runs past a boat. */
export function waterGrid(p: Int16Array, idx: ArrayLike<number>): Uint8Array {
  const g = new Uint8Array(10000), c = (v: number) => Math.min(99, Math.max(0, Math.floor(v / 160 + 50)));
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 4, b = idx[i + 1] * 4, d = idx[i + 2] * 4, ax = p[a], az = p[a + 2], bx = p[b], bz = p[b + 2], dx = p[d], dz = p[d + 2];
    for (let j = c(Math.min(az, bz, dz)); j <= c(Math.max(az, bz, dz)); j++) for (let k = c(Math.min(ax, bx, dx)); k <= c(Math.max(ax, bx, dx)); k++) { const x = (k - 49.5) * 160, z = (j - 49.5) * 160, e0 = (bx - ax) * (z - az) - (bz - az) * (x - ax), e1 = (dx - bx) * (z - bz) - (dz - bz) * (x - bx), e2 = (ax - dx) * (z - dz) - (az - dz) * (x - dx); if ((e0 >= 0 && e1 >= 0 && e2 >= 0) || (e0 <= 0 && e1 <= 0 && e2 <= 0)) g[j * 100 + k] = 1; }
  }
  return g;
}
/** Which way the water runs past a point, in compass degrees from 0 to 180: the longest straight run of water through it. null where there is no water within reach. */
export function waterAxis(wet: (x: number, z: number) => boolean, x: number, z: number): number | null {
  // a moored boat's own fix is often a few metres up the quay: start from the nearest water
  let ox = x, oz = z, found = wet(x, z); for (let r = 20; r <= 40 && !found; r += 20) for (let a = 0; a < 8 && !found; a++) { const px = x + Math.sin(a * 0.7854) * r, pz = z + Math.cos(a * 0.7854) * r; if (wet(px, pz)) { ox = px; oz = pz; found = true; } }
  if (!found) return null; const N: number[] = [], R = Math.PI / 180;
  for (let a = 0; a < 180; a += 5) { const sx = Math.sin(a * R), sz = -Math.cos(a * R); let n = 0; for (const s of [1, -1]) for (let d = 10; d <= 400 && wet(ox + sx * d * s, oz + sz * d * s); d += 10) n++; N.push(n); }
  // In mid-river several directions run as far as the search goes: take the middle of them. An axis has no front, so the mean is of doubled angles (175 and 5 average to 0, not 90).
  const best = Math.max(...N); let c = 0, s = 0; N.forEach((n, i) => { if (n === best) { c += Math.cos(i * 10 * R); s += Math.sin(i * 10 * R); } });
  return (Math.atan2(s, c) / R / 2 + 180) % 180;
}
