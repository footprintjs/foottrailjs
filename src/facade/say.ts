/** What the app says, as others may hear it. One job: nothing hidden gets out, and nothing that nobody can hand on. */
import { plainCopy } from '../data/index.ts';
import { attempt } from '../faults/index.ts';
import { kindOf } from '../words/index.ts';
import type { Core } from './core.ts';

/** When it is no plain data, nobody can hand it on. */
export function tellable({ hiding, onFault }: Core, word: unknown) {
  const copy = attempt(() => plainCopy(word), undefined, onFault);
  return hiding.cover('', copy);
}

/** The app has answered, and nobody can say what. */
export const UNREAD = { ended: 'no answer', why: 'It answered, and nobody could read the answer.' } as const;

/** What was thrown is no sentence of the app's own, so when anything is hidden, only its kind is told. */
export const thrown = ({ hiding }: Core, error: unknown): unknown => (hiding.names.length ? kindOf(error) : error);
