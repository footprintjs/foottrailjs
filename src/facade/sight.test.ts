import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore } from '../actions/index.ts';
import { actorOf } from '../actor/index.ts';
import type { TrailOptions } from '../steps/index.ts';
import { action, breaks, newCore } from '../testing/index.ts';
import { createSight } from './sight.ts';

function desk(options?: TrailOptions) {
  const own = newCore(options);
  const store = createStore();
  store.add('open', action({ writes: ['order'] }));
  const person = (name: string, changes: object = {}) => own.core.begin(name, { by: 'user' }).done(changes);
  return { ...own, store, person, sight: createSight(own.core, store, actorOf('agent')) };
}
const names = (rows: readonly { action: string }[]) => rows.map(({ action }) => action);

test('it says what can be done, what has happened since, and the state', () => {
  const { sight, person } = desk({ start: { order: 'A', card: '4111' }, redact: ['card'] });
  person('scroll');
  const { offers, happened, state } = sight.look();
  assert.deepEqual([names(offers), names(happened), state], [['open'], ['scroll'], { order: 'A', card: 'REDACTED' }]);
  assert.deepEqual(sight.look().happened, []);
  person('note', { note: 'hello' });
  assert.deepEqual(names(sight.look().happened), ['note']);
});

test('a step that is at work is there once, and once more when it says something', () => {
  const { sight, core } = desk();
  const step = core.begin('pay', { by: 'user' });
  step.landed({ asked: true });
  assert.deepEqual(names(sight.look().happened), ['pay']);
  step.done({ paid: true });
  const [{ action, ended }] = sight.look().happened;
  assert.deepEqual([action, ended], ['pay', 'done']);
});

test('after many other things it still hears of a payment that may have been made', () => {
  const { sight, core, person } = desk();
  const [slow, lost] = ['pay-slowly', 'pay'].map((name) => core.begin(name, { by: 'user' }));
  lost.noAnswer('The bank did not answer');
  for (let n = 0; n < 30; n += 1) person('scroll');
  slow.failed('The line broke'); // the last thing that has happened, though it began before all the rest
  const { happened, earlier } = sight.look();
  assert.deepEqual([names(happened).slice(0, 3), earlier], [['pay-slowly', 'pay', 'scroll'], 10]);
});

test('when nobody can say what happened, nothing can be done', () => {
  const { sight, core } = desk();
  core.listen(breaks());
  const { offers, notNow, happened } = sight.look();
  assert.deepEqual([offers, notNow[0].actions, names(happened)], [[], ['open'], ['outside']]);
});

test('what is news comes first, and all the rest keeps its order', () => {
  const { sight, store, person } = desk();
  for (const name of ['pay', 'send', 'print'])
    store.add(name, action({ needs: ({ state }) => (name === 'pay' || !!state.page) && 'No paper' }));
  sight.look();
  assert.deepEqual(names(sight.look().offers), ['open', 'send', 'print']);
  person('turn', { page: 2 });
  assert.deepEqual(sight.look().notNow, [{ why: ['No paper'], actions: ['send', 'print', 'pay'] }]);
});

test('when only news is told, it still knows all the rest', () => {
  const { sight, store, person } = desk();
  const small = action();
  store.add('small', small);
  store.add('send', action({ needs: ({ state }) => (state.order === 'B' ? 'B is sent' : 'No order') }));
  const { offers, notNow } = sight.look('', false);
  assert.deepEqual([names(offers), notNow.length], [['open', 'small'], 1], 'at first all is news');
  store.remove('small', small);
  store.add('large', action({ needs: () => 'Name it first' }));
  person('open', { order: 'B' });
  const news = [
    { why: ['It is not there any more.'], actions: ['small'] },
    { why: ['B is sent'], actions: ['send'] },
    { why: ['Name it first'], actions: ['large'] },
  ];
  const { offers: again, ...later } = sight.look('', false);
  assert.deepEqual([again, later.notNow, later.more], [[], news, undefined]);
  assert.deepEqual(sight.look('', false).notNow, [], 'and no second time');
  assert.deepEqual([names(sight.look().offers), sight.look().notNow], [['open'], news.slice(1)], 'but all of it when it asks'); // prettier-ignore
});

test('who asks for everything sees what there is, and hears nothing of what is not there any more', () => {
  const { sight, store } = desk();
  sight.look();
  store.remove('open', store.speaking('open')!);
  const { offers, notNow } = sight.look();
  assert.deepEqual([offers, notNow], [[], []]);
});

test('it is behind when other things can be done, or when something has changed that one of these uses', () => {
  const { sight, store, person } = desk();
  assert.ok(sight.isBehind(), 'it has never looked');
  sight.look();
  const save = action({ reads: ['order'] });
  store.add('save', save);
  assert.ok(sight.isBehind(), 'something has come');
  sight.look();
  assert.ok(!sight.isBehind());
  person('open', { order: 'B' });
  assert.ok(sight.isBehind(), 'it would save another order');
  sight.look('', false);
  store.remove('save', save);
  assert.ok(sight.isBehind(), 'something is there no more');
});
