/**
 * Those who know what happened without the trail. One job: ask them before the trail goes on, so that everything stands
 * in its order. While one of them is asked, or writes, nobody is asked again.
 *
 * @param changed Hears when somebody cannot say any more what happened, and when it can again. What happened between the
 * two may be missing.
 */
import { atOnce, attempt } from '../faults/index.ts';

export function createOutside(onFault: (fault: unknown) => unknown, changed: (isRead: boolean) => void) {
  /** `isRead`: it could say what happened when it was asked last. */
  const all = new Set<{ readonly look: () => void; isRead: boolean }>();
  let isLooking = false;

  function lookAround() {
    if (isLooking) return;
    isLooking = true;
    for (const own of all) {
      const before = own.isRead;
      own.isRead = attempt(() => (atOnce(own.look()), true), false, onFault);
      if (own.isRead !== before) changed(own.isRead);
    }
    isLooking = false;
  }
  return {
    /** The trail goes on. */
    before: lookAround,
    /** Whether everybody could say what happened when they were asked last. */
    isRead: () => [...all].every((own) => own.isRead),
    listen(look: () => void) {
      const own = { look, isRead: true };
      all.add(own);
      return {
        /** Something has happened. Say it for each thing, and the trail is never behind. */
        heard: lookAround,
        /** Looks a last time. */
        stop() {
          lookAround();
          if (all.delete(own) && !own.isRead) changed(true);
        },
      };
    },
  };
}
