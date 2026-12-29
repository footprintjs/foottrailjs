import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createActions, createTrail } from '../facade/index.ts';
import { breaks, never, soon } from '../testing/index.ts';
import { misfitsOf } from './misfits.ts';

const pay = {
  type: 'object',
  properties: {
    euros: { type: 'number' },
    to: { enum: ['A', 'B'] },
    note: { type: ['string', 'null'] },
    rows: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] } },
  },
  required: ['euros', 'to'],
  additionalProperties: false,
};

test('what fits brings no sentence', () => {
  assert.deepEqual(misfitsOf(pay, { euros: 5, to: 'A' }), []);
  assert.deepEqual(misfitsOf(pay, { euros: 0.5, to: 'B', note: null, rows: [{ id: 1, name: 'it is open' }] }), []);
});

test('it says what is missing, and what would be right', () => {
  const missing = [
    '`input.euros` is missing, and has to be number.',
    '`input.to` is missing, and has to be "A" or "B".',
  ];
  for (const input of [undefined, {}, { euros: undefined }]) assert.deepEqual(misfitsOf(pay, input), missing);
  assert.deepEqual(misfitsOf({ required: ['a'] }, {}), ['`input.a` is missing, and has to be there.']);
});

test('it says what has to be something else', () => {
  assert.deepEqual(misfitsOf(pay, { euros: '5', to: 'C', note: 7 }), [
    '`input.euros` has to be number.',
    '`input.to` has to be "A" or "B".',
    '`input.note` has to be string or null.',
  ]);
  for (const input of ['5', null, [5]]) assert.deepEqual(misfitsOf(pay, input), ['`input` has to be object.']);
});

test('for a name that it does not take, it says those that it takes, and only when the schema allows no others', () => {
  const add = { type: 'object', properties: { value: { type: 'string' } } };
  const input = { name: 'milk', count: 2 };
  assert.deepEqual(misfitsOf(add, input), []);
  assert.deepEqual(misfitsOf({ ...add, additionalProperties: false }, input), [
    '`input` does not take `name`, `count`. It takes `value`.',
  ]);
  assert.deepEqual(misfitsOf({ additionalProperties: false }, input), [
    '`input` does not take `name`, `count`. It takes nothing.',
  ]);
  assert.deepEqual(misfitsOf({ additionalProperties: { type: 'number' } }, input), ['`input.name` has to be number.']);
});

test('it goes into objects and lists, and says where', () => {
  const takes = { properties: { payload: pay }, required: ['payload'] };
  assert.deepEqual(misfitsOf(takes, {}), ['`input.payload` is missing, and has to be object.']);
  assert.deepEqual(misfitsOf(takes, { payload: { euros: 5, to: 'A', rows: [{ id: 1 }, {}, { id: 1.5 }, 'x'] } }), [
    '`input.payload.rows[1].id` is missing, and has to be integer.',
    '`input.payload.rows[2].id` has to be integer.',
    '`input.payload.rows[3]` has to be object.',
  ]);
});

test('a schema is read once, however long the list is, so the work grows with what is there and no faster', () => {
  let times = 0;
  const items = { get type() { return (times += 1), 'object'; } }; // prettier-ignore
  assert.deepEqual(misfitsOf({ properties: { rows: { items } } }, { rows: new Array(1000).fill({}) }), []);
  assert.equal(times, 1);
});

test('a hole in a list counts as null, as it does in a file', () => {
  assert.deepEqual(misfitsOf({ items: {} }, [undefined]), []);
  assert.deepEqual(misfitsOf({ items: { type: 'string' } }, [, 'a']), ['`input[0]` has to be string.']);
});

test('a lot of data of which the schema says nothing hides no misfit after it', () => {
  const takes = { properties: { list: { type: 'array' }, map: { type: 'object' }, to: { type: 'string' } } };
  const list = new Array(100_001).fill(1);
  assert.deepEqual(misfitsOf(takes, { list, map: { ...list }, to: 1 }), ['`input.to` has to be string.']);
});

test('an input that is no object has no parts to miss', () => {
  for (const input of ['a', 7, null, ['a']]) assert.deepEqual(misfitsOf({ required: ['a'] }, input), []);
  assert.deepEqual(misfitsOf({ type: 'string' }, undefined), ['`input` has to be string.']);
});

test('five sentences are enough, and none of them gets long', () => {
  const names = Array.from({ length: 99 }, (_, at) => `name-${at}`);
  assert.equal(misfitsOf({ required: names }, {}).length, 5);
  for (const letter of ['a', '😀'])
    assert.deepEqual(misfitsOf({ required: [letter.repeat(54), letter.repeat(55)] }, {}), [
      `\`input.${letter.repeat(54)}\` is missing, and has to be there.`,
      `\`input.${letter.repeat(53)}…\` is missing, and has to be there.`,
    ]);
  const closed = { properties: Object.fromEntries(names.map((name) => [name, {}])), additionalProperties: false };
  const given = Object.fromEntries(names.map((name) => [`no-${name}`, 1]));
  const [one, ...more] = misfitsOf(closed, given);
  assert.ok(one.startsWith('`input` does not take `no-name-0`, ') && one.includes('…. It takes `name-0`, '));
  assert.ok(one.length < 700 && !more.length);
  assert.ok(misfitsOf({ enum: names }, 'a')[0].length < 400);
});

