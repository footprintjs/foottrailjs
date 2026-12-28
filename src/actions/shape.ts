/** What an action has to look like. One job: refuse a wrong one when it is added, and keep a right one as it was. */
import { isPlainObject, namesOf, onlyGiven } from '../data/index.ts';
import { checkAction } from '../steps/index.ts';
import type { Action } from './types.ts';

const FUNCTIONS = ['needs', 'check', 'confirm', 'noted', 'run', 'tells'] as const;
const PARTS: readonly string[] = ['does', 'takes', 'reads', 'writes', 'anyTime', ...FUNCTIONS];

export function actionOf(name: string, given: Action): Action {
  checkAction(name);
  if (typeof given?.does !== 'string') throw new TypeError(`Say what ${name} does.`);
  // One of a class can have more parts. In a plain one, nobody would notice that a rule has a wrong name.
  const odd = isPlainObject(given) && Object.keys(given).find((part) => !PARTS.includes(part));
  if (odd) throw new TypeError(`${name} has a part that nobody knows: ${odd}. There is: ${PARTS.join(', ')}.`);
  const { does, takes, reads, writes, anyTime } = given;
  /** Each stays a part of its own object, which can be one of a class. */
  const own = Object.fromEntries(FUNCTIONS.map((part) => [part, given[part]?.bind(given)]));
  const uses = { reads: reads && namesOf(reads), writes: writes && namesOf(writes), anyTime: anyTime === true || undefined }; // prettier-ignore
  return onlyGiven<Action>({ does, takes, ...uses, ...own });
}
