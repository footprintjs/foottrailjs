/** A whole small server over HTTP, for an agent that is no part of the app. */
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createActions, createTrail } from 'foottrailjs';
import { mcpServer } from 'foottrailjs/mcp';
import { misfitsOf } from 'foottrailjs/takes';
import { agentTools } from 'foottrailjs/tools';

const list = createActions(createTrail());
const takes = { type: 'object', properties: { order: { type: 'string' } }, required: ['order'] };
list.add('open-order', {
  does: 'Opens an order',
  takes,
  reads: [],
  writes: ['order'],
  check: ({ input }) => misfitsOf(takes, input), // an agent can send anything
  run: ({ order }: { order: string }) => ({ order }),
  tells: (changes) => ({ changes }),
});

const port = Number(process.env.PORT ?? 3000);
const names = [`localhost:${port}`, `127.0.0.1:${port}`];
const clients = new Map<string, StreamableHTTPServerTransport>();

/** Each client has an agent of its own and keeps it, as an agent remembers what it has read. */
async function welcome() {
  const client = new StreamableHTTPServerTransport({
    maxRequestBodySize: 100_000,
    sessionIdGenerator: randomUUID,
    onsessioninitialized: (id) => void clients.set(id, client),
    onsessionclosed: (id) => void clients.delete(id),
  });
  await mcpServer(agentTools(list.agent()), { name: 'orders', version: '1.0.0' }).connect(client);
  return client;
}

const server = createServer(async (request, response) => {
  // This is for programs. A web page can reach this computer too, even under a name of its own, so none gets in.
  const { host = '', origin } = request.headers;
  if (origin || !names.includes(host)) return void response.writeHead(403).end();
  const session = request.headers['mcp-session-id'];
  const client = session ? clients.get(String(session)) : await welcome();
  // It is over: by the rules of MCP this client has to begin anew.
  if (!client) return void response.writeHead(404).end();
  await client.handleRequest(request, response);
});
// Without the address, everybody in the same network could get in.
server.listen(port, '127.0.0.1', () => console.log(`An agent can connect to http://localhost:${port}/mcp`));
