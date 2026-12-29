/** How the list stood when an agent looked last. One job: say what of it is not as the agent has read it. */

/** One action, and what the agent gets to read of it. `why` says what stands in the way. Missing: it can be done. */
interface One {
  readonly action: unknown;
  readonly offer: { readonly action: string; readonly why?: readonly unknown[] };
}
const reasonOf = ({ offer }: One) => JSON.stringify(offer.why);
/** By name, as another action can stand under the same one by now. */
export type Last = ReadonlyMap<string, One>;

/** @param last How it stood then. Before its first look an agent has read nothing. */
export function createSeen(last: Last = new Map()) {
  return {
    last: () => last,
    /** It has not read this action, or something else stood in the way of it then. */
    isNews(one: One): boolean {
      const before = last.get(one.offer.action);
      return !before || before.action !== one.action || reasonOf(before) !== reasonOf(one);
    },
    /** The names that are not there any more. */
    gone(now: readonly One[]): string[] {
      const names = new Set(now.map(({ offer }) => offer.action));
      return [...last.keys()].filter((name) => !names.has(name));
    },
    /** The actions that could be done. */
    could: (): ReadonlySet<unknown> =>
      new Set([...last.values()].filter(({ offer }) => !offer.why).map(({ action }) => action)),
    looks: (now: readonly One[]): void => void (last = new Map(now.map((one) => [one.offer.action, one]))),
  };
}
