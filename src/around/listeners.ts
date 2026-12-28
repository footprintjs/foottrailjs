/**
 * Who wants to hear of the trail. One job: tell them a moment later, when the code that runs now has let go. So nothing
 * that a listener does is taken for the work of a step.
 */
import { safely } from '../faults/index.ts';

export function createListeners<Event>(onFault: (fault: unknown) => unknown) {
  const listeners = new Set<(event: Event) => unknown>();
  return {
    subscribe(hear: (event: Event) => unknown) {
      const own = safely(hear, onFault); // each has its own, so that one can be there twice, and each can go
      listeners.add(own);
      return () => void listeners.delete(own);
    },
    tell(event: Event) {
      Object.freeze(event); // each of them hears the same
      for (const own of listeners) queueMicrotask(() => void (listeners.has(own) && own(event)));
    },
  };
}
