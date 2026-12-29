/** What an action has to look like. One job: refuse a wrong one when it is added, and keep a right one as it was. */
import { isPlainObject, namesOf, onlyGiven } from '../data/index.ts';
import { attempt } from '../faults/index.ts';
import { checkAction } from '../steps/index.ts';
import type { Action } from './types.ts';

const FUNCTIONS = ['needs', 'check', 'confirm', 'declined', 'noted', 'run', 'looks', 'tells'] as const;
/** What only looks something up does nothing, so none of these has a meaning for it. */
const NOT_BESIDE_LOOKS = ['run', 'confirm', 'declined', 'noted', 'tells', 'writes'] as const;
const PARTS: readonly string[] = ['does', 'takes', 'reads', 'writes', 'anyTime', ...FUNCTIONS];

export function actionOf(name: string, given: Action): Action {
  checkAction(name);
  if (typeof given?.does !== 'string') throw new TypeError(`Say what ${name} does.`);
  // One of a class can have more parts. In a plain one, nobody would notice that a rule has a wrong name.
  const odd = isPlainObject(given) && Object.keys(given).find((part) => !PARTS.includes(part));
  if (odd) throw new TypeError(`${name} has a part that nobody knows: ${odd}. There is: ${PARTS.join(', ')}.`);
  const extra = given.looks && NOT_BESIDE_LOOKS.find((part) => given[part]);
  if (extra) throw new TypeError(`${name} only looks something up, so it has no ${extra}.`);
  const { does, takes, reads, writes, anyTime = !!given.looks } = given;
  const canBeRead = attempt(() => (JSON.stringify(takes), true), false);
  if (!canBeRead) throw new TypeError(`JSON cannot write down what ${name} takes, so no model could read it.`);
  /** Each stays a part of its own object, which can be one of a class. */
  const own = Object.fromEntries(FUNCTIONS.map((part) => [part, given[part]?.bind(given)]));
  const uses = { reads: reads && namesOf(reads), writes: writes && namesOf(writes), anyTime: anyTime === true || undefined }; // prettier-ignore
  return onlyGiven<Action>({ does, takes, ...uses, ...own });
}
