/** Something that may break beside the work of the app. One job: take it, or else the other one, and tell what broke. */

/** Hears what broke. */
export type OnFault = (fault: unknown) => unknown;

/** @param onFault Without it, nobody has to hear of it. */
export function attempt<Value, Other>(take: () => Value, other: Other, onFault?: OnFault) {
  try {
    return take();
  } catch (fault) {
    onFault?.(fault);
    return other;
  }
}
