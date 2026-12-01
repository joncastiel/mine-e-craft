export function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Valor 0–1 determinístico por (seed, x, z) — não altera estado de RNG */
export function hash2D(seed, x, z) {
  let h = seed >>> 0;
  h ^= Math.imul(x | 0, 0x85ebca6b);
  h ^= Math.imul(z | 0, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function smoothNoise2D(seed, x, z, scale) {
  const fx = x / scale;
  const fz = z / scale;
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const ux = tx * tx * (3 - 2 * tx);
  const uz = tz * tz * (3 - 2 * tz);

  const v = (ix, iz) => hash2D(seed, ix, iz);
  const a = v(x0, z0);
  const b = v(x0 + 1, z0);
  const c = v(x0, z0 + 1);
  const d = v(x0 + 1, z0 + 1);

  return a * (1 - ux) * (1 - uz) + b * ux * (1 - uz) + c * (1 - ux) * uz + d * ux * uz;
}