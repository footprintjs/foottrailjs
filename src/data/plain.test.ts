import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { isPlainObject, plainCopy } from './plain.ts';

test('a copy holds the same, and changes nothing of the first', () => {
  const given = { text: 'a', list: [1, { deep: true }], isNew: false, nothing: null };
  const copy = plainCopy(given) as typeof given;
  assert.deepEqual(copy, given);
  assert.ok(copy !== given && copy.list !== given.list);
});

test('nobody can change it, however deep', () => {
  const copy = plainCopy({ list: [{ name: 'a' }] }) as { list: { name: string }[] };
  assert.throws(() => (copy.list[0].name = 'b'), TypeError);
  assert.throws(() => copy.list.push({ name: 'c' }), TypeError);
});

test('what has a form for JSON is taken in that form, so a date is a text from the beginning', () => {
  assert.deepEqual(plainCopy({ day: new Date(0), of: { toJSON: () => ['a'] } }), {
    day: '1970-01-01T00:00:00.000Z',
    of: ['a'],
  });
});

test('a copy says the same before and after a file', () => {
  const copy = plainCopy({ sum: NaN, most: Infinity, list: [undefined, 1, , () => 1].slice(0, 3), gone: undefined });
  assert.deepEqual(copy, { sum: null, most: null, list: [null, 1, null] });
  assert.deepEqual(JSON.parse(JSON.stringify(copy)), copy);
});

test('a name without a value is not there', () => {
  assert.deepEqual(Object.keys(plainCopy({ a: undefined, b: 1 }) as object), ['b']);
});

test('one thing in two places is fine, and one that holds itself is not', () => {
  const order = { id: 1 };
  assert.deepEqual(plainCopy({ first: order, last: order }), { first: { id: 1 }, last: { id: 1 } });
  const loop: { self?: unknown } = {};
  loop.self = loop;
  const list: unknown[] = [];
  list.push(list);
  const form = { toJSON: () => form };
  for (const endless of [loop, list, form]) assert.throws(() => plainCopy(endless), /holds itself/);
});

test('a thread with fifty answers in each other is still a real value', () => {
  let thread: object = {};
  for (let n = 0; n < 50; n++) thread = { answer: thread };
  assert.deepEqual(plainCopy(thread), thread);
});

test('anything else is refused, also deep inside', () => {
  class Order {}
  const others = [() => {}, Symbol('a'), 7n, new Map(), new Set(), Promise.resolve(), new Order(), new Error('a'), /a/];
  for (const other of others) assert.throws(() => plainCopy({ list: [other] }), TypeError);
});

test('an object of another window is plain too, and one of a class is not', () => {
  assert.ok(isPlainObject(runInNewContext('({ a: 1 })')) && isPlainObject(Object.create(null)));
  const over = Proxy.revocable({}, {});
  over.revoke();
  for (const other of [undefined, null, 7, 'a', [], () => {}, new Map(), new (class Order {})(), over.proxy])
    assert.equal(isPlainObject(other), false);
});
