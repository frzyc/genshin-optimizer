/**
 * Whether the function is `inc`reasing/`dec`reasing in wide sense w.r.t. to
 * an argument. Note that having both `inc` and `dec` means the function is
 * constant w.r.t. the argument, while neither means that the argument affects
 * the function result non-monotonically.
 */
export type Monotonicity = { inc: boolean; dec: boolean }
export type Range = { min: number; max: number }

export type CustomInfo = {
  /**
   * Given a range of each argument, returns a range, with `min <= max`, that
   * encloses `calc` over those ranges
   */
  range: (r: Range[]) => Range
  /** Given the arguments ranges, returns the monotonicity w.r.t. each argument */
  monotonicity: (r: Range[]) => Monotonicity[]
  /**
   * Actual computation of the custom node. Every compiled function embeds
   * `calc.toString` of every registered op, so it must be a valid standalone
   * function declaration. Generally, a function or arrow expression with no
   * external function call will suffice.
   */
  calc: (_: (number | string)[]) => number | string
  /**
   * The dual part of `calc(x + dx e)` where `e = sqrt(0), e !== 0`. This has the
   * same declaration restriction as `calc`. Only `compileDiff` uses it, and
   * the function it returns throws on a node whose op has no `diff`.
   */
  diff?: (x: number[], dx: number[]) => number
  /**
   * Given the arguments ranges, returns `upper` and `lower` lines in the
   * arguments, `k + sum(w[i] * x[i])` with one `w[i]` per argument, with
   * `lower <= calc <= upper` over those ranges. When absent, the constant
   * bounds from `range` are used.
   */
  linear?: (r: Range[]) => Record<'upper' | 'lower', { w: number[]; k: number }>
}

/** Registered ops, by name. Each JS realm, e.g. a worker, has its own. */
export const customOps: Record<string, CustomInfo> = {}
