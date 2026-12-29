/** May it be done? One job: ask the rules of an action, and say what stands in the way. Nothing runs. */
import { noOf, verdictOf, type No, type Rule } from '../checks/index.ts';
import { HIDDEN } from '../hiding/index.ts';
import { headOf } from '../steps/index.ts';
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

/** When nobody can be sure, only that is said. */
export function judge(core: Core, { name, action, by, input }: Wish, rules: readonly Rule[]): Judged {
  if (!core.isRead()) return BEHIND;
  if (!action.run && !action.looks) return NOTHING;
  const names = new Set<string>();
  const covered = (given: unknown) => {
    const { input, unseen } = headOf(name, { by, input: given }, core.hiding, Date.now);
    return unseen ? HIDDEN : input;
  };
  const now = { state: core.memory.look((name) => names.add(name)), by, covered };
  const question = { needs: now, check: { ...now, input }, confirm: { ...now, input } };
  const own = rules.filter((rule) => action[rule]);
  const no = verdictOf(own, (rule) => action[rule]!(question[rule] as never), core.onFault);
  const looked = [...names];
  const lost = looked.filter(core.memory.isLost).map((name) => `Nobody can say what ${name} is now.`);
  if (lost.length) return { no: noOf('cannot tell', lost), looked };
  if (!no) return { looked };
  const told = noOf(no.refused, core.hiding.cover('', no.why) as No['why']);
  return no.refused === 'needs a yes' ? { no: told, looked, to: textOf(no.why, input) } : { no: told, looked };
}
