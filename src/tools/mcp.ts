/** A door of its own: an agent's tools as an MCP server. One job: hand the calls on. */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { ServedTools, Tool } from './types.ts';

/** What a client gets to know of a tool. Whatever else its library keeps there stays here. */
const known = ({ name, description, inputSchema, outputSchema, annotations }: Tool) => ({
  name,
  description,
  inputSchema,
  outputSchema,
  annotations,
});

/**
 * One server is for one agent, and so for one client: an agent remembers what it has read. You connect it to a transport
 * yourself. An answer waits until the action has ended. There is no other limit than the one of the client: when that one
 * cancels, or waits no longer, an open question goes away, and the next look says what was done all the same. One that only
 * goes away need not say so. So close the server when you know of it.
 */
export function mcpServer(served: ServedTools, about: { name: string; version: string }): Server {
  const server = new Server(about, { capabilities: { tools: {} }, instructions: served.system });
  const hasShape = (name: string) => served.tools.some((tool) => tool.name === name && tool.outputSchema);
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: served.tools.map(known) }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }, { requestId, signal }) => {
    const call = { name: params.name, input: params.arguments, id: `mcp-${requestId}` };
    const [answer] = await served.turn([call], signal);
    const text = JSON.stringify(answer);
    const content = [{ type: 'text', text }];
    if (served.isError?.(answer)) return { content, isError: true };
    return hasShape(call.name) ? { content, structuredContent: JSON.parse(text) } : { content };
  });
  return server;
}
