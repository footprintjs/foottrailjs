/** The state, to look at. One job: tell each name that somebody looks at. It is frozen, so nobody can change it. */
import type { Values } from './values.ts';

/**
 * There is no way to look past it: whoever asks for a list of all names learns of each whether it is there.
 *
 * @param names All that the state has ever held.
 */
export function watched(state: Values, names: ReadonlySet<string>, noted: (name: string) => void): Values {
  const look = (name: string | symbol) => void (typeof name === 'string' && noted(name));
  return new Proxy(state, {
    get: (all, name) => (look(name), Object.hasOwn(all, name) ? all[name as string] : undefined),
    has: (all, name) => (look(name), Object.hasOwn(all, name)),
    getOwnPropertyDescriptor: (all, name) => (look(name), Reflect.getOwnPropertyDescriptor(all, name)),
    ownKeys: (all) => (names.forEach((name) => noted(name)), Reflect.ownKeys(all)),
  });
}
