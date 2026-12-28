import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore, type Refusal } from '../actions/index.ts';
import type { TrailOptions } from '../steps/index.ts';
import { action, breaks, newCore } from '../testing/index.ts';
import { createAgent } from './agent.ts';

function desk(options?: TrailOptions) {
  const own = newCore(options);
  const store = createStore();
  store.add('open', action({ reads: [], writes: ['order'], tells: () => ({ changes: { order: 'B' } }) }));
  const person = (name: string, changes: object = {}) => own.core.begin(name, { by: 'user' }).done(changes);
  return { ...own, store, person, agent: createAgent(own.core, store, 'agent') };
}
const names = (rows: readonly { id: string }[]) => rows.map(({ id }) => id);

test('`look` says what can be done, what has happened since, and the state', () => {
  const { agent, person } = desk({ start: { order: 'A', card: '4111' }, redact: ['card'] });
  person('scroll');
  const { offers, happened, state } = agent.look();
  assert.deepEqual([offers.map(({ action }) => action), names(happened), state], [['open'], ['scroll#0'], { order: 'A', card: 'REDACTED' }]); // prettier-ignore
  assert.deepEqual(names(agent.look().happened), []);
  person('note', { note: 'hello' });
  assert.deepEqual(names(agent.look().happened), ['note#1']);
});

test('a step that is at work is there once, and once more when it says something', () => {
  const { agent, core } = desk();
  const step = core.begin('pay', { by: 'user' });
  step.landed({ asked: true });
  assert.deepEqual(names(agent.look().happened), ['pay#0']);
  step.done({ paid: true });
  const [{ id, ended }] = agent.look().happened;
  assert.deepEqual([id, ended], ['pay#0', 'done']);
});

test('it has to look first: what it has not seen could be anything', async () => {
  const { agent } = desk();
  assert.equal((await agent.ask('open')).refused, 'gone on');
  agent.look();
  assert.equal((await agent.ask('open')).ended, 'done');
});

test('all is in there, whatever it is about, and what it has done itself too', async () => {
  const { agent, person } = desk();
  agent.look();
  await agent.ask('open');
  person('scroll');
  assert.deepEqual(names(agent.look().happened), ['open#0', 'scroll#1']);
});

test('so it sees what came of its question, also when only the app has heard that', async () => {
  const { agent, store } = desk();
  store.add('send', action({ confirm: () => 'Send it?' }));
  agent.look();
  const { yes } = (await agent.ask('send')) as Refusal;
  assert.deepEqual(names(agent.look().happened), []);
  await yes!();
  assert.deepEqual(names(agent.look().happened), ['send#0']);
});

test('to look opens the way that something new had closed', async () => {
  const { agent, person } = desk({ start: { order: 'A' } });
  person('close', { order: undefined });
  assert.equal((await agent.ask('open')).refused, 'gone on');
  agent.look();
  assert.equal((await agent.ask('open')).ended, 'done');
});

test('what it was offered is what it gets, and it sees another one when it looks again', async () => {
  const { agent, store } = desk();
  assert.equal(agent.look().offers[0].does, 'Sends');
  store.add('open', action({ does: 'Opens another one' }));
  assert.equal((await agent.ask('open')).refused, 'gone on');
  assert.equal(agent.look().offers[0].does, 'Opens another one');
  assert.equal((await agent.ask('open')).ended, 'done');
});

test('two agents do not know of each other, unless they look', async () => {
  const { agent, core, store } = desk();
  const other = createAgent(core, store, { kind: 'agent', id: 'other' });
  for (const { look } of [agent, other]) look();
  await other.ask('open');
  assert.equal((await agent.ask('open')).refused, 'gone on');
  assert.deepEqual(names(agent.look().happened), ['open#0']);
});

test('it knows of what happened without the list, and asks for that once', () => {
  const { agent, core, store } = desk();
  for (const name of ['send', 'print']) store.add(name, action({ needs: ({ state }) => !state.order && 'None' }));
  let looks = 0;
  core.listen(() => looks++ || core.begin('pick', { by: 'user' }).done({ order: 'C' }));
  const { offers, happened, state } = agent.look();
  assert.deepEqual([offers.filter(({ refused }) => refused), names(happened), state], [[], ['pick#0'], { order: 'C' }]);
  assert.equal(looks, 1);
});

test('when nobody can say what happened, nothing can be done', () => {
  const { agent, core } = desk();
  core.listen(breaks());
  const { offers, happened } = agent.look();
  assert.deepEqual([offers[0].refused, happened[0].action], ['cannot tell', 'outside']);
});

test('its steps say which run it was, and which call in it', async () => {
  const { core, store, rows } = desk();
  const agent = createAgent(core, store, { kind: 'agent', run: 'r1' });
  agent.look();
  await agent.ask('open', undefined, 'c1');
  await agent.ask('open');
  const calls = rows().map(({ by: { run, call } }) => [run, call]);
  assert.deepEqual(calls, [
    ['r1', 'c1'],
    ['r1', undefined],
  ]);
});

test('nobody else asks', () => {
  const { core, store } = desk();
  for (const wrong of ['user', 'unknown', undefined, {}])
    assert.throws(() => createAgent(core, store, wrong as never), TypeError);
});
