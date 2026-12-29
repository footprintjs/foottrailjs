/** Something long. One job: say only its beginning, or something else in its place. */
import { attempt } from '../faults/index.ts';

const MOST_LETTERS = { text: 300, value: 1000 };

export function briefText(text: string): string {
  const letters = [...text]; // a sign of two halves stays whole
  return letters.length > MOST_LETTERS.text ? `${letters.slice(0, MOST_LETTERS.text - 1).join('')}…` : text;
}

/** The app can have changed it, so that JSON cannot write it any more. No answer gets lost over that. */
export const briefValue = (value: unknown, instead: string): unknown =>
  attempt(() => (JSON.stringify(value) ?? '').length > MOST_LETTERS.value, true) ? instead : value;
