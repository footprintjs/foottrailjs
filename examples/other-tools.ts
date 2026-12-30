import { misfitsOf } from 'foottrailjs/takes';
import type { ServedTools, ToolCall } from 'foottrailjs/tools';

const rides = new Map(Object.entries({ Oslo: 12, Bergen: 7 }));
const inputSchema = { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } as const;

/** Your own function: it may wait for a server, and it may break. */
async function count(city: string) {
  if (!rides.has(city)) throw new Error(`no ${city} in the table rides_2026`);
  return { rides: rides.get(city) };
}

async function answer({ name, input }: ToolCall) {
  const why = name === 'rides' ? misfitsOf(inputSchema, input) : ['There is no such tool'];
  if (why.length) return { refused: why };
  try {
    return await count((input as { city: string }).city);
  } catch {
    return { broke: 'The rides cannot be counted now' }; // in words of your own, as a client reads them
  }
}

const charts: ServedTools = {
  system: 'You can count the rides of a city.',
  tools: [
    { name: 'rides', description: 'Counts the rides of a city', inputSchema, annotations: { readOnlyHint: true } },
  ],
  turn: (calls) => Promise.all(calls.map(answer)), // without `Promise.all`, each answer would arrive as `{}`
  isError: (said) => Object.hasOwn(said as object, 'broke'),
};

for (const city of ['Oslo', 5, 'Rome']) console.log(await charts.turn([{ name: 'rides', input: { city } }]));
