/** Why it broke, in words. One job: keep the app's own sentences, and of an error only what may be told. */
import { attempt } from '../faults/index.ts';

/** Of what was thrown only its kind, such as `RangeError`. */
export const kindOf = (thrown: unknown) => attempt(() => (thrown instanceof Error ? thrown.name : 'Error'), 'Error');

function wordsOf(error: any, isHiding: boolean): unknown {
  const own = [error].flat();
  if (own.length && own.every((each) => typeof each === 'string')) return own.join(' ');
  return isHiding ? error instanceof Error && error.name : error?.message;
}

/**
 * It never throws, whatever somebody has thrown.
 *
 * @param isHiding Something is hidden. The text of an error can hold it, so only the kind of the error is kept.
 */
export function whyOf(error: unknown, isHiding: boolean): string {
  const said = attempt(() => wordsOf(error, isHiding), '');
  return typeof said === 'string' && said ? said : 'It broke, and did not say why.';
}
