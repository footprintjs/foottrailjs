import assert from 'node:assert/strict';
import { test } from 'node:test';
import { follow } from './follow.ts';

function ends() {
  const said: unknown[] = [];
  return {
    said,
    finished: (answer: unknown) => void said.push(['finished', answer]),
    broke: (error: unknown) => void said.push(['broke', error]),
  };
}

test('what is there at once comes back as it is, and was heard before', () => {
  const answer = {};
  const heard = ends();
  assert.equal(
    follow(() => answer, heard),
    answer,
  );
  assert.deepEqual(heard.said, [['finished', answer]]);
});

test('the very error comes back, with its cause', () => {
  const error = new Error('no', { cause: 'the bank' });
  const heard = ends();
  const run = () => {
    throw error;
  };
  assert.throws(
    () => follow(run, heard),
    (thrown) => thrown === error,
  );
  assert.deepEqual(heard.said, [['broke', error]]);
});

test('a promise is heard when it ends, and the same comes back', async () => {
  const heard = ends();
  assert.equal(await follow(async () => 'a', heard), 'a');
  const error = new Error('no');
  await assert.rejects(
    follow(async () => {
      throw error;
    }, heard),
    (thrown) => thrown === error,
  );
  assert.deepEqual(heard.said, [
    ['finished', 'a'],
    ['broke', error],
  ]);
});

test('a question to a database is asked once', async () => {
  let asked = 0;
  const question = {
    then(done: (answer: string) => void) {
      asked++;
      done('a');
    },
  };
  assert.equal(await follow(() => question, ends()), 'a');
  assert.equal(asked, 1);
});

test('an answer that breaks when somebody looks at it comes back all the same', () => {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  const heard = ends();
  assert.ok(follow(() => proxy, heard) === proxy);
  assert.equal(heard.said.length, 1);
});
