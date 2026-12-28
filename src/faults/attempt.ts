/** Something that may break beside the work of the app. One job: take it, or else the other one, and tell what broke. */

/** @param onFault Without it, nobody has to hear of it. */
export function attempt<Value, Other>(take: () => Value, other: Other, onFault?: (fault: unknown) => unknown) {
  try {
    return take();
  } catch (fault) {
    onFault?.(fault);
    return other;
  }
}
