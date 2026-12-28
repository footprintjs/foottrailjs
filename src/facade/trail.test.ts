import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flattenCausalDAG, keysReadFromMap, sliceForKey, stateAt } from 'foottrace';
import { never } from '../testing/index.ts';
import { coreOf, createTrail, openTrail } from './trail.ts';

const newTrail = (more = {}) => createTrail({ now: () => 7, onFault: never, ...more });
/** Through a file and back. */
const reopened = (trail: ReturnType<typeof newTrail>, more = {}) =>
  openTrail(JSON.parse(JSON.stringify(trail.save())), { onFault: never, ...more });

test('foottrace finds the way back from a value to the steps behind it', () => {
  const trail = newTrail();
  trail.begin('open', { by: 'user', reads: [] }).done({ order: 'A', answer: 'No refund' });
  trail.begin('note', { by: 'user', reads: [] }).done({ note: 'hello' });
  trail.begin('send', { by: 'agent', reads: ['answer'] }).done({ voucher: 10 });
  const { commitLog, reads } = trail.record();
  const { root } = sliceForKey(commitLog, 'voucher', keysReadFromMap(reads));
  assert.deepEqual(
    flattenCausalDAG(root!).map(({ runtimeStageId }) => runtimeStageId),
    ['send#2', 'open#0'],
  );
  assert.deepEqual(stateAt(trail.record('note#1'), 1).state, trail.state('note#1'));
});

test('what a step sees is what was there when it began, and what it looks at is on the way back', () => {
  const trail = newTrail({ start: { order: 'A' } });
  const slow = trail.begin('send', { by: 'agent' });
  trail.begin('open', { by: 'user', reads: [] }).done({ order: 'B' });
  assert.equal(slow.state.order, 'A');
  slow.done({ sent: slow.state.order });
  const { reads, incomplete } = trail.steps()[0];
  assert.deepEqual([reads, incomplete], [['order'], ['reads']]);
  assert.deepEqual(trail.state(), { order: 'B', sent: 'A' });
});

test('to go back is an action like any other, so nothing is lost', () => {
  const trail = newTrail({ start: { order: 'A' } });
  trail.begin('open', { by: 'user' }).done({ order: 'B', note: 'new' });
  /** What has to be told, so that the state is again what it was then. */
  const wayTo = (entry: string | null) => {
    const names = Object.keys(trail.state());
    return { ...Object.fromEntries(names.map((name) => [name, undefined])), ...trail.state(entry) };
  };
  trail.begin('undo', { by: 'user' }).done(wayTo(null));
  assert.deepEqual([trail.state(), trail.state('open#0')], [{ order: 'A' }, { order: 'B', note: 'new' }]);
  assert.deepEqual([...trail.steps()[1].changed].sort(), ['note', 'order']);
});

test('saved and opened, it says the same and goes on', () => {
  const trail = newTrail({ start: { order: '' } });
  trail.begin('open', { by: 'user' }).done({ order: 'A' });
  const again = reopened(trail);
  assert.deepEqual([again.steps(), again.state()], [trail.steps(), trail.state()]);
  again.begin('send', { by: 'agent' }).done({ sent: true });
  assert.equal(again.steps()[1].id, 'send#1');
  assert.deepEqual(reopened(again).save(), again.save());
});

test('whoever tidies up a file changes nothing in the trail behind it, also in one that was opened', () => {
  /** All that hangs on something. */
  const partsOf = (value: unknown): object[] =>
    value && typeof value === 'object' ? [value, ...Object.values(value).flatMap(partsOf)] : [];
  const made = newTrail({ start: { order: { id: 'A' } }, redact: ['card'] });
  made.begin('pay', { by: 'user', input: { sum: [5] }, about: { row: 1 } }).failed('Declined', { paid: { sum: 5 } });
  made.begin('send', { by: { kind: 'agent', id: 'one' }, approved: 'user', reads: ['order'] });
  for (const trail of [made, reopened(made)]) {
    const before = JSON.stringify([trail.save(), trail.steps()]);
    for (const part of partsOf(trail.save())) for (const name of Object.keys(part)) Reflect.deleteProperty(part, name);
    assert.equal(JSON.stringify([trail.save(), trail.steps()]), before);
  }
});

test('nobody will hear from what was at work when the file was made', () => {
  const trail = newTrail();
  trail.begin('pay', { by: 'user', reads: ['order'] }).landed({ paid: true });
  const again = reopened(trail);
  const [{ ended, why, changed, incomplete }] = again.steps();
  assert.deepEqual([ended, why, changed], ['no answer', 'The trail was closed while this was at work.', ['paid']]);
  assert.deepEqual(incomplete, ['changed', 'reads'], 'what it had looked at stands in no file');
  assert.ok(again.record().commitLog[1].untrackedSources);
});

