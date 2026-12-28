/** The names that an app hides. One job: refuse one that would find nothing, as nobody would hear of it. */
export function hiddenNames(names: unknown): ReadonlySet<string> {
  if (!Array.isArray(names) || !names.every((name) => typeof name === 'string' && name !== ''))
    throw new TypeError('What is hidden is a list of names.');
  const wrong = names.find((name) => /[.*[\]]/.test(name));
  if (wrong !== undefined)
    throw new TypeError(`Not a name to hide: ${wrong}. Say only "mail", and each mail is hidden, wherever it stands.`);
  return new Set(names);
}
