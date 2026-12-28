/** May it be done? One job: ask the rules of an action, and say what stands in the way. Nothing runs. */
import { noOf, verdictOf, type No, type Rule } from '../checks/index.ts';
import { attempt } from '../faults/index.ts';
import type { Core } from './core.ts';
import type { Wish } from './wish.ts';
import { textOf } from './yes.ts';

export interface Judged {
  /** What stands in the way, if anything does. */
  readonly no?: No;
  /** The names that the rules have looked at. */
  readonly looked: readonly string[];
  /** The question for a person, with the input, as they are. Nobody else gets to see that. */
  readonly to?: string;
}

const BEHIND: Judged = { no: noOf('cannot tell', ['Nobody could read what happened meanwhile.']), looked: [] };
const NOTHING: Judged = { no: noOf('not now', ['The app has nothing to run for it now.']), looked: [] };
const NOT_PLAIN = noOf('cannot tell', ['Nobody can write this input down, so nobody can say yes to it.']);

/** When nobody can be sure, only that is said. */
export function judge(core: Core, { action, by, input }: Wish, rules: readonly Rule[]): Judged {
  if (!core.isRead()) return BEHIND;
  if (!action.run) return NOTHING;
  const names = new Set<string>();
  const now = { state: core.memory.look((name) => names.add(name)), by };
  const question = { needs: now, check: { ...now, input }, confirm: { ...now, input } };
  const own = rules.filter((rule) => action[rule]);
  const no = verdictOf(own, (rule) => action[rule]!(question[rule] as never), core.onFault);
  const looked = [...names];
  const lost = looked.filter(core.memory.isLost).map((name) => `Nobody can say what ${name} is now.`);
  if (lost.length) return { no: noOf('cannot tell', lost), looked };
  if (!no) return { looked };
  const told = noOf(no.refused, core.hiding.cover('', no.why) as No['why']);
  if (no.refused !== 'needs a yes') return { no: told, looked };
  const to = attempt(() => textOf(no.why, input), undefined, core.onFault);
  return to ? { no: told, looked, to } : { no: NOT_PLAIN, looked };
}
