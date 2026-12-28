import assert from 'node:assert/strict';
import { test } from 'node:test';
import { watched } from './watched.ts';

/** `lock` was there once, and was taken away. */
const names = new Set(['order', 'sent', 'lock']);
/** What was noted when somebody looked in this way, and what came of it. */
function looked(look: (state: any) => unknown, given: Record<string, unknown> = { order: 'A', sent: true }) {
  const noted = new Set<string>();
  const found = look(watched(Object.freeze(given), names, (name) => noted.add(name)));
  return [found, [...noted]];
}

test('each name that somebody looks at is noted, whether it is there or not', () => {
  assert.deepEqual(
    looked((state) => [state.order, state.lock, state.mail]),
    [
      ['A', undefined, undefined],
      ['order', 'lock', 'mail'],
    ],
  );
});

test('there is no way to look past it', () => {
  for (const look of [
    (state: object) => 'lock' in state,
    (state: object) => Object.hasOwn(state, 'lock'),
    (state: object) => Object.prototype.propertyIsEnumerable.call(state, 'lock'),
  ])
    assert.deepEqual(looked(look), [false, ['lock']]);
});

test('whoever asks for all of them learns of each whether it is there', () => {
  assert.deepEqual(looked(Object.keys), [['order', 'sent'], [...names]]);
  assert.deepEqual(
    looked((state) => ({ ...state })),
    [{ order: 'A', sent: true }, [...names]],
  );
  assert.deepEqual(looked(JSON.stringify), ['{"order":"A","sent":true}', ['toJSON', ...names]]);
});

test('what every object has is not in it, and a sign of JavaScript is no name', () => {
  assert.deepEqual(
    looked((state) => [state.toString, 'toString' in state, state[Symbol.iterator]]),
    [[undefined, false, undefined], ['toString']],
  );
});

test('nobody can change it', () => {
  const given = { order: 'A' };
  const [state] = looked((all) => all, given) as [Record<string, unknown>];
  assert.throws(() => (state.order = 'B'), TypeError);
  assert.throws(() => delete state.order, TypeError);
  assert.throws(() => Object.defineProperty(state, 'order', { value: 'B' }), TypeError);
  assert.deepEqual(given, { order: 'A' });
});
