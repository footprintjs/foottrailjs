/** The rules of an action. One job: ask them in their order, and stop at the first that says something. It never throws. */
import { attempt } from '../faults/index.ts';
import { noOf } from './no.ts';
import { reasonsOf } from './reasons.ts';
import type { No } from './types.ts';

/** What it means when one of them says something. */
const SAYS = { needs: 'not now', check: 'does not fit', confirm: 'needs a yes' } as const;
export type Rule = keyof typeof SAYS;

export function verdictOf(
  rules: readonly Rule[],
  ask: (rule: Rule) => unknown,
  onFault: (fault: unknown) => unknown,
): No | undefined {
  for (const rule of rules) {
    const why = attempt(() => reasonsOf(ask(rule)), undefined, onFault);
    if (!why) return noOf('cannot tell', [`The rule \`${rule}\` broke.`]);
    if (why.length) return noOf(SAYS[rule], why);
  }
  return undefined;
}
