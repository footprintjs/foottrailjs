/**
 * What somebody tells. One job: take each value that is plain data, and name the others. It never throws.
 *
 * What cannot be written down is taken out, as `undefined`: the value before it is not true any more.
 */
import { isDeniedSegment } from 'foottrace/paths';
import { attempt } from '../faults/index.ts';
import { plainCopy } from './plain.ts';
import type { Values } from './values.ts';

export interface Taken {
  readonly good: Values;
  /** The names of what cannot be written down. */
  readonly unseen: readonly string[];
}

/** foottrace does not take `prototype`, `constructor` and the like as names, nor one with the sign that it puts between two. */
export const canBeAName = (key: string) => !isDeniedSegment(key) && !key.includes('\u001f');

export function taken(values: Values): Taken {
  const all = Object.keys(values);
  const unseen = all.filter((key) => !canBeAName(key));
  const copyOf = (key: string) => attempt(() => plainCopy(values[key]), undefined, () => unseen.push(key)); // prettier-ignore
  return { good: Object.fromEntries(all.filter(canBeAName).map((key) => [key, copyOf(key)])), unseen };
}
