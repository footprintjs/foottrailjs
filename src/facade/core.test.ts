import assert from 'node:assert/strict';
import { test } from 'node:test';
import { breaks, newCore, soon } from '../testing/index.ts';
import { createCore } from './core.ts';

const by = 'user';

test('a step has its name before anything runs, and says how it ended', () => {
  const { core, rows } = newCore();
  const { id, done } = core.begin('send', { by, does: 'Sends', writes: ['sent'] });
  assert.deepEqual([id, rows()[0].ended, rows()[0].entries, core.book.moves()[0].touched], ['send#0', 'at work', [], ['sent']]); // prettier-ignore
  done({ sent: true });
  assert.deepEqual([rows()[0].ended, rows()[0].changed, rows()[0].entries], ['done', ['sent'], ['send#0']]);
});

test('whoever listens hears that it has begun, and each word of it', async () => {
  const { core, events } = newCore();
  core.begin('send', { by }).done();
  await soon();
  assert.deepEqual(
    events.map((event) => event.type === 'step' && event.step.ended),
    ['at work', 'done'],
  );
});

test('what was at work in a file is closed, and nobody can say what else it had looked at', () => {
  const { core, rows } = newCore();
  core.begin('save', { by, reads: [] }).done({});
  core.begin('send', { by, reads: [] });
  const again = createCore({ saved: core.memory.save() });
  assert.deepEqual(again.book.rows()[0], rows()[0]);
  const { ended, why, incomplete } = again.book.rows()[1];
  assert.deepEqual([ended, why, incomplete], ['no answer', 'The trail was closed while this was at work.', ['changed', 'reads']]); // prettier-ignore
});

test('the last end counts, and what lands later leaves the end as it was', () => {
  const { core, rows } = newCore();
  const step = core.begin('pay', { by });
  const now = () => [rows()[0].ended, rows()[0].why];
  step.landed({ asked: true });
  assert.deepEqual(now(), ['at work', undefined]);
  step.done();
  step.landed({ receipt: 7 });
  assert.deepEqual(now(), ['done', undefined]);
  step.noAnswer('The bank does not say');
  step.failed(new Error('taken back'));
  assert.deepEqual(now(), ['failed', 'taken back']);
  assert.equal(rows()[0].entries.length, 5);
});

test('something has landed, and nobody says what: so it is not said that nothing has changed', () => {
  const { core, rows } = newCore();
  const step = core.begin('pay', { by });
  step.landed(undefined as never);
  step.failed('The mail did not go out', {});
  assert.deepEqual([rows()[0].changed, rows()[0].unseen], [[], ['changes']]);
});

test('a clock that breaks stops nobody', () => {
  const { core, rows, faults } = newCore({ now: breaks('no clock') });
  core.begin('send', { by }).done();
  assert.deepEqual([rows()[0].ended, typeof rows()[0].at, faults], ['done', 'number', ['no clock']]);
});

test('a word is dated to the beginning of its step, and comes after what others know of', () => {
  const { core } = newCore();
  const slow = core.begin('calculate', { by, reads: [] });
  const happened = ['pick'];
  core.listen(() => happened.splice(0).forEach((name) => core.begin(name, { by }).done()));
  slow.done();
  assert.deepEqual(
    core.memory.record().commitLog.map(({ runtimeStageId }) => runtimeStageId),
    ['pick#1', 'calculate#0'],
  );
});

test('when nobody can read what happened, a line says so, and one more when it can be read again', () => {
  const { core, faults, rows } = newCore();
  let isWell = false;
  core.listen(() => {
    if (!isWell) throw 'broken';
  });
  const goesOn = () => (core.before(), core.isRead());
  assert.deepEqual([goesOn(), goesOn()], [false, false]);
  isWell = true;
  assert.equal(goesOn(), true);
  assert.deepEqual(
    rows().map(({ action, by, why }) => [action, by.kind, why]),
    [
      ['outside', 'unknown', 'Nobody could read what happened here.'],
      ['outside', 'unknown', 'What happens can be read again. What happened before that may be missing.'],
    ],
  );
  assert.ok(faults.every((fault) => fault === 'broken'));
});

test('the text of an error can hold what is hidden, so only its kind is kept', () => {
  const { core, rows } = newCore({ redact: ['card'] });
  core.begin('pay', { by }).failed(new RangeError('4111 is too long'));
  assert.equal(rows()[0].why, 'RangeError');
});

test('what the rules have looked at counts as read too', () => {
  const { core, rows } = newCore({ start: { order: 'A', sum: 3 } });
  const { state, done } = core.begin('send', { by, looked: ['sum'], reads: ['order'] });
  assert.equal(state.order, 'A');
  done();
  assert.deepEqual(rows()[0].reads, ['sum', 'order']);
});

test('a private value with which somebody looks something up stands nowhere', () => {
  const { core, rows } = newCore({ start: { sum: 3 } });
  const { state, done } = core.begin('pay', { by, looked: ['4111 1111', 'sum'], reads: [] });
  assert.equal(state['4222 2222'], undefined);
  done({ '4222 2222': true });
  assert.deepEqual(rows()[0].reads, ['sum']);
});

test('a name that makes no sense is refused at once, and uses no number', () => {
  const { core } = newCore();
  for (const wrong of ['', 'a/b', 'outside', 7]) assert.throws(() => core.begin(wrong as string, { by }), TypeError);
  assert.throws(() => core.begin('send', {} as never), TypeError);
  for (const wrong of [{ reads: 'order' }, { writes: 'order' }])
    assert.throws(() => core.begin('send', { by, ...wrong } as never), /no list of names: order/);
  assert.equal(core.begin('send', { by }).id, 'send#0');
});

test('it has a clock of its own, and tells the console what went wrong', async (t) => {
  const say = t.mock.method(console, 'error', () => {});
  const core = createCore({});
  core.subscribe(() => assert.fail('broken'));
  const from = Date.now();
  core.begin('send', { by });
  await soon();
  assert.ok(core.book.rows()[0].at >= from);
  assert.equal(say.mock.callCount(), 1);
});
