/** What has to be said at once. One job: refuse a promise, alone or in a list, as nobody would wait for it. */
import { attempt } from './attempt.ts';

/** Some things break when somebody looks at them, such as a draft of Immer that is over. That is no promise. */
export const isPromise = (value: any): value is PromiseLike<unknown> =>
  attempt(() => typeof value?.then === 'function', false);

export function atOnce<Value>(value: Value): Value {
  const later = [value as unknown].flat().filter(isPromise);
  if (!later.length) return value;
  // When one breaks and nobody hears of it, that ends a program.
  for (const each of later) if (each instanceof Promise) each.catch(() => {});
  throw new TypeError('This has to be said at once, and not by a promise.');
}
