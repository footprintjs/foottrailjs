import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOOLS } from './tools.ts';

test('two tools, and nothing but what each one names', () => {
  assert.deepEqual(
    TOOLS.map(({ name }) => name),
    ['look', 'ask'],
  );
  for (const { inputSchema, description } of TOOLS)
    assert.ok(description && inputSchema.additionalProperties === false);
  assert.deepEqual(
    TOOLS.map(({ inputSchema }) => inputSchema.required),
    [[], ['action']],
  );
});

test('a host may let a model look without asking anybody, and not more', () => {
  assert.deepEqual(
    TOOLS.map(({ annotations }) => annotations.readOnlyHint),
    [true, false],
  );
});
