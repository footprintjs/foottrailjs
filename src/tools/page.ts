/** An agent's tools in the page, for an agent that the browser brings (WebMCP). One job: put them there, and take them away. */
import type { ServedTools, Tool } from './types.ts';

/** A newer browser says with it when nobody waits for this call any more. */
interface Waiting {
  readonly signal?: AbortSignal;
}

/** What the browser has for this. Its place differs between browsers, so the app hands it over. */
export interface PageTools {
  registerTool(
    tool: Tool & { annotations: typeof OTHERS; execute(input: unknown, call?: Waiting): Promise<unknown> },
    options: { signal: AbortSignal },
  ): unknown;
}
/** What an app shows can hold the words of others, and nobody here can tell where. */
const OTHERS = { untrustedContentHint: true };

/** Ends with the first of them. */
const either = (one: AbortSignal, other?: AbortSignal) => (other ? AbortSignal.any([one, other]) : one);

/** All or none are there. After `stop`, or when `until` ends, no call is taken any more, and an open question goes
 * away. What was begun goes on. */
export async function putInPage(served: ServedTools, page: PageTools, until?: AbortSignal) {
  const own = new AbortController();
  const signal = either(own.signal, until);
  const stop = () => own.abort();
  try {
    for (const { name, description, inputSchema, annotations } of served.tools) {
      signal.throwIfAborted();
      const execute = async (input: unknown, call?: Waiting) => {
        signal.throwIfAborted();
        const [answer] = await served.turn([{ name, input }], either(signal, call?.signal));
        return JSON.parse(JSON.stringify(answer)) as unknown; // no part that only the app may use
      };
      const parts = structuredClone({ inputSchema, annotations: { ...annotations, ...OTHERS } });
      await page.registerTool({ name, description, ...parts, execute }, { signal });
    }
  } catch (fault) {
    stop();
    throw fault;
  }
  return { stop };
}
