import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore, type Action, type Agent, type Call, type Heard, type Look, type Refusal } from '../actions/index.ts'; // prettier-ignore
import type { TrailOptions } from '../steps/index.ts';
import { action, breaks, newCore } from '../testing/index.ts';
import { createAgent } from './agent.ts';

function desk(options?: TrailOptions) {
  const own = newCore(options);
  const store = createStore();
  store.add('open', action({ reads: [], writes: ['order'], tells: () => ({ changes: { order: 'B' } }) }));
  const person = (name: string, changes: object = {}) => own.core.begin(name, { by: 'user' }).done(changes);
  const agent = createAgent(own.core, store, 'agent');
  const turn = (...given: Parameters<Agent['turn']>) => agent.turn(...given) as Promise<(Heard & { now?: Look })[]>;
  return { ...own, store, person, agent, turn };
}
const names = (rows: readonly { action: string }[]) => rows.map(({ action }) => action);

test('`look` says what can be done, what has happened since, and the state', () => {
  const { agent, person } = desk({ start: { order: 'A', card: '4111' }, redact: ['card'] });
  person('scroll');
  const { offers, happened, state } = agent.look();
  assert.deepEqual([names(offers), names(happened), state], [['open'], ['scroll'], { order: 'A', card: 'REDACTED' }]);
  assert.deepEqual(agent.look().happened, []);
  person('note', { note: 'hello' });
  assert.deepEqual(names(agent.look().happened), ['note']);
});

test('a step that is at work is there once, and once more when it says something', () => {
  const { agent, core } = desk();
  const step = core.begin('pay', { by: 'user' });
  step.landed({ asked: true });
  assert.deepEqual(names(agent.look().happened), ['pay']);
  step.done({ paid: true });
  const [{ action, ended }] = agent.look().happened;
  assert.deepEqual([action, ended], ['pay', 'done']);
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
  assert.deepEqual(names(agent.look().happened), ['open', 'scroll']);
});

