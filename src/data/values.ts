/** Values by name, such as a state or a row. One job: keep only those that have a value, and let nobody change them. */
export type Values = Readonly<Record<string, unknown>>;

/** A name without a value would look like an answer. */
export const onlyGiven = <Row extends object>(row: Row): Row =>
  Object.freeze(Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined))) as Row;

/** The next state. This one stays as it is. In the changes, `undefined` takes a name away. */
export const withChanges = (values: Values, changes: Values): Values => onlyGiven({ ...values, ...changes });
