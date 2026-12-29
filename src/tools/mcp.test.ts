import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { soon } from '../testing/index.ts';
import { mcpServer } from './mcp.ts';
import { TOOLS } from './tools.ts';
import type { ToolCall } from './types.ts';

/** A real client of MCP, on the other side of the line. */
async function clientOf(turn: (...given: unknown[]) => Promise<unknown[]>) {
  const server = mcpServer(
    { system: 'How to work', tools: TOOLS, turn: turn as never },
    { name: 'desk', version: '1.0.0' },
  );
  const client = new Client({ name: 'outside', version: '1.0.0' });
  const [here, there] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(here), client.connect(there)]);
  return client;
}

test('a client from outside gets how to work, and the two tools', async () => {
  const client = await clientOf(async () => [{}]);
  assert.equal(client.getInstructions(), 'How to work');
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map(({ name, inputSchema }) => ({ name, inputSchema })),
    TOOLS.map(({ name, inputSchema }) => ({ name, inputSchema })),
  );
  await client.close();
});

test('its call goes on with a name of its own, and it gets the answer as text, without what only the app may use', async () => {
  const calls: unknown[][] = [];
  const client = await clientOf(
    async (...given) => (calls.push(given), [{ refused: 'ask', why: ['Send it?'], yes() {} }]),
  );
  const result = await client.callTool({ name: 'ask', arguments: { action: 'send' } });
  assert.deepEqual(result.content, [{ type: 'text', text: '{"refused":"ask","why":["Send it?"]}' }]);
  await client.callTool({ name: 'ask', arguments: { action: 'send' } });
  const [[[first]], [[second]]] = calls as [[ToolCall[]], [ToolCall[]]];
  const ids = [first.id, second.id];
  assert.ok(ids.every((id) => /^mcp-\d+$/.test(String(id))) && ids[0] !== ids[1], String(ids));
  assert.deepEqual([first.name, first.input], ['ask', { action: 'send' }]);
  await client.close();
});

test('when the client gives up, the one who works on its call hears that nobody waits any more', async () => {
  let until!: AbortSignal;
  const client = await clientOf((...given) => ((until = given[1] as AbortSignal), new Promise(() => {})));
  const stop = new AbortController();
  const asked = client.callTool({ name: 'ask', arguments: { action: 'send' } }, undefined, { signal: stop.signal });
  await soon();
  assert.equal(until.aborted, false);
  stop.abort();
  await assert.rejects(asked);
  await soon();
  assert.equal(until.aborted, true);
  await client.close();
});
