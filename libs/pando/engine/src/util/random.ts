/** Create a generator of values in `[0, 1)` from `seed` (mulberry32) */
export const mulberry32 = (seed: number) => (): number => {
  seed = (seed + 0x6d2b79f5) >>> 0
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Shared RNG with range `[0, 1)` */
export const random = { next: mulberry32(1) }
