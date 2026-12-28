import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actionOf } from './shape.ts';
import type { Action } from './types.ts';

const ran = (action: Action) => action.run!(undefined, undefined as never);

test('an action is what it was when it was added', () => {
  const reads = ['order'];
  const given = { does: 'Sends', reads, writes: reads, run: () => 'first' };
  const action = actionOf('send', given);
  given.run = () => 'second';
  given.does = 'Deletes';
  reads.push('card');
  assert.deepEqual([action.does, action.reads, action.writes, ran(action)], ['Sends', ['order'], ['order'], 'first']);
  for (const kept of [action, action.reads, action.writes]) assert.ok(Object.isFrozen(kept));
});

test('it has only the parts that were given, and what it takes stays the very thing', () => {
  const takes = new Map();
  const action = actionOf('send', { does: 'Sends', takes, check: undefined });
  assert.deepEqual(Object.keys(action), ['does', 'takes']);
  assert.equal(action.takes, takes);
});

test('an action of a class keeps its own, and can have more', () => {
  class Send implements Action {
    does = 'Sends';
    color = 'red';
    #to = 'Ann';
    run() {
      return this.#to;
    }
  }
  const action = actionOf('send', new Send());
  assert.deepEqual([ran(action), 'color' in action], ['Ann', false]);
});

test('a rule with a wrong name is refused when it is added, or nobody would miss it', () => {
  const chek = () => false;
  assert.throws(() => actionOf('send', { does: 'Sends', chek } as never), /send has a part that nobody knows: chek/);
});

test('what is of a wrong kind is refused too', () => {
  for (const wrong of [{ run: 'now' }, { check: [] }, { needs: 'an order' }, { reads: 'order' }, { writes: 7 }])
    assert.throws(() => actionOf('send', { does: 'Sends', ...wrong } as never), TypeError, JSON.stringify(wrong));
  for (const wrong of [undefined, {}, { does: 7 }])
    assert.throws(() => actionOf('send', wrong as never), /Say what send does/);
});

test('only `true` says that it fits at any time', () => {
  const anyTime = (given: unknown) => actionOf('send', { does: 'Sends', anyTime: given } as never).anyTime;
  assert.deepEqual([true, false, 'no', undefined].map(anyTime), [true, undefined, undefined, undefined]);
});

test('its name is one that a step can have', () => {
  for (const name of ['', 'a#1', 'joined', 'outside'])
    assert.throws(() => actionOf(name, { does: 'Sends' }), TypeError);
});
