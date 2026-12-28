/** Why something was not done. One job: say it as plain data that nobody can change, as many get to hear the same. */
import type { No, Refused } from './types.ts';

export const noOf = (refused: Refused, why: readonly unknown[]): No =>
  Object.freeze({ refused, why: Object.freeze([...why]) });
