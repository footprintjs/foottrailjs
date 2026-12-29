import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowOf } from './row.ts';
import type { Head, Word } from './types.ts';

const head: Head = { id: 'send#0', action: 'send', by: { kind: 'user', saidBy: 'app' }, at: 7, knowsReads: true };
const word = (more: Partial<Word>): Word => ({ entry: 'send#0', changed: [], reads: [], ...more });

test('a step that has said nothing is at work', () => {
  const { knowsReads: _, ...rest } = head;
  assert.deepEqual(rowOf(head, []), { ...rest, ended: 'at work', changed: [], reads: [], entries: [] });
});

test('it holds all that it has changed and read, each once', () => {
  const words = [
    word({ changed: ['order'], reads: ['a'] }),
    word({ entry: 'send#1', ended: 'done', changed: ['order', 'sent'], reads: ['a', 'b'] }),
  ];
  const { changed, reads, entries } = rowOf(head, words);
  assert.deepEqual(
    [changed, reads, entries],
    [
      ['order', 'sent'],
      ['a', 'b'],
      ['send#0', 'send#1'],
    ],
  );
});

test('the last end counts, and a word without one leaves it as it was', () => {
  const done = word({ ended: 'done', isUntold: true });
  const failed = word({ ended: 'failed', why: 'taken back' });
  const landed = word({ changed: ['order'] });
  const said = (...words: Word[]) => (({ ended, why, incomplete }) => [ended, why, incomplete])(rowOf(head, words));
  assert.deepEqual(said(done, landed), ['done', undefined, ['changed']]);
  assert.deepEqual(said(done, failed, landed), ['failed', 'taken back', ['changed']]);
});

test('`{}` says nothing more than what was said, so what nobody knows stays unknown until somebody names it', () => {
  const incomplete = (...words: Word[]) => rowOf(head, words).incomplete;
  const untold = word({ ended: 'no answer', isUntold: true });
  assert.deepEqual(incomplete(untold, word({ ended: 'failed' })), ['changed']);
  assert.equal(incomplete(untold, word({ ended: 'done', changed: ['paid'] })), undefined);
  assert.deepEqual(incomplete(word({ ended: 'done', changed: ['paid'] }), untold), ['changed']);
});

test('when something has changed and nobody has said what, that is missing, however it ends', () => {
  const incomplete = (...words: Word[]) => rowOf(head, words).incomplete;
  const landed = word({ isUntold: true, unseen: ['changes'] });
  assert.deepEqual(incomplete(landed), ['changed']);
  assert.deepEqual(incomplete(landed, word({ ended: 'done' })), ['changed'], '`{}` says: nothing more');
  assert.equal(incomplete(landed, word({ ended: 'done', changed: ['paid'] })), undefined);
  assert.deepEqual(incomplete(word({ ended: 'done', changed: ['paid'] }), landed), ['changed'], 'it came later');
});

test('it names what cannot be written down, of the beginning and of each word', () => {
  const { unseen } = rowOf({ ...head, unseen: ['input'] }, [word({ unseen: ['a'] }), word({ unseen: ['a', 'b'] })]);
  assert.deepEqual(unseen, ['input', 'a', 'b']);
});

test('it says which list may lack something, as nobody said all of it', () => {
  const { reads, incomplete } = rowOf({ ...head, knowsReads: undefined }, [word({ reads: ['a'] })]);
  assert.deepEqual([reads, incomplete], [['a'], ['reads']]);
  assert.deepEqual(rowOf({ ...head, knowsReads: undefined }, [word({ ended: 'done', isUntold: true })]).incomplete, [
    'changed',
    'reads',
  ]);
  assert.ok(!('incomplete' in rowOf(head, [word({ ended: 'done' })])));
});
