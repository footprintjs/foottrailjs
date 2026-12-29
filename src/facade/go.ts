/**
 * Something is done. One job: the app's own function runs in the same moment, and the step says how it went. It is the
 * same way for everybody.
 */
import { heardOf, type Heard } from '../actions/index.ts';
import { noOf } from '../checks/index.ts';
import { onlyGiven, plainCopy } from '../data/index.ts';
import { attempt } from '../faults/index.ts';
import type { Step } from '../steps/index.ts';
import { follow, howOf, kindOf, type How } from '../words/index.ts';
import type { Core } from './core.ts';
import { refuse, type Wish } from './wish.ts';

const NO_ANSWER: How = { ended: 'no answer', why: 'It answered, and nobody could read the answer.' };

/** What the app says, as others may hear it. When it is no plain data, nobody can hand it on. */
function tellable({ hiding, onFault }: Core, word: unknown) {
  const copy = attempt(() => plainCopy(word), undefined, onFault);
  return hiding.cover('', copy);
}

/** @param hear Hears how it went, before the answer comes back. */
export function go(core: Core, wish: Wish, step: Step, hear?: (heard: Heard) => void): unknown {
  const { book, memory, onFault } = core;
  const { id, done, failed, noAnswer } = step; // before the function has it, as it could write into it
  function ends({ ended, why, changes, say }: How) {
    if (ended === 'refused') {
      book.drop(id);
      const no = noOf('by the app', [tellable(core, why) ?? []].flat());
      const heard = refuse(core, wish, onlyGiven({ ...no, say: tellable(core, say) }), id);
      return hear?.(heard);
    }
    if (ended === 'done') done(changes as object);
    if (ended === 'failed') failed(why, changes as object);
    if (ended === 'no answer') noAnswer(why as string, changes as object);
    hear?.(heardOf(book.row(id)!, tellable(core, say), memory.state()));
  }
  return follow(() => wish.action.run!(wish.input, step), {
    finished: (answer) => ends(attempt(() => howOf(wish.action.tells?.(answer), book.hasSaid(id)), NO_ANSWER, onFault)),
    // What was thrown is no sentence of the app's own, so when anything is hidden, only its kind is told.
    broke: (error) => ends({ ended: 'failed', why: core.hiding.names.length ? kindOf(error) : error }),
  });
}