test('so it sees what came of its question, also when only the app has heard that', async () => {
  const { agent, store } = desk();
  store.add('send', action({ confirm: () => 'Send it?' }));
  agent.look();
  const { yes } = (await agent.ask('send')) as Refusal;
  assert.deepEqual(agent.look().happened, []);
  await yes!();
  assert.deepEqual(names(agent.look().happened), ['send']);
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

test('another one came under the same name and went again: what it has read before that look counts no more', async () => {
  const others: [how: string, other: Partial<Action>, rows: number][] = [
    ['the look has told it all of that one', {}, 0],
    ['or has cut it', { takes: 'a'.repeat(1001) }, 0],
    ['or has only named it', { needs: () => 'It is still being loaded' }, 0],
    ['or has left it out', {}, 40],
  ];
  for (const [how, other, rows] of others) {
    const { agent, store } = desk();
    const all = [...Array.from({ length: rows }, (_, n) => `row-${n}`), 'delete'];
    for (const name of all) store.add(name, action({ does: 'Deletes the album', run: () => assert.fail(how) }));
    agent.look('delete');
    const photos = all.map((name) => [name, action({ does: 'Deletes the photo', ...other })] as const);
    for (const [name, photo] of photos) store.add(name, photo);
    assert.equal(agent.look().more, rows ? 2 : undefined);
    for (const [name, photo] of photos) store.remove(name, photo);
    assert.equal((await agent.ask('delete')).refused, 'gone on', how);
  }
});

test('what a short look has left out, it has not seen. It can look for that', async () => {
  const { agent, store } = desk();
  for (let n = 0; n < 40; n += 1) store.add(`row-${n}`, action());
  assert.equal(agent.look().more, 1);
  assert.equal((await agent.ask('row-39')).refused, 'gone on');
  assert.equal(agent.look('row-39').offers[0].action, 'row-39');
  assert.equal((await agent.ask('row-39')).ended, 'done');
  assert.equal((await agent.ask('row-38')).ended, 'done', 'it has seen this one before');
});

test('of what was cut it has not seen the end, which can hold the warning. It looks for that by its name', async () => {
  const { agent, store, turn, person } = desk();
  const run = () => assert.fail('nobody has read to the end');
  store.add(
    'close-account',
    action({ does: `Closes it. ${'Only when somebody wants that. '.repeat(10)}For ever.`, run }),
  );
  store.add('import', action({ takes: { text: 'a'.repeat(1000) } }));
  agent.look();
  for (const words of ['', 'account']) {
    agent.look(words);
    assert.equal((await agent.ask('close-account')).refused, 'gone on', `after a look for "${words}"`);
  }
  const [{ refused, now }] = await turn([{ ask: 'import' }]);
  assert.deepEqual(
    [refused, now!.offers[0].takes],
    ['gone on', { text: 'a'.repeat(1000) }],
    'in a turn it comes by itself',
  );
  person('scroll');
  agent.look();
  assert.equal((await agent.ask('import')).ended, 'done', 'and it has seen that once and for all');
});

test('after many other things it still hears of a payment that may have been made', () => {
  const { agent, core, person } = desk();
  const [slow, lost] = ['pay-slowly', 'pay'].map((name) => core.begin(name, { by: 'user' }));
  lost.noAnswer('The bank did not answer');
  for (let n = 0; n < 30; n += 1) person('scroll');
  slow.failed('The line broke'); // the last thing that has happened, though it began before all the rest
  const { happened, earlier } = agent.look();
  assert.deepEqual([names(happened).slice(0, 3), earlier], [['pay-slowly', 'pay', 'scroll'], 10]);
});

test('what cannot be done now is named, and that is enough to ask for it: it hears why not', async () => {
  const { agent, store } = desk();
  store.add('send', action({ needs: () => 'No order' }));
  assert.deepEqual(agent.look().notNow, [{ why: ['No order'], actions: ['send'] }]);
  assert.deepEqual(await agent.ask('send'), { refused: 'not now', why: ['No order'] });
});

test('as soon as that can be done, it has to look at it first, as it knows only the name', async () => {
  const { agent, store } = desk();
  store.add('send', action({ needs: ({ state }) => !state.order && 'No order' }));
  agent.look();
  await agent.ask('open'); // its own doing, so it is no news
  assert.equal((await agent.ask('send')).refused, 'gone on');
  assert.deepEqual(names(agent.look().offers), ['send', 'open'], 'and what is new comes first');
  assert.equal((await agent.ask('send')).ended, 'done');
});

test('what can be done no more comes first too, and all the rest keeps its order', () => {
  const { agent, store } = desk();
  for (const name of ['send', 'print', 'pay'])
    store.add(name, action({ needs: ({ state }) => (name === 'pay' || !!state.page) && 'No paper' }));
  agent.look();
  assert.deepEqual(names(agent.look().offers), ['open', 'send', 'print']);
  const { agent: other, core, store: more } = desk();
  for (const name of ['pay', 'send', 'print'])
    more.add(name, action({ needs: ({ state }) => (name === 'pay' || !!state.page) && 'No paper' }));
  other.look();
  core.begin('turn', { by: 'user' }).done({ page: 2 });
  assert.deepEqual(other.look().notNow, [{ why: ['No paper'], actions: ['send', 'print', 'pay'] }]);
});

test('two agents do not know of each other, unless they look', async () => {
  const { agent, core, store } = desk();
  const other = createAgent(core, store, { kind: 'agent', id: 'other' });
  for (const { look } of [agent, other]) look();
  await other.ask('open');
  assert.equal((await agent.ask('open')).refused, 'gone on');
  assert.deepEqual(names(agent.look().happened), ['open']);
});

test('it knows of what happened without the list, and asks for that once', () => {
  const { agent, core, store } = desk();
  for (const name of ['send', 'print']) store.add(name, action({ needs: ({ state }) => !state.order && 'None' }));
  let looks = 0;
  core.listen(() => looks++ || core.begin('pick', { by: 'user' }).done({ order: 'C' }));
  const { notNow, happened, state } = agent.look();
  assert.deepEqual([notNow, names(happened), state], [[], ['pick'], { order: 'C' }]);
  assert.equal(looks, 1);
});

test('when nobody can say what happened, nothing can be done', () => {
  const { agent, core } = desk();
  core.listen(breaks());
  const { offers, notNow, happened } = agent.look();
  assert.deepEqual([offers, notNow[0].actions, names(happened)], [[], ['open'], ['outside']]);
});

test('its steps say which run it was, which call in it, and with what', async () => {
  const { core, store, rows } = desk();
  const agent = createAgent(core, store, { kind: 'agent', run: 'r1', call: 'c0' });
  agent.look();
  await agent.ask('open', 'A', 'c1');
  await agent.ask('open');
  await agent.turn([{ ask: 'open', input: 'B', call: 'c2' }]);
  const calls = rows().map(({ by: { run, call }, input }) => [run, call, input]);
  assert.deepEqual(calls, [['r1', 'c1', 'A'], ['r1', 'c0', undefined], ['r1', 'c2', 'B']]); // prettier-ignore
});

test('nobody else asks', () => {
  const { core, store } = desk();
  for (const wrong of ['user', 'unknown', undefined, {}])
    assert.throws(() => createAgent(core, store, wrong as never), TypeError);
});

/** What came of each call, and whether a new look came with it. */
const brief = (answers: readonly (Heard & { now?: Look })[]) =>
  answers.map(({ ended, refused, now }) => `${ended ?? refused}${now ? ', and now' : ''}`);

test('it wants many things at once: they are done one after the other, as long as it knows how things are', async () => {
  const { store, person, agent, turn } = desk();
  store.add('send', action({ run: () => person('scroll', { place: 7 }) }));
  store.add('print', action({ needs: () => 'No paper' })); // that was so before, and is no news
  agent.look();
  assert.deepEqual(brief(await turn([{ ask: 'open' }, { ask: 'send' }, { ask: 'open' }])), ['done', 'done', 'done']);
});

test('it would have to look before it goes on: so a new look comes by itself, and the rest was planned too early', async () => {
  const later = action({ does: 'Sends another one' });
  const gone: [why: string, run: (own: ReturnType<typeof desk>) => unknown][] = [
    ['one more can be done', ({ store }) => store.add('print', action())],
    ['one of them stands there no more', ({ store }) => store.remove('send', store.speaking('send')!)],
    ['another one stands there under the same name', ({ store }) => store.add('send', later)],
    ['somebody has changed what one of them uses', ({ person }) => person('turn', { page: 2 })],
    ['or what only a rule of it looks at', ({ person }) => person('lock', { lock: 'soon' })],
  ];
  for (const [why, run] of gone) {
    const own = desk();
    own.store.add('send', action({ reads: ['page'], needs: ({ state }) => state.lock === 'on' && 'Locked' }));
    own.store.add('go', action({ run: () => run(own) }));
    own.agent.look();
    const first = await own.turn([{ ask: 'go' }, { ask: 'open' }]);
    assert.deepEqual(brief(first), ['done, and now', 'not done'], why);
    assert.deepEqual(brief(await own.turn([{ ask: 'open' }])), ['done'], 'with the new look it goes on');
  }
});

test('so it is when one thing can be done no more and another one instead, also by its own doing', async () => {
  const { store, agent, turn } = desk();
  const tells = () => ({ changes: { page: 2 } });
  store.add('next', action({ needs: ({ state }) => state.page === 2 && 'This is the last page', tells }));
  store.add('back', action({ needs: ({ state }) => state.page !== 2 && 'This is the first page' }));
  agent.look();
  const [{ now }] = await turn([{ ask: 'next' }]);
  assert.deepEqual(names(now!.offers), ['back', 'open'], 'what is new comes first');
});

test('it has not seen what it asks for, or nothing has this name: that comes first in the new look', async () => {
  const { store, turn } = desk();
  store.add('send', action({ does: 'Mails it' }));
  const [unseen] = await turn([{ ask: 'send' }]);
  assert.deepEqual([unseen.refused, unseen.why], ['gone on', ['Things are not as you have seen them. "now" says how they are.']]); // prettier-ignore
  assert.deepEqual(names(unseen.now!.offers), ['send', 'open']);
  const [wrong] = await turn([{ ask: 'send.it' }]);
  assert.deepEqual([wrong.refused, wrong.why], ['no such action', ['Nothing has this name. See what there is, or look for it with other words.']]); // prettier-ignore
  assert.deepEqual(names(wrong.now!.offers), ['send', 'open']);
  for (const { why } of [unseen, wrong]) assert.ok(Object.isFrozen(why), 'the next agent hears the very same');
});

test('a person is asked in the middle of it', async () => {
  const { store, agent, turn, faults } = desk();
  store.add('pay', action({ confirm: () => 'Pay it?', tells: () => ({ changes: {} }) }));
  agent.look();
  const both = [{ ask: 'pay' }, { ask: 'open' }];
  assert.deepEqual(brief(await turn(both, () => 'user')), ['done', 'done']);
  assert.deepEqual(brief(await turn(both, () => false)), ['needs a yes', 'not done']);
  assert.deepEqual(brief(await turn(both, breaks('closed'))), ['needs a yes', 'not done']);
  assert.deepEqual(faults, ['closed']);
  const [{ yes }] = await turn(both);
  assert.equal((await yes!()).ended, 'done', 'or the app asks later');
});

test('after a yes it sees what came of that, when it matters for what it can do next', async () => {
  const { store, agent, turn } = desk();
  store.add('pay', action({ confirm: () => 'Pay it?', tells: () => ({ changes: { order: 'paid' } }) }));
  agent.look();
  const [paid] = await turn([{ ask: 'pay' }], () => 'user');
  assert.deepEqual([paid.ended, paid.now!.state], ['done', { order: 'paid' }]);
});

test('a look is an answer to read first, and it can look for something', async () => {
  const { store, agent } = desk();
  store.add('send', action());
  const [look, rest] = (await agent.turn([{ look: 'send' }, { ask: 'open' }])) as [Look, Heard];
  assert.deepEqual([names(look.offers), rest.refused], [['send', 'open'], 'not done']);
  const [all] = (await agent.turn([{}])) as [Look];
  assert.deepEqual(names(all.offers), ['open', 'send']);
});

test('while it is at something, all else that it wants waits for that answer', async () => {
  const { store, agent, turn, rows } = desk();
  let ends!: () => void;
  store.add('wait', action({ run: () => new Promise<void>((resolve) => (ends = resolve)) }));
  agent.look();
  const first = turn([{ ask: 'wait' }]);
  // The end of one that was not let in changes nothing for the next, and one that never ends keeps nobody out.
  for (const _ of [1, 2]) assert.deepEqual(brief(await turn([{ ask: 'open' }, {}])), ['not done', 'not done']);
  void turn({ [Symbol.asyncIterator]: () => ({ next: () => new Promise(() => {}) }) });
  ends();
  assert.deepEqual(brief(await first), ['done']);
  assert.deepEqual(brief(await turn([{ ask: 'open' }])), ['done']);
  assert.deepEqual(names(rows()), ['wait', 'open']);
});

test('in a large app a new look shows what has just opened, and not only what was there before', async () => {
  const { store, agent, turn } = desk();
  for (let n = 0; n < 40; n += 1) store.add(`row-${n}`, action());
  store.add('delete', action({ run: () => store.add('yes', action()) }));
  assert.equal(agent.look('delete').more, 2);
  const [{ now }] = await turn([{ ask: 'delete' }]);
  assert.deepEqual([names(now!.offers).slice(0, 2), now!.more], [['yes', 'open'], 3]);
});

test('a call that nobody can read costs no answer to those before it', async () => {
  const { agent, turn, rows, faults } = desk();
  const odd = [{ ask: 'open', call: 7 }, { ask: { toString: 1, valueOf: 1 } }, { look: { toString: 1 } }, null];
  for (const call of odd as never[]) {
    agent.look();
    assert.deepEqual(brief(await turn([{ ask: 'open' }, call, {}])), ['done', 'no such action', 'not done']);
  }
  assert.deepEqual([rows().length, faults.length], [odd.length, odd.length]);
  assert.equal((faults[0] as Error).message, 'The names of who acts are texts.');
});

test('when the calls break, it still hears what came before that, and the next turn is free', async () => {
  const { store, person, agent, turn, faults } = desk();
  store.add('go', action({ run: () => person('close', { order: undefined }) }));
  agent.look();
  async function* calls(): AsyncGenerator<Call> {
    yield { ask: 'go' };
    throw 'no such order';
  }
  const [{ ended, now }, last] = await turn(calls());
  assert.deepEqual([ended, names(now!.happened), last.refused], ['done', ['go', 'close'], 'no such action']);
  assert.deepEqual(faults, ['no such order']);
  assert.deepEqual(brief(await turn([{ ask: 'open' }])), ['done']);
});
