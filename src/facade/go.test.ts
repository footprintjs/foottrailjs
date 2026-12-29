import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Action, Heard } from '../actions/index.ts';
import type { TrailOptions } from '../steps/index.ts';
import { action, breaks, newCore, soon } from '../testing/index.ts';
import { go } from './go.ts';

/** Does it, and gives back what came of it. */
function went(given: Partial<Action>, options: TrailOptions = {}) {
  const own = newCore(options);
  const by = { kind: 'user', saidBy: 'app' } as const;
  const heard: Heard[] = [];
  const step = own.core.begin('send', { by });
  const wish = { name: 'send', action: action(given), by, input: 'Ann' };
  let answer: unknown;
  try {
    answer = go(own.core, wish, step, (each) => heard.push(each));
  } catch (error) {
    answer = error;
  }
  return { ...own, answer, heard: heard[0], row: own.rows()[0], step };
}

test('the function gets its input and its step, and the step says how it went, in each way that there is', () => {
  const run: Action['run'] = (input, step) => [input, step.id];
  const { answer, row } = went({ run, tells: ([to]) => ({ changes: { to } }) });
  assert.deepEqual([answer, row.ended, row.changed], [['Ann', 'send#0'], 'done', ['to']]);
  const ended = (told: object) => (({ ended, why }) => [ended, why])(went({ tells: () => told }).row);
  assert.deepEqual(ended({ failed: 'cut' }), ['failed', 'cut']);
  assert.deepEqual(ended({ noAnswer: 'gone' }), ['no answer', 'gone']);
});

test('whoever waits hears how it went before the answer comes back', () => {
  assert.deepEqual(went({ tells: () => ({ say: 'Sent', changes: {} }) }).heard, {
    ended: 'done',
    step: 'send#0',
    say: 'Sent',
    changes: {},
  });
  const error = new Error('cut');
  const { heard, answer } = went({ run: breaks(error) });
  assert.deepEqual([heard.ended, heard.why, answer], ['failed', 'cut', error]);
});

test('when the app itself says no, no step is left, and everybody hears its words', async () => {
  const no = { code: 7, text: 'Locked' };
  const { rows, refused, heard } = went({ tells: () => ({ refused: no, say: 'Try later' }) });
  assert.deepEqual(heard, { refused: 'by the app', why: [no], say: 'Try later' });
  await soon();
  assert.deepEqual([rows(), refused()], [[], [['send', 'by the app', [no]]]]);
  assert.deepEqual(went({ tells: () => ({ refused: ['Locked', 'Too late'] }) }).heard.why, ['Locked', 'Too late']);
});

test('so it is for a person too, and the listeners hear of it, as they have heard that it began', async () => {
  const { core, rows, events } = newCore();
  const wish = { name: 'send', action: action({ tells: () => ({ refused: 'Locked' }) }), by: { kind: 'user', saidBy: 'app' } } as const; // prettier-ignore
  go(core, wish, core.begin('send', { by: 'user' }));
  await soon();
  const [began, no] = events;
  assert.deepEqual([rows(), began.type === 'step' && began.step.id], [[], 'send#0']);
  assert.deepEqual(no, { type: 'refused', action: 'send', by: wish.by, refused: 'by the app', why: ['Locked'], id: 'send#0' }); // prettier-ignore
});

test('but when it has changed something already, it did happen', () => {
  const { row, heard } = went({ run: (_, { landed }) => landed({ paid: true }), tells: () => ({ refused: 'Locked' }) });
  assert.deepEqual([row.ended, row.why, row.changed], ['failed', 'Locked', ['paid']]);
  assert.deepEqual([heard.ended, heard.ended && heard.changes], ['failed', 'not known']);
});

test('what is hidden is hidden in all that the app says', async () => {
  const card = { card: '4111', id: 7 };
  const covered = { card: 'REDACTED', id: 7 };
  const options = { redact: ['card'] };
  assert.deepEqual(went({ tells: () => ({ say: card }) }, options).heard.say, covered);
  const { heard, refused } = went({ tells: () => ({ refused: card, say: card }) }, options);
  await soon();
  assert.deepEqual([heard.why, heard.say, refused()], [[covered], covered, [['send', 'by the app', [covered]]]]);
});

test('a text that was thrown is no sentence of the app, nor is a list of them, as it can hold what is hidden', () => {
  const text = 'No user ann@example.org';
  const whyOf = (thrown: unknown, options?: TrailOptions) => went({ run: breaks(thrown) }, options).row.why;
  for (const thrown of [text, [text], new Error(text), { message: text }])
    assert.deepEqual([whyOf(thrown), whyOf(thrown, { redact: ['mail'] })], [text, 'Error']);
});

test('a function that writes into its step spoils nothing: the step ends, and whoever waits hears how', async () => {
  const run = (_: unknown, step: object) => void Object.assign(step, { id: 'my own', done: 1, failed: 1, noAnswer: 1 });
  for (const [told, ended] of [
    [{}, 'done'],
    [{ failed: 'cut' }, 'failed'],
    [{ noAnswer: 'gone' }, 'no answer'],
  ] as const) {
    const { row, heard } = went({ run, tells: () => told });
    assert.deepEqual([row.ended, heard.ended, heard.ended && heard.step], [ended, ended, 'send#0']);
  }
  const refused = { tells: () => ({ refused: 'Locked' }) };
  const { rows, events } = went({ run, ...refused });
  await soon();
  const last = events.at(-1)!;
  assert.deepEqual([rows(), last.type === 'refused' && last.id], [[], 'send#0']);
  const pays: Action['run'] = (input, step) => (step.landed({ paid: true }), run(input, step));
  assert.equal(went({ run: pays, ...refused }).row.ended, 'failed', 'it did happen');
});

test('what the app says to somebody is not hidden because of how that is called', () => {
  const { heard } = went({ tells: () => ({ refused: 'Locked', say: 'Try later' }) }, { redact: ['why', 'say'] });
  assert.deepEqual([heard.why, heard.say], [['Locked'], 'Try later']);
});

test('what nobody can hand on is not heard, and the app is told', () => {
  const odd = new Map();
  const { heard, faults } = went({ tells: () => ({ say: odd }) });
  assert.deepEqual([heard.ended, 'say' in heard, faults.length], ['done', false, 1]);
  const no = went({ tells: () => ({ refused: odd }) });
  assert.deepEqual([no.heard, no.faults.length], [{ refused: 'by the app', why: [] }, 1]);
});

test('an answer that nobody can read is no success, nor one that is told later', () => {
  const later = (async () => ({ failed: 'cut' })) as never;
  for (const tells of [(answer: any) => answer.not.there, later]) {
    const { row, faults } = went({ run: () => null, tells });
    assert.deepEqual([row.ended, row.why], ['no answer', 'It answered, and nobody could read the answer.']);
    assert.equal(faults.length, 1);
  }
});
