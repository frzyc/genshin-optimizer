import { addCustomOperation } from '@genshin-optimizer/pando/engine'

const res = (args: (number | string)[]): number => {
  const x = args[0] as number
  if (x >= 0.75) return 1 / (1 + 4 * x)
  if (x >= 0) return 1 - x
  return 1 - 0.5 * x
}
addCustomOperation('res', {
  range: ([r]) => ({ min: res([r.max]), max: res([r.min]) }),
  monotonicity: (_) => [{ inc: false, dec: true }],
  calc: res,
  // concave below 0.75, convex above
  linear: ([{ min: a, max: b }]) => {
    const at = (x: number, s: number) => ({ w: [s], k: res([x]) - s * x })
    const s = a === b ? 0 : (res([b]) - res([a])) / (b - a)
    const p = (Math.max(a, 0.75) + b) / 2
    return {
      // chord, lifted to `(0, 1)` when it passes below
      upper: a < 0 && s < -0.5 ? at(0, s) : at(a, s),
      lower: b <= 0.75 ? at(a, s) : at(p, -4 / (1 + 4 * p) ** 2), // tangent
    }
  },
})
