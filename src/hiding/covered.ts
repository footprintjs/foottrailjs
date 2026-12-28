/**
 * Private values. One job: put the word for "hidden" in the place of each value whose name is hidden, however deep it
 * stands. It goes by name only: a secret under another name, or inside a text, is not found.
 */
import { LOG_PLACEHOLDER } from 'foottrace/write';
import { isPlainObject, type Values } from '../data/index.ts';

/** foottrace's word for it. */
export const HIDDEN: string = LOG_PLACEHOLDER;
const holdsHidden = (value: unknown): boolean =>
  value === HIDDEN || (typeof value === 'object' && value !== null && Object.values(value).some(holdsHidden));
/** The names whose value is covered, or a part of it, by whomever. Nobody can say what stood there. */
export const coveredIn = (values: Values): string[] => Object.keys(values).filter((name) => holdsHidden(values[name]));

/** The way to a place in a value: one key after the other. */
export type Way = readonly string[];

/** `customer.card` is a name too, and it says the same as a `card` in a `customer`. */
const isHidden = (name: string, hidden: ReadonlySet<string>) => name.split('.').some((part) => hidden.has(part));

/** What others may see of the value with this name. `note` hears each place that was covered. */
export function covered(
  name: string,
  value: unknown,
  hidden: ReadonlySet<string>,
  note: (way: Way) => void = () => {},
  way: Way = [],
): unknown {
  if (value === undefined) return value;
  if (isHidden(name, hidden)) {
    note(way);
    return HIDDEN;
  }
  const inside = (key: string, part: unknown, called = key) => covered(called, part, hidden, note, [...way, key]);
  if (Array.isArray(value)) return Object.freeze(value.map((part, n) => inside(String(n), part, '')));
  if (!isPlainObject(value)) return value;
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, part]) => [key, inside(key, part)])));
}
