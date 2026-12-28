import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actorOf } from './actor.ts';

test('the kind alone is enough, and the app says so', () => {
  assert.deepEqual(actorOf('agent'), { kind: 'agent', saidBy: 'app' });
});

test('it keeps who it is, which run of an agent, and for whom', () => {
  const agent = actorOf({ kind: 'agent', id: 'helper', run: 'r1', call: 'c1', for: 'user', saidBy: 'browser' });
  const user = { kind: 'user', saidBy: 'app' };
  assert.deepEqual(agent, { kind: 'agent', id: 'helper', run: 'r1', call: 'c1', for: user, saidBy: 'browser' });
  assert.deepEqual(actorOf(agent), agent);
  assert.ok(Object.isFrozen(agent));
});

test('nothing else is kept, so nothing private comes in with it', () => {
  assert.deepEqual(actorOf({ kind: 'user', mail: 'a@b' } as never), { kind: 'user', saidBy: 'app' });
});

test('what makes no sense is refused', () => {
  for (const wrong of ['robot', undefined, null, {}, { kind: 'robot' }, { kind: 'user', id: 7 }])
    assert.throws(() => actorOf(wrong as never), TypeError);
});
