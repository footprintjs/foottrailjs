/**
 * Plain data: what JSON can hold. One job: make a frozen copy of it, and refuse anything else.
 *
 * Nobody can change a frozen copy, so it can be handed to anybody. It is what JSON would make of the value, so it says
 * the same before and after a file: a date is a text, and `NaN` is nothing.
 */
import { attempt } from '../faults/index.ts';
import { onlyGiven, type Values } from './values.ts';

const NOT_PLAIN = 'Only plain data can be written down: texts, numbers, lists, and objects of these.';

/** Deeper than any real value. It ends the walk through one that holds itself. */
const MOST_DEEP = 100;

/**
 * An object that was written as `{ … }`, also in another window. One of a class is none, nor is one that breaks for
 * whoever looks at it, such as a draft of Immer that is over.
 */
export const isPlainObject = (value: unknown): value is Values =>
  attempt(() => {
    const kind = Object.getPrototypeOf(value);
    return kind === null || Object.getPrototypeOf(kind) === null;
  }, false);

export function plainCopy(value: unknown, deep = 0): unknown {
  if (['function', 'symbol', 'bigint'].includes(typeof value)) throw new TypeError(NOT_PLAIN);
  if (typeof value === 'number' && !Number.isFinite(value)) return null;
  if (typeof value !== 'object' || value === null) return value;
  if (deep > MOST_DEEP) throw new TypeError(`${NOT_PLAIN} This one holds itself.`);
  if (Array.isArray(value)) return Object.freeze(Array.from(value, (part) => plainCopy(part, deep + 1) ?? null));
  const { toJSON } = value as { toJSON?: unknown };
  if (typeof toJSON === 'function') return plainCopy(toJSON.call(value), deep + 1);
  if (!isPlainObject(value)) throw new TypeError(NOT_PLAIN);
  return onlyGiven(Object.fromEntries(Object.entries(value).map(([key, part]) => [key, plainCopy(part, deep + 1)])));
}