test('no sentence has a value of the input in it', () => {
  const secret = 'sk-1';
  const wrong = { euros: secret, to: secret, note: [secret], rows: [{ id: secret }, secret], more: secret };
  const all = [misfitsOf(pay, wrong), misfitsOf(pay, secret), misfitsOf({ const: 1 }, secret)].flat();
  assert.equal(all.length, 7);
  assert.ok(!all.join().includes(secret));
});

test('what it does not know goes through', () => {
  for (const takes of [undefined, null, true, false, 'a text', { type: 'uuid' }, { minimum: 9 }, { pattern: '^b' }])
    for (const input of [undefined, null, 'a', 7, {}, []]) assert.deepEqual(misfitsOf(takes, input), []);
  const elsewhere = {
    type: 'object',
    properties: { a: { $ref: '#' }, b: { type: 'number', anyOf: [] } },
    required: ['b'],
  };
  assert.deepEqual(misfitsOf(elsewhere, { a: 1, b: 'b' }), []);
});

test('only what is its own counts, whatever the names are', () => {
  const closed = { properties: { a: {} }, additionalProperties: false };
  const input = JSON.parse('{ "__proto__": 1, "constructor": 2 }');
  assert.deepEqual(misfitsOf(closed, input), ['`input` does not take `__proto__`, `constructor`. It takes `a`.']);
  assert.deepEqual(misfitsOf({ required: ['toString', 'a'] }, Object.create({ a: 1 })), [
    '`input.toString` is missing, and has to be there.',
    '`input.a` is missing, and has to be there.',
  ]);
});

test('it never throws, and what it cannot check to the end does not fit', () => {
  const schema: Record<string, unknown> = { type: 'object' };
  schema.properties = { a: schema, b: schema, c: { type: 'string' } };
  const holdsItself: Record<string, unknown> = {};
  Object.assign(holdsItself, { a: holdsItself, b: holdsItself });
  let deep: object = {};
  let shared: object = {};
  for (let at = 0; at < 100_000; at++) deep = { a: deep };
  for (let at = 0; at < 99; at++) shared = { a: shared, b: shared }; // 2^99 ways through it
  const endless = (): object => ({ get a() { return endless(); } }); // prettier-ignore
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  const broken = { get type() { return breaks()(); } }; // prettier-ignore
  const tooMuch = ['`input` is too large to be checked, or nobody can read it.'];
  for (const input of [holdsItself, deep, shared, endless(), proxy, { a: proxy }, { a: broken }])
    assert.deepEqual(misfitsOf(schema, input), tooMuch);
  assert.deepEqual(misfitsOf(schema, { c: 7, a: holdsItself }), ['`input.c` has to be string.', ...tooMuch]);
  assert.deepEqual(misfitsOf({}, new Array(2 ** 32 - 1)), [], 'nothing to look at');
  assert.deepEqual(misfitsOf({ items: {} }, new Array(2 ** 32 - 1)), tooMuch);
  for (const takes of [proxy, broken, { properties: { a: broken } }])
    assert.deepEqual(misfitsOf(takes, { a: 1 }), tooMuch, 'a schema that breaks');
  assert.deepEqual(misfitsOf({ type: broken }, { a: 1 }), [], 'a type that nobody knows');
  assert.deepEqual(
    misfitsOf({ enum: [schema], type: 'null' }, { a: 1 }),
    tooMuch,
    'nobody can write down what would fit',
  );
});

test('in the check of an action an agent reads it, and nobody stops a person', async () => {
  const list = createActions(createTrail({ onFault: never }));
  const paid: unknown[] = [];
  const { press } = list.add('pay', {
    does: 'Pays',
    takes: pay,
    check: ({ input }) => misfitsOf(pay, input),
    run: (input) => void paid.push(input),
  });
  const agent = list.agent();
  agent.look();
  const why = ['`input.euros` has to be number.'];
  assert.deepEqual(await agent.ask('pay', { euros: '5', to: 'A' }), { refused: 'does not fit', why });
  assert.equal(paid.length, 0);
  await agent.ask('pay', { euros: 5, to: 'A' });
  press({ euros: '7', to: 'A' });
  await soon();
  assert.deepEqual(paid, [{ euros: 5, to: 'A' }, { euros: '7', to: 'A' }]); // prettier-ignore
});
