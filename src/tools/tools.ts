/** Two tools are enough for any app. One job: their names, and the form of what each takes. */
import type { Tool } from './types.ts';
import { ABOUT, ACTION, ASK, INPUT, LOOK, LOOK_INPUT } from './words.ts';

const shape = (properties: Record<string, object>, ...required: string[]) =>
  ({ type: 'object', properties, required, additionalProperties: false }) as const;

const text = (description: string) => ({ type: 'string', description });
const object = (description: string) => ({ type: 'object', description });

export const TOOLS: readonly Tool[] = [
  {
    name: 'look',
    description: LOOK,
    inputSchema: shape({ about: text(ABOUT), input: object(LOOK_INPUT) }),
    annotations: { readOnlyHint: true },
  },
  {
    name: 'ask',
    description: ASK,
    inputSchema: shape({ action: text(ACTION), input: object(INPUT) }, 'action'),
    annotations: { readOnlyHint: false },
  },
];
