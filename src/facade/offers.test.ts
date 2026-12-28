import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore } from '../actions/index.ts';
import { actorOf } from '../actor/index.ts';
import { action, breaks, newCore } from '../testing/index.ts';
import { offers } from './offers.ts';

test('it says of each action what it does, and what has to come first. Nothing runs, and no input is judged', () => {
  const { core, rows } = newCore({ start: { order: '' } });
  const store = createStore();
  const run = () => assert.fail();
  store.add('open', action({ run, takes: { id: 'text' }, check: breaks(), confirm: breaks() }));
  store.add('send', action({ run, needs: ({ state }) => !state.order && 'Choose an order', writes: ['sent'] }));
  store.add('print', action({ run: undefined }));
  const own = { does: 'Sends', reads: [] as string[] };
  assert.deepEqual(offers(core, store, actorOf('agent')), [
    { action: 'open', ...own, takes: { id: 'text' }, writes: [] },
    { action: 'send', ...own, writes: ['sent'], refused: 'not now', why: ['Choose an order'] },
    { action: 'print', ...own, writes: [], refused: 'not now', why: ['The app has nothing to run for it now.'] },
  ]);
  assert.deepEqual(rows(), []);
});

test('a rule knows who looks', () => {
  const { core } = newCore();
  const store = createStore();
  store.add('send', action({ needs: ({ by }) => `Not for ${by.id}` }));
  assert.deepEqual(offers(core, store, actorOf({ kind: 'user', id: 'Ann' }))[0].why, ['Not for Ann']);
});

test('when nobody can tell, an agent hears that, and a person goes on, so their button stays as it is', () => {
  const { core } = newCore();
  const store = createStore();
  store.add('send', action({ needs: breaks() }));
  store.add('print', action({ run: undefined }));
  const refused = (who: 'user' | 'agent') => offers(core, store, actorOf(who)).map((offer) => offer.refused);
  assert.deepEqual([refused('agent'), refused('user')], [['cannot tell', 'not now'], [undefined, 'not now']]); // prettier-ignore
  core.listen(breaks());
  core.before();
  assert.deepEqual([refused('agent'), refused('user')], [['cannot tell', 'cannot tell'], [undefined, undefined]]); // prettier-ignore
});
