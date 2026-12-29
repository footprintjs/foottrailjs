import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createKnowing } from './knowing.ts';

/** Each step touches one name: its own. */
function trail(...steps: string[]) {
  const moves: { step: string; touched?: string[] }[] = steps.map((step) => ({ step, touched: [step] }));
  const dropped = new Set<string>();
  const knowing = createKnowing(
    () => moves,
    (step) => !dropped.has(step),
  );
  return {
    ...knowing,
    looks: (...offers: [name: string, offer: unknown][]) => knowing.looks(offers),
    news: () => [...(knowing.news() ?? ['it could be anything'])],
    happens: (step: string) => void moves.push({ step, touched: [step] }),
    /** Nobody says what it has changed. */
    isUntold: (step: string) => void moves.push({ step }),
    drop: (step: string) => void dropped.add(step),
    asks: () => {
      const hears = knowing.asks();
      return (step: string, upTo = moves.length) => hears(step, upTo);
    },
  };
}

test('it knows nothing of what was there before, until it looks', () => {
  const { news, looks, happens } = trail('a', 'b');
  assert.deepEqual(news(), ['a', 'b']);
  looks();
  assert.deepEqual(news(), []);
  happens('a');
  assert.deepEqual(news(), ['a']);
});

test('when nobody knows what one of them has changed, it could be anything, until it looks', () => {
  const { news, looks, happens, isUntold } = trail('a');
  isUntold('b');
  assert.deepEqual(news(), ['it could be anything']);
  looks();
  happens('a');
  assert.deepEqual(news(), ['a']);
});

test('what has happened since is there once for each step, its own too', () => {
  const { happened, looks, asks, happens, drop } = trail('a');
  assert.deepEqual(happened(), ['a']);
  looks();
  assert.deepEqual(happened(), []);
  for (const step of ['mine', 'a', 'refused', 'mine']) happens(step);
  asks()('mine');
  drop('refused');
  assert.deepEqual(happened(), ['mine', 'a']);
});

test('what it does itself is news until it has heard how it went, and what others do meanwhile stays news', () => {
  const { news, asks, happens } = trail();
  const hears = asks();
  for (const step of ['mine', 'a', 'mine']) happens(step);
  assert.deepEqual(news(), ['mine', 'a']);
  hears('mine');
  assert.deepEqual(news(), ['a']);
});

test('what its own step says after it has heard how it went is news', () => {
  const { news, asks, looks, happens } = trail('a', 'b', 'c');
  looks();
  happens('mine');
  asks()('mine');
  assert.deepEqual(news(), []);
  happens('mine');
  assert.deepEqual(news(), ['mine']);
});

test('it hears of its step up to a place, and what the step has said after that is news', () => {
  const { news, asks } = trail('mine', 'mine');
  asks()('mine', 1);
  assert.deepEqual(news(), ['mine']);
});

test('whoever looks waits no longer for what it has asked for before, whether that had begun or not', () => {
  const { news, asks, looks, happens } = trail('mine');
  const [hears, hearsLate] = [asks(), asks()];
  looks();
  assert.deepEqual(news(), []);
  happens('mine');
  hears('mine');
  happens('late');
  hearsLate('late');
  assert.deepEqual(news(), ['mine', 'late'], 'its look is older than that');
});

test('under each name it knows what its last look has told, and nothing older', () => {
  const { looks, isTold } = trail();
  const [first, second] = [{}, {}];
  assert.ok(!isTold('window', first), 'nothing yet');
  looks(['window', first], ['button', 7]);
  assert.deepEqual([isTold('window', first), isTold('window', second), isTold('button', 7)], [true, false, true]);
  looks(['window', second]);
  assert.deepEqual([isTold('window', first), isTold('window', second), isTold('button', 7)], [false, true, false]);
});