test('what is hidden stands nowhere, and only the step itself sees it', () => {
  const trail = newTrail({ start: { card: 'S3CRET', cards: [{ card: 'S3CRET' }] }, redact: ['card'] });
  const step = trail.begin('pay', { by: 'user', input: { card: 'S3CRET' }, about: 'S3CRET' });
  assert.equal(step.state.card, 'S3CRET');
  step.failed(new Error('S3CRET is too old'), { 'old.card': 'S3CRET' });
  assert.ok(!JSON.stringify([trail.save(), trail.steps(), trail.state(), trail.record()]).includes('S3CRET'));
  assert.deepEqual([trail.steps()[0].why, trail.steps()[0].unseen], ['Error', ['about']]);
});

test('after opening nobody has what was hidden, and it stays hidden without a word about it', () => {
  const again = reopened(newTrail({ start: { card: 'S3CRET', note: 'a' }, redact: ['card'] }));
  const step = again.begin('look', { by: 'user' });
  assert.deepEqual([step.state.card, 'card' in step.state], [undefined, false]);
  step.done({ card: 'S3CRET 2' });
  assert.equal(again.begin('look', { by: 'user' }).state.card, 'S3CRET 2');
  assert.ok(!JSON.stringify(again.save()).includes('S3CRET'));
});

test('a file that does not hide what is hidden now is refused, as it may stand there for everybody', () => {
  const trail = newTrail({ redact: ['card'] });
  trail.begin('call', { by: 'user', input: { phone: '555' } }).done({ phone: '555' });
  assert.throws(() => reopened(trail, { redact: ['card', 'phone'] }), /does not hide phone/);
  assert.equal(reopened(trail, { redact: ['card'] }).state().phone, '555');
  const next = newTrail({ start: trail.state(), redact: ['card', 'phone'] });
  assert.ok(!JSON.stringify([next.state(), next.save()]).includes('555'));
});

test('nobody can change what stands there', () => {
  const order = { id: 'A' };
  const trail = newTrail({ start: { order } });
  order.id = 'B';
  const step = trail.begin('open', { by: 'user' });
  assert.throws(() => ((step.state.order as typeof order).id = 'B'), TypeError);
  step.done({ note: 'b', order: { id: 'A' } });
  const [row] = trail.steps();
  assert.throws(() => ((row as { id: string }).id = 'B'), TypeError);
  for (const list of [row.changed, row.reads, row.entries, row.incomplete, row.unseen, trail.save().steps[0].words])
    assert.ok(!list || Object.isFrozen(list), 'to put a list in order would change it');
  assert.ok([...trail.record().reads.values()].every(Object.isFrozen));
  assert.deepEqual(trail.state(), { order: { id: 'A' }, note: 'b' });
});

test('so it is in a trail that was opened, and a file is a copy: whoever changes it changes no trail', () => {
  const trail = newTrail({ redact: ['card'] });
  const step = trail.begin('send', { by: 'agent', input: { to: ['Zoe', 'Ann'] } });
  const file = trail.save();
  assert.throws(() => ((file.steps[0].head as { by: object }).by = { kind: 'user' }), TypeError);
  assert.throws(() => (file.redact as string[]).pop(), TypeError);
  step.done({});
  const given = JSON.parse(JSON.stringify(trail.save()));
  const again = openTrail(given, { onFault: never });
  given.steps[0].head.by.kind = 'user';
  given.redact.length = 0;
  const [{ by, input }] = again.steps();
  assert.equal(by.kind, 'agent');
  assert.throws(() => (input as { to: string[] }).to.sort(), TypeError);
  again.begin('pay', { by: 'user', input: { card: '4111' } }).done({ card: '4111' });
  assert.ok(!JSON.stringify(again.save()).includes('4111'));
});

test('to go back does not make the word for what is hidden the value of it', () => {
  const trail = newTrail({ start: { limit: 5 }, redact: ['limit'] });
  trail.begin('undo', { by: 'user' }).done(trail.state(null));
  assert.equal('limit' in trail.begin('pay', { by: 'user' }).state, false);
});

test('what is no file of this version, or no trail, is refused', () => {
  for (const wrong of [undefined, {}, { ...newTrail().save(), foottrail: 2 }])
    assert.throws(() => openTrail(wrong as never), TypeError);
  assert.throws(() => coreOf({}), TypeError);
});
