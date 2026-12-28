import assert from 'node:assert/strict';
import { test } from 'node:test';
import { faultsTo, safely } from './safely.ts';

const later = () => new Promise((resolve) => setTimeout(resolve));
const throws = (error: unknown) => () => {
  throw error;
};
const rejects = (error: unknown) => async () => {
  throw error;
};

test('it is called in the same moment, with the very thing', () => {
  const heard: unknown[] = [];
  const event = {};
  void safely((given) => heard.push(given), throws('nothing breaks here'))(event);
  assert.equal(heard[0], event);
});

test('what breaks in it, now or later, stops nobody', async () => {
  const faults: unknown[] = [];
  for (const breaks of [throws('now'), rejects('later')]) void safely(breaks, (fault) => faults.push(fault))(undefined);
  await later();
  assert.deepEqual(faults, ['now', 'later']);
});

test('without anybody to tell, or when that breaks too, the console hears of a fault', async (t) => {
  const said = t.mock.method(console, 'error', () => {});
  for (const tell of [undefined, throws('worse'), rejects('worst')]) void faultsTo(tell)('broken');
  await later();
  assert.deepEqual(
    said.mock.calls.map(({ arguments: [, fault] }) => fault),
    ['broken', 'worse', 'worst'],
  );
});
