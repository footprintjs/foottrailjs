import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore, type Action, type Agent, type Call, type Confirm, type Heard, type Look, type Refusal } from '../actions/index.ts'; // prettier-ignore
import type { TrailOptions } from '../steps/index.ts';
import { action, breaks, newCore, soon } from '../testing/index.ts';
import { createAgent } from './agent.ts';

function desk(options?: TrailOptions) {
  const own = newCore(options);
  const store = createStore();
  store.add('open', action({ does: 'Opens', writes: ['order'], tells: () => ({ changes: { order: 'B' } }) }));
  const person = (name: string, changes: object = {}) => own.core.begin(name, { by: 'user' }).done(changes);
  const agent = createAgent(own.core, store, 'agent');
  const turn = (...given: Parameters<Agent['turn']>) => agent.turn(...given) as Promise<(Heard & { now?: Look })[]>;
  return { ...own, store, person, agent, turn };
}
const names = (rows: readonly { action: string }[]) => rows.map(({ action }) => action);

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
  assert.equal(agent.look().offers[0].does, 'Opens');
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

test('a look takes words and nothing else, also when somebody hands it on to a `map`', () => {
  const { agent } = desk();
  agent.look();
  const [again] = [''].map(agent.look as (words: string, n: number) => Look);
  assert.deepEqual(names(again.offers), ['open']);
});

test('a search does not tell again what it knows, and that can be done as before. Its first look tells all', async () => {
  const { agent, core, store } = desk();
  for (const name of ['send', 'print']) store.add(name, action({ does: `It does ${name}` }));
  store.add('pay', action({ does: 'Pays', needs: ({ state }) => !state.order && 'No order' }));
  const first = agent.look('send');
  assert.deepEqual([names(first.offers), first.notNow[0].actions, first.more], [['send', 'open', 'print'], ['pay'], undefined]); // prettier-ignore
  const again = agent.look('send');
  assert.deepEqual([names(again.offers), again.notNow, again.more], [['send'], [], undefined]);
  core.begin('pick', { by: 'user' }).done({ order: 'A' });
  assert.deepEqual(names(agent.look('send').offers), ['send', 'pay'], 'but what can be done only now');
  assert.equal((await agent.ask('print')).ended, 'done', 'and it still knows the others');
  assert.deepEqual(names(agent.look().offers).length, 4);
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
  const { offers, notNow, more } = now!;
  assert.deepEqual([names(offers), notNow, more], [['back'], [{ why: ['This is the last page'], actions: ['next'] }], undefined], 'only what is new'); // prettier-ignore
});

test('it hears once that something is there no more, that something new cannot be done yet, and of another reason', async () => {
  const { store, agent, turn } = desk();
  const small = action();
  store.add('small', small);
  store.add('send', action({ needs: ({ state }) => (state.order === 'B' ? 'B is sent' : 'No order') }));
  agent.look();
  const swaps = () => {
    store.remove('small', small);
    store.add('large', action({ needs: () => 'Name it first' }));
  };
  store.add('swap', action({ run: swaps, tells: () => ({ changes: { order: 'B' } }) }));
  agent.look('swap');
  const [{ now }, second] = await turn([{ ask: 'swap' }, { ask: 'small' }]);
  const notNow = [
    { why: ['It is not there any more.'], actions: ['small'] },
    { why: ['B is sent'], actions: ['send'] },
    { why: ['Name it first'], actions: ['large'] },
  ];
  assert.deepEqual([now!.offers, now!.notNow, second.refused], [[], notNow, 'not done']);
  const [later] = await turn([{ ask: 'small' }]);
  assert.deepEqual(
    [later.refused, later.now!.offers, later.now!.notNow],
    ['no such action', [], []],
    'and no second time',
  );
});

test('when nothing else can be done, but somebody has changed what it uses, it hears just that', async () => {
  const { store, agent, turn, core } = desk();
  store.add('send', action({ reads: ['order'], writes: [] }));
  agent.look();
  const run = () => core.begin('pick', { by: 'user' }).done({ order: 'C' });
  store.add('open', action({ run }));
  agent.look();
  const [{ now }] = await turn([{ ask: 'open' }]);
  const { offers, notNow, more, happened, state } = now!;
  assert.deepEqual([offers, notNow, more, names(happened), state], [[], [], undefined, ['open', 'pick'], { order: 'C' }]); // prettier-ignore
});

