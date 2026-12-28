/** Which actions there are. One job: the newest with a name speaks, and the one before it speaks again when it goes. */
import type { Action } from './types.ts';

export function createStore() {
  /** Those with the same name stand in the order in which they came. */
  const all = new Map<string, readonly Action[]>();
  return {
    names: () => [...all.keys()],
    speaking: (name: string) => all.get(name)?.at(-1),
    add: (name: string, action: Action) => void all.set(name, [...(all.get(name) ?? []), action]),
    remove(name: string, action: Action) {
      const rest = (all.get(name) ?? []).filter((each) => each !== action);
      if (rest.length) all.set(name, rest);
      else all.delete(name);
    },
  };
}
export type Store = ReturnType<typeof createStore>;
