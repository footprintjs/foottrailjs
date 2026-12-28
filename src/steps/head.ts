/** The beginning of a step. One job: take what the app says of it, and keep what may be told. */
import { actorOf } from '../actor/index.ts';
import { anyOf, isPlainObject, onlyGiven } from '../data/index.ts';
import { HIDDEN, type Hiding } from '../hiding/index.ts';
import type { BeginOptions, Head } from './types.ts';

/** foottrace's own signs. */
const SIGNS = /[#/~]/;
/**
 * What nobody did: a library has joined later than the app began, and something happened that nobody could read. No
 * action of an app may be called so, or a page could not tell the two apart.
 */
const NOBODYS = ['joined', 'outside'];

/** @param isNobody Whether nobody knows who acts. */
export function checkAction(action: unknown, isNobody = false): asserts action is string {
  if (typeof action !== 'string' || action === '' || SIGNS.test(action) || (NOBODYS.includes(action) && !isNobody))
    throw new TypeError(
      `No name for a step: ${String(action)}. Leave out #, / and ~. ${NOBODYS.join(' and ')} are taken.`,
    );
}

export interface Beginning extends BeginOptions {
  /** What stood in the way when a person did it all the same. */
  readonly against?: readonly unknown[];
}

export function headOf(action: string, options: Beginning, hiding: Hiding, now: () => number): Omit<Head, 'id'> {
  const { by, approved, does, reads, input, about, against, at = now() } = options;
  const who = actorOf(by);
  checkAction(action, who.kind === 'unknown');
  const { good, unseen } = hiding.mayBeTold({ input, about, against });
  // A value is hidden by its name. A bare text or a number has none, and could be the very thing, so it is not kept.
  const isBare = (name: 'input' | 'about') => !isPlainObject(good[name] ?? {}) && good[name] !== HIDDEN;
  const nameless: string[] = hiding.names.length ? (['input', 'about'] as const).filter(isBare) : [];
  const told = (name: string) => (nameless.includes(name) ? undefined : good[name]);
  return onlyGiven<Omit<Head, 'id'>>({
    action,
    does,
    by: who,
    approved: approved && actorOf(approved),
    at,
    input: told('input'),
    about: told('about'),
    against: against?.length ? (good.against as readonly unknown[]) : undefined,
    unseen: anyOf([...unseen, ...nameless]),
    knowsReads: reads && true,
  });
}
