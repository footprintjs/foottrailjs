import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBook } from './book.ts';
import type { Head, Word } from './types.ts';

const head = (id?: string) => ({ action: 'a', by: { kind: 'user', saidBy: 'app' }, at: 0, ...(id && { id }) }) as Head;
const word = (entry: string, ended?: Word['ended']): Word => ({ entry, ended, changed: [], reads: [entry] });

/** Two steps that overlap. */
function book() {
  const made = createBook();
  assert.deepEqual([made.open(head()).id, made.open(head()).id], ['a#0', 'a#1']);
  made.say(head('a#1'), word('a#1', 'done'));
  made.say(head('a#0'), word('a#0'));
  made.say(head('a#0'), word('a#2', 'done'));
  return made;
}

test('no number is used twice', () => {
  const { nextName } = createBook();
  assert.deepEqual([nextName('a'), nextName('b')], ['a#0', 'b#1']);
});

test('the steps stand in the order in which they began, each with its entries', () => {
  assert.deepEqual(
    book()
      .rows()
      .map(({ id, entries }) => [id, entries]),
    [
      ['a#0', ['a#0', 'a#2']],
      ['a#1', ['a#1']],
    ],
  );
});

test('nobody can change what it hands out, so a file and the trail go on as they are', () => {
  const opened = createBook({ steps: [{ head: head('a#0'), words: [word('a#0')] }], next: 1 });
  for (const page of [...book().pages(), ...opened.pages()])
    assert.ok([page.head, page.words, ...page.words].every((each) => Object.isFrozen(each)));
});

test('all that has happened, in its order, with the names that it touches', () => {
  const { open, say, moves } = createBook();
  open(head(), ['a']);
  open(head());
  const touched = () => moves().map((move) => [move.step, move.touched]);
  assert.deepEqual(touched(), [
    ['a#0', ['a']],
    ['a#1', undefined],
  ]);
  say(head('a#0'), { ...word('a#0'), changed: ['b'] });
  assert.deepEqual(touched()[0], ['a#0', ['a']], 'it is still at work, so it may change what it means to change');
  say(head('a#0'), { ...word('a#2', 'done'), changed: ['c'] });
  say(head('a#1'), { ...word('a#1', 'done'), isUntold: true });
  assert.deepEqual(touched(), [
    ['a#0', []],
    ['a#1', []],
    ['a#0', ['b']],
    ['a#0', ['c']],
    ['a#1', undefined],
  ]);
});

test('a step that was dropped is gone, and one that says something all the same did happen', () => {
  const made = createBook();
  made.open(head());
  made.drop('a#0');
  assert.deepEqual([made.rows(), made.row('a#0'), made.has('a#0'), made.hasSaid('a#0')], [[], undefined, false, false]);
  assert.deepEqual(made.moves()[0].touched, []);
  made.say(head('a#0'), word('a#0'));
  assert.deepEqual([made.row('a#0')!.entries, made.has('a#0')], [['a#0'], true]);
});

test('it goes on from a file', () => {
  const first = book();
  assert.equal(first.next(), 2);
  const opened = createBook({ steps: first.pages(), next: 3 });
  assert.deepEqual([opened.rows(), opened.nextName('a')], [first.rows(), 'a#3']);
  assert.deepEqual([...opened.reads()], [...first.reads()]);
  assert.deepEqual(opened.moves(), [{ step: 'a#0' }, { step: 'a#1' }]);
});