test('it has not seen what it asks for, or nothing has this name: that comes first in the new look', async () => {
  const { store, turn } = desk();
  store.add('send', action({ does: 'Mails it' }));
  const [unseen] = await turn([{ ask: 'send' }]);
  assert.deepEqual([unseen.refused, unseen.why], ['gone on', ['Things are not as you have seen them. "now" says how they are.']]); // prettier-ignore
  assert.deepEqual(names(unseen.now!.offers), ['send', 'open']);
  const [wrong] = await turn([{ ask: 'send.it' }]);
  assert.deepEqual([wrong.refused, wrong.why], ['no such action', ['Nothing has this name. See what there is, or look for it with other words.']]); // prettier-ignore
  assert.deepEqual(names(wrong.now!.offers), ['send'], 'it knows the other one');
  for (const { why } of [unseen, wrong]) assert.ok(Object.isFrozen(why), 'the next agent hears the very same');
});

test('an ask that names nothing gets no whole look either: it hears what is not there any more, and nothing that it knows', async () => {
  const { store, agent, turn } = desk();
  const draft = action();
  store.add('delete-draft', draft);
  agent.look();
  store.remove('delete-draft', draft);
  const [{ refused, now }] = await turn([{ ask: '' }]);
  const gone = [{ why: ['It is not there any more.'], actions: ['delete-draft'] }];
  assert.deepEqual([refused, now!.offers, now!.notNow], ['no such action', [], gone]);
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

test('whoever has asked goes away while a person reads the question: it goes away too, and a yes comes too late', async () => {
  const { store, agent, turn, rows } = desk();
  store.add('pay', action({ confirm: () => 'Pay it?' }));
  agent.look();
  const gone = new AbortController();
  let reads: AbortSignal | undefined;
  let says!: (who: 'user') => void;
  const confirm: Confirm = (_, until) => ((reads = until), new Promise((resolve) => (says = resolve)));
  const all = turn([{ ask: 'pay' }], confirm, gone.signal);
  await soon();
  assert.equal(reads!.aborted, false);
  gone.abort();
  assert.deepEqual([(await all)[0].why, reads!.aborted], [['Nobody has said yes'], true]);
  says('user');
  await soon();
  assert.deepEqual(rows(), []);
});

test('a person says no and stops it in one click: what the action has kept for the yes is let go', async () => {
  const { store, agent, turn } = desk();
  const kept = new Set<unknown>();
  store.add('book', action({ confirm: ({ input }) => (kept.add(input), 'Book it?'), declined: (seat) => void kept.delete(seat) })); // prettier-ignore
  agent.look();
  const gone = new AbortController();
  let click!: () => void;
  const confirm: Confirm = () => new Promise((says) => (click = () => (gone.abort(), says(false))));
  const all = turn([{ ask: 'book', input: '7A' }], confirm, gone.signal);
  await soon();
  assert.deepEqual([...kept], ['7A']);
  click();
  await all;
  await soon();
  assert.deepEqual([...kept], []);
});

test('what the app can show to the person is what runs, whatever becomes of the object that was sent', async () => {
  const { store, agent, turn } = desk();
  const ran: unknown[] = [];
  store.add('pay', action({ confirm: () => 'Pay it?', run: (input: unknown) => void ran.push(input) }));
  agent.look();
  const shown: unknown[] = [];
  const order = { euros: 5 };
  const confirm: Confirm = (_, __, { ask, input, call }) => {
    order.euros = 500;
    shown.push([ask, input, call]);
    assert.throws(() => ((input as typeof order).euros = 50), TypeError);
    return 'user';
  };
  await turn([{ ask: 'pay', input: order, call: 'c1' }], confirm);
  agent.look();
  await turn([{ ask: 'pay', input: { toJSON: () => ({ euros: 7 }) } }], confirm);
  assert.deepEqual(shown, [['pay', { euros: 5 }, 'c1'], ['pay', { euros: 7 }, undefined]]); // prettier-ignore
  assert.deepEqual(ran, [{ euros: 5 }, { euros: 7 }]);
});

test('it only looks something up, and a new look comes with that too, when other things can be done by then', async () => {
  const { store, agent, turn } = desk();
  store.add('rows', action({ run: undefined, tells: undefined, looks: () => 7 }));
  agent.look();
  const call = { look: 'rows', input: {} };
  assert.deepEqual(brief(await turn([call, call])), ['done', 'done']);
  store.add('send', action());
  const [{ say, now }, second] = await turn([call, call]);
  assert.deepEqual([say, names(now!.offers), second.refused], [7, ['send'], 'not done']);
});

test('a look never does anything: also with half an ask beside it, and when an older one speaks for the name by now', async () => {
  const { core, store, agent, turn } = desk();
  store.add('rows', action({ run: assert.fail }));
  agent.look();
  for (const call of [
    { look: 'rows', ask: null },
    { look: 'rows', ask: null, input: {} },
  ] as never[])
    assert.equal(((await turn([call]))[0] as unknown as Look).found, 1);
  const newer = action({ run: undefined, tells: undefined, looks: () => 7 });
  store.add('rows', newer);
  const call = { look: 'rows', input: {} };
  assert.equal((await turn([{}, call]))[1].refused, 'not done');
  assert.equal((await turn([call]))[0].say, 7);
  core.listen(() => store.remove('rows', newer)); // it closes in the very moment of the look
  assert.deepEqual(brief(await turn([call])), ['no such action, and now']);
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

/** It pays, which takes a while, and wants to open something after that. Meanwhile whoever asked goes away. */
async function paysAndIsLeft(options: Partial<Action> = {}) {
  const own = desk({ start: { paid: 0 } });
  let ends!: () => void;
  const run = () => new Promise<void>((resolve) => (ends = resolve));
  own.store.add('pay', action({ writes: ['paid'], run, tells: () => ({ changes: { paid: 5 } }) }));
  own.store.add('receipt', action({ reads: ['paid'], ...options }));
  own.agent.look();
  const gone = new AbortController();
  const all = own.turn([{ ask: 'pay' }, { ask: 'open' }, {}], undefined, gone.signal);
  await soon();
  gone.abort();
  return { ...own, all, ends };
}

test('nobody waits for the answer any more: the agent has not heard it, so its next look tells of the step', async () => {
  // Either it sees no more in the end than before, or something has opened, and a new look would have come by itself.
  for (const needs of [undefined, ({ state }: any) => !state.paid && 'Pay first'] as Action['needs'][]) {
    const { all, ends, agent, turn, rows } = await paysAndIsLeft({ needs });
    ends();
    assert.deepEqual(brief(await all), ['done', 'not done', 'not done']);
    assert.deepEqual((await all)[1].why, ['It was stopped before this one.']);
    assert.deepEqual(names(rows()), ['pay'], 'and nothing more was begun');
    assert.equal((await agent.ask('receipt')).refused, 'gone on');
    const [{ now }] = await turn([{ ask: 'receipt' }]);
    assert.deepEqual(
      now!.happened.map(({ action, ended }) => [action, ended]),
      [['pay', 'done']],
    );
  }
});

test('nor has it read the answers before that one, or a look: so it knows nothing of them, and looks before it goes on', async () => {
  const calls: Call[][] = [[{ ask: 'open' }], [{}]];
  for (const before of calls) {
    const { store, agent, turn } = desk({ start: { order: 'A' } });
    store.add('delete', action({ reads: ['order'] }));
    store.add('pay', action({ confirm: () => 'Pay?' }));
    agent.look();
    const gone = new AbortController();
    async function* sent(): AsyncGenerator<Call> {
      yield* before;
      if (before[0].ask) yield { ask: 'pay' };
      else store.add('order', action()); // the look before did not have it
      await soon();
      gone.abort();
    }
    const stopped = turn(sent(), () => new Promise(() => {}), gone.signal);
    await soon();
    gone.abort();
    await stopped;
    const [{ refused, now }] = await turn([{ ask: 'delete' }]);
    assert.deepEqual([refused, names(now!.happened)], ['gone on', before[0].ask ? ['open'] : []]);
  }
});

/** While its model is still writing the next call, whoever has asked goes away. So a look can be among the answers. */
async function isStopped({ turn }: Pick<ReturnType<typeof desk>, 'turn'>, ...calls: Call[]) {
  const gone = new AbortController();
  async function* sent(): AsyncGenerator<Call> {
    yield* calls;
    await soon();
    gone.abort();
  }
  return turn(sent(), undefined, gone.signal);
}

test('then it is where it was before that turn: it hears what is not there any more, and nothing that it has read', async () => {
  const own = desk();
  const { store, agent, turn, person } = own;
  const draft = action();
  store.add('delete-draft', draft);
  store.add('show', action({ run: () => store.add('window', action()) }));
  person('scroll');
  agent.look();
  await agent.ask('open'); // it has heard of this one, and then it asks for more
  const [{ now: unread }] = await isStopped(own, { ask: 'show' });
  assert.deepEqual([names(unread!.offers), names(unread!.happened)], [['window'], ['open', 'show']], 'nobody reads it');
  store.remove('delete-draft', draft);
  const [{ refused, now }] = await turn([{ ask: 'open' }]);
  assert.deepEqual([refused, names(now!.offers), now!.notNow], ['gone on', ['open', 'window'], [{ why: ['It is not there any more.'], actions: ['delete-draft'] }]]); // prettier-ignore
  assert.deepEqual(names(now!.happened), ['open', 'show'], 'all since its last look, and nothing older');
});

test('but its model can have read of another one meanwhile: so no older one is done before it is told once more', async () => {
  // The app looks beside the turn and stops it. Or it hands on the answers all the same, and one of them is a look.
  const ways: ((own: ReturnType<typeof desk>, photo: Action) => Promise<Look>)[] = [
    async (own, photo) => {
      const gone = new AbortController();
      const stopped = own.turn([{ ask: 'share' }], () => new Promise(() => {}), gone.signal);
      own.store.add('delete', photo);
      const look = own.agent.look();
      gone.abort();
      return stopped.then(() => look);
    },
    async (own, photo) => {
      own.store.add('show', action({ run: () => own.store.add('delete', photo) }));
      own.agent.look();
      return (await isStopped(own, { ask: 'show' }))[0].now!;
    },
    async (own, photo) => {
      own.store.add('delete', photo);
      return (await isStopped(own, {}))[0] as unknown as Look;
    },
  ];
  for (const reads of ways) {
    const own = desk();
    const { store, agent, turn } = own;
    const deleted: string[] = [];
    const deletes = (what: string) => action({ does: `Deletes ${what}`, run: () => deleted.push(what) });
    store.add('delete', deletes('the whole album'));
    store.add('share', action({ confirm: () => 'Share it?' }));
    agent.look();
    const photo = deletes('this photo');
    const { offers } = await reads(own, photo);
    assert.equal(offers.find(({ action }) => action === 'delete')!.does, 'Deletes this photo', 'so it reads');
    store.remove('delete', photo);
    const [first] = await turn([{ ask: 'open' }]);
    assert.deepEqual([first.refused, names(first.now!.offers)], ['gone on', ['open']], 'it says nothing about delete');
    const [{ refused, now }] = await turn([{ ask: 'delete' }]);
    assert.deepEqual([refused, now!.offers[0].does, deleted], ['gone on', 'Deletes the whole album', []]);
    assert.deepEqual([brief(await turn([{ ask: 'delete' }])), deleted], [['done'], ['the whole album']]);
  }
});

test('it is free at once for the next one who asks, and hears what is still at work', async () => {
  const { all, ends, turn, agent } = await paysAndIsLeft();
  const [{ refused, now }] = await turn([{ ask: 'receipt' }]);
  assert.deepEqual(
    [refused, now!.happened.map(({ action, ended }) => [action, ended])],
    ['gone on', [['pay', 'at work']]],
  );
  agent.look(); // that one was only about the receipt
  let goesOn!: () => void;
  const second = turn(
    (async function* () {
      yield await new Promise<Call>((resolve) => (goesOn = () => resolve({ ask: 'open' })));
    })(),
  );
  ends();
  await all;
  assert.deepEqual(
    brief(await turn([{}, {}])),
    ['not done', 'not done'],
    'the end of the first one does not free the second',
  );
  goesOn();
  assert.deepEqual(brief(await second), ['done, and now'], 'the payment has ended meanwhile, which is news');
});

test('in a large app a new look shows what has just opened, and nothing of what was there before', async () => {
  const { store, agent, turn } = desk();
  for (let n = 0; n < 40; n += 1) store.add(`row-${n}`, action());
  store.add('delete', action({ run: () => store.add('yes', action()) }));
  assert.equal(agent.look('delete').more, 2);
  const [{ now }] = await turn([{ ask: 'delete' }]);
  assert.deepEqual([names(now!.offers), now!.more], [['yes'], undefined]);
});

test('the app has changed what an action takes, so that nobody can write it any more: that costs no answer either', async () => {
  const { store, agent, turn } = desk();
  const takes = { most: 7 as number | bigint };
  store.add('refund', action({ takes, needs: ({ state }) => state.order !== 'B' && 'Open an order first' }));
  store.add('send', action({ run: () => (takes.most = 7n), writes: ['order'], tells: () => ({ changes: { order: 'B' } }) })); // prettier-ignore
  agent.look();
  const [{ ended, now }] = await turn([{ ask: 'send' }]);
  assert.deepEqual([ended, now!.offers[0].takes], ['done', 'Look for refund to see it.']);
  assert.match(JSON.stringify(now), /refund/);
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
