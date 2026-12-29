import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as words from './words.ts';

test('each text says something, and names each word of an answer that a model has to know', () => {
  for (const text of Object.values(words)) assert.ok(text.trim().length > 20);
  for (const word of ['offers', 'notNow', 'more', 'happened', 'changed', 'incomplete', 'earlier', 'state', 'found'])
    assert.ok(`${words.LOOK}${words.ABOUT}`.includes(`"${word}"`), word);
  for (const word of ['ended', 'say', 'changes', 'refused', 'why', 'now'])
    assert.ok(words.ASK.includes(`"${word}"`), word);
});
