/**
 * Scaling functions: n (how many bought so far, starting at 0) -> value.
 * Used for block prices; reusable for upgrades, etc. Swap one in a single line.
 */
export type Scaling = (n: number) => number

/** base * rate^n. The incremental-game standard (Cookie Clicker: 1.15). */
export const exponential = (base: number, rate: number): Scaling => (n) => Math.round(base * rate ** n)

/** base * (n + 1)^power. Gentler late game. */
export const polynomial = (base: number, power: number): Scaling => (n) => Math.round(base * (n + 1) ** power)

/** base + step * n */
export const linear = (base: number, step: number): Scaling => (n) => Math.round(base + step * n)

/** always the same */
export const constant = (value: number): Scaling => () => value
