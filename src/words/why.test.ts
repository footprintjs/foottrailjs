import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kindOf, whyOf } from './why.ts';

test('your own sentences stay as they are', () => {
  for (const isHiding of [true, false]) {
    assert.equal(whyOf('Nobody was there', isHiding), 'Nobody was there');
    assert.equal(whyOf(['Locked.', 'Ask Ann.'], isHiding), 'Locked. Ask Ann.');
  }
});

test('of an error the text is kept, and only its kind when something is hidden', () => {
  assert.equal(whyOf(new RangeError('4111 is too long'), false), '4111 is too long');
  assert.equal(whyOf(new RangeError('4111 is too long'), true), 'RangeError');
  assert.equal(whyOf({ code: 7, message: 'No room' }, false), 'No room');
});

test('something that is no error has no kind: its name can be the very thing', () => {
  assert.equal(whyOf({ name: 'Ann Smith', error: 'unknown' }, true), 'It broke, and did not say why.');
});

test('of what was thrown, only an error has a kind. Anything else can be the very thing', () => {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  assert.equal(kindOf(new RangeError('4111 is too long')), 'RangeError');
  for (const other of ['4111', ['4111'], { name: 'Ann Smith' }, undefined, proxy]) assert.equal(kindOf(other), 'Error');
});

test('something that says nothing gets a sentence, and so does what breaks when somebody looks at it', () => {
  class Odd extends Error {
    override get message(): string {
      throw new Error('no');
    }
  }
  for (const nothing of [undefined, null, 7, {}, [], ['Locked.', 7], Object.create(null), new Error(''), new Odd()])
    assert.equal(whyOf(nothing, false), 'It broke, and did not say why.');
});
