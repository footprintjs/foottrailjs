/** Somebody wants to do something. One job: its step begins, or it is refused and everybody hears why. */
import type { Action, Refusal } from '../actions/index.ts';
import type { Actor } from '../actor/index.ts';
import { onlyGiven } from '../data/index.ts';
import { atOnce, attempt } from '../faults/index.ts';
import type { Step } from '../steps/index.ts';
import type { Core } from './core.ts';

export interface Wish {
  readonly name: string;
  readonly action: Action;
  readonly by: Actor;
  readonly approved?: Actor;
  /** Without it, somebody only wants to know whether it can be done now. */
  readonly input?: unknown;
}

/** It is no plain data. So when `noted` breaks, nothing of the input is written down, and the row says so. */
const NOT_NOTED = Symbol('not noted');

/**
 * @param looked The names that its rules have looked at.
 * @param against What stood in the way. Only a person comes so far with that.
 */
export function start(core: Core, wish: Wish, looked: readonly string[], against?: readonly unknown[]): Step {
  const { name, action, by, approved, input } = wish;
  const noted = attempt(() => (action.noted ? atOnce(action.noted(input)) : input), NOT_NOTED, core.onFault);
  return core.begin(name, { ...action, by, approved, looked, input: noted, against });
}

/** @param id Its step, when it had begun already. */
export function refuse<No extends Refusal>(core: Core, { name, by }: Omit<Wish, 'action'>, no: No, id?: string): No {
  core.tell(onlyGiven({ type: 'refused', action: name, by, refused: no.refused, why: no.why, id }));
  return no;
}
