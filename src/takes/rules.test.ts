import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kindOf, partsOf, rulesOf } from './rules.ts';

/** One of each kind, and two numbers. */
const EACH = ['', 1, 1.5, true, [], {}, null];
const fitting = (schema: unknown) => EACH.filter((value) => rulesOf(schema).fits(value));

test('a kind has the name that JSON Schema gives it', () => {
  assert.deepEqual(EACH.map(kindOf), ['string', 'number', 'number', 'boolean', 'array', 'object', 'null']);
});

test('the parts are its own that have a value, and only an object has some', () => {
  const given = Object.assign(Object.create({ old: 1 }), { a: 1, b: undefined, c: null });
  assert.deepEqual([...partsOf(given)], [['a', 1], ['c', null]]); // prettier-ignore
  assert.deepEqual(
    [...partsOf(JSON.parse('{ "__proto__": 1, "constructor": 2 }')).keys()],
    ['__proto__', 'constructor'],
  );
  for (const value of [undefined, null, 'ab', 7, true, ['a'], () => {}]) assert.equal(partsOf(value).size, 0);
});

test('a type fits, alone or as one of a list', () => {
  const all = [
    ['string', ['']],
    ['number', [1, 1.5]],
    ['integer', [1]],
    ['boolean', [true]],
    ['array', [[]]],
    ['object', [{}]],
    ['null', [null]],
    [
      ['string', 'null'],
      ['', null],
    ],
    [
      ['integer', 'string'],
      ['', 1],
    ],
  ] as const;
  for (const [type, fits] of all) assert.deepEqual(fitting({ type }), fits, String(type));
});

test('without a type everything fits, and so it does with one that nobody knows here', () => {
  for (const type of [undefined, null, [], 'uuid', ['string', 'uuid'], 7, {}])
    assert.deepEqual(fitting({ type }), EACH);
});

test('one of the values fits, and nothing else', () => {
  assert.deepEqual(fitting({ enum: ['', 1, null] }), ['', 1, null]);
  assert.deepEqual(fitting({ const: null }), [null]);
  assert.deepEqual(fitting({ type: 'string', enum: ['A'] }), []);
  assert.deepEqual(fitting({ type: 'string', enum: ['', 1] }), ['']);
  // Two objects can be the same without being one, and nobody looks into them here.
  for (const none of [[], 'A', undefined, [{ a: 1 }], ['A', []]]) assert.deepEqual(fitting({ enum: none }), EACH);
});

test('the words say what fits', () => {
  const words = (schema: unknown) => rulesOf(schema).words();
  assert.equal(words({ type: 'string' }), 'string');
  assert.equal(words({ type: ['string', 'null'] }), 'string or null');
  assert.equal(words({ type: 'string', enum: ['asc', 'desc'] }), '"asc" or "desc"');
  assert.equal(words({ const: 1 }), '1');
  assert.equal(words({}), 'there');
});

test('it says which parts have to be there, and what is known of each part', () => {
  const [a, others, items] = [{ type: 'string' }, { type: 'number' }, { type: 'null' }];
  const rules = rulesOf({ properties: { a }, required: ['a', 7, 'b'], additionalProperties: others, items });
  assert.deepEqual(
    [rules.required, [...rules.parts], rules.others, rules.items],
    [['a', 'b'], [['a', a]], others, items],
  );
  assert.deepEqual(rulesOf({ required: true, properties: [a] }).required, []);
});

test('where something else has a say too, it does not claim to know', () => {
  assert.equal(rulesOf({ additionalProperties: false, patternProperties: { '^x-': {} } }).others, undefined);
  assert.equal(rulesOf({ items: { type: 'string' }, prefixItems: [{ type: 'number' }] }).items, undefined);
});

/** It says nothing at all, so everything goes through. */
function saysNothing(schema: unknown) {
  const { required, parts, others, items } = rulesOf(schema);
  assert.deepEqual([fitting(schema), required, parts.size, others, items], [EACH, [], 0, undefined, undefined]);
}

test('beside a word that sends the reader elsewhere, nothing is known', () => {
  const known = {
    type: 'string',
    enum: ['A'],
    required: ['a'],
    properties: { a: {} },
    additionalProperties: false,
    items: {},
  };
  for (const word of ['$ref', 'allOf', 'anyOf', 'oneOf', 'nullable']) saysNothing({ ...known, [word]: [] });
});

test('what is no schema says nothing, and neither do words that it has only inherited', () => {
  const inherited = Object.create({ type: 'string', required: ['a'] });
  for (const schema of [undefined, null, true, false, 'string', 7, ['string'], new Map(), () => {}, inherited])
    saysNothing(schema);
});
