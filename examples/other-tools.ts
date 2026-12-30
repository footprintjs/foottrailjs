import { misfitsOf } from 'foottrailjs/takes';
import type { ServedTools } from 'foottrailjs/tools';

const rides = new Map(Object.entries({ Oslo: 12, Bergen: 7 }));
const inputSchema = { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } as const;

const charts: ServedTools = {
  system: 'You can count the rides of a city.',
  tools: [
    { name: 'rides', description: 'Counts the rides of a city', inputSchema, annotations: { readOnlyHint: true } },
  ],
  turn: async (calls) =>
    calls.map(({ name, input }) => {
      const why = name === 'rides' ? misfitsOf(inputSchema, input) : ['There is no such tool'];
      return why.length ? { refused: why } : { rides: rides.get((input as { city: string }).city) ?? 0 };
    }),
};

for (const city of ['Oslo', 5]) console.log(await charts.turn([{ name: 'rides', input: { city } }]));
