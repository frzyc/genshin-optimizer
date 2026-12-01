import { addCustomOperation } from '@genshin-optimizer/pando/engine'

const floor = (args: (number | string)[]): number => {
  const x = args[0] as number
  return Math.floor(x)
}
addCustomOperation('floor', {
  range: ([r]) => ({ min: floor([r.min]), max: floor([r.max]) }),
  monotonicity: () => [{ inc: true, dec: false }],
  calc: floor,
  linear: () => ({ upper: { w: [1], k: 0 }, lower: { w: [1], k: -1 } }),
})
