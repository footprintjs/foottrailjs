/**
 * What a JSON Schema says of one place. One job: read what is known here, and leave out the rest.
 *
 * Each word of a schema only narrows what fits. So who leaves one out lets too much through, and never too little.
 */
const TYPES: unknown[] = ['string', 'number', 'integer', 'boolean', 'array', 'object', 'null'];
/** Beside one of these, the other words may be only half of it. So nothing is known there. */
const HALF = ['$ref', 'allOf', 'anyOf', 'oneOf', 'nullable'];

export const kindOf = (value: unknown) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** By name, only its own, and only those with a value. What is no object has none. */
export const partsOf = (value: unknown): Map<string, unknown> =>
  new Map(Object.entries(kindOf(value) === 'object' ? Object(value) : {}).filter(([, part]) => part !== undefined));

/** A type that nobody knows here can be anything. */
const isA = (type: unknown, value: unknown) =>
  type === kindOf(value) || (type === 'integer' && Number.isInteger(value)) || !TYPES.includes(type);

export type Rules = ReturnType<typeof rulesOf>;
export function rulesOf(schema: unknown) {
  const all = partsOf(schema);
  const rules = HALF.some((word) => all.has(word)) ? partsOf({}) : all;
  const types = [rules.get('type')].flat();
  const values = rules.has('const') ? [rules.get('const')] : listOf(rules.get('enum'));
  /** An object among the values lets everything through, as nobody looks here whether two of them are the same. */
  const isOpen = !values.length || values.some((one) => Object(one) === one);
  const known = new Set(values);
  return {
    fits: (value: unknown) => (!types.length || types.some((type) => isA(type, value))) && (isOpen || known.has(value)),
    /** What fits, such as `string or null`, or `"asc" or "desc"`. */
    words: () => (values.length ? values.map((one) => JSON.stringify(one)) : types).join(' or ') || 'there',
    required: listOf(rules.get('required')).filter((name) => typeof name === 'string'),
    parts: partsOf(rules.get('properties')),
    /** The schema of all other parts, or `false` when there may be none. With patterns for them, nobody knows here. */
    others: rules.has('patternProperties') ? undefined : rules.get('additionalProperties'),
    /** The schema of each part of a list. When the first ones have their own, nobody knows here. */
    items: rules.has('prefixItems') ? undefined : rules.get('items'),
  };
}
