/**
 * Small libraries, small helpers that can each be tested alone, and one folder that puts them together. This test holds
 * us to it. When it complains, make the code smaller, and never the numbers larger.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

/** Each folder is a small library, and these are the others that it may know. The facade may know all of them. */
const KNOWS: Record<string, string[]> = {
  faults: [],
  data: ['faults'],
  actor: [],
  news: [],
  words: ['data', 'faults'],
  around: ['faults'],
  checks: ['data', 'faults'],
  hiding: ['data'],
  record: ['data'],
  steps: ['actor', 'data', 'hiding'],
  actions: ['actor', 'checks', 'data', 'faults', 'steps', 'words'],
  look: ['actions', 'data', 'faults', 'steps'],
  turn: ['actions', 'checks', 'faults'],
  tools: ['actions'],
  takes: ['faults'],
  facade: [
    'actions',
    'actor',
    'around',
    'checks',
    'data',
    'faults',
    'hiding',
    'look',
    'news',
    'record',
    'steps',
    'turn',
    'words',
  ],
};
/** Lines without the comments, and without empty ones. */
const MOST_LINES = { helper: 65, shapes: 100, core: 1400 };
/** Each has a door of its own, so an app that does not open it loads nothing of it. */
const MOST_LINES_BESIDE: Record<string, number> = { tools: 150, takes: 60 };
/** What a file may take from other packages. The server is the only one that needs more than foottrace. */
const PACKAGES = ['foottrace', 'foottrace/write', 'foottrace/paths'];
const PACKAGES_OF: Record<string, string[]> = {
  'tools/mcp.ts': ['@modelcontextprotocol/sdk/server/index.js', '@modelcontextprotocol/sdk/types.js'],
};
/** How many other files a helper may use. One that needs more has more than one job. */
const MOST_PARTS = 3;

const src = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFileSync(join(src, path), 'utf8');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(
  (path) => path.endsWith('.ts') && !path.endsWith('.test.ts') && !path.startsWith('testing/'),
);
const isDoor = (path: string) => path.endsWith('index.ts');
const isShapes = (path: string) => path.endsWith('types.ts');
const helpers = files.filter((path) => !isDoor(path) && !isShapes(path));
const linesOf = (path: string) =>
  read(path)
    .replace(/\/\*.*?\*\//gs, '')
    .split('\n')
    .filter((line) => line.trim() && !line.trim().startsWith('//')).length;
/** What a file gets from others. `parts` are the names that it uses, and not only their shapes. */
const importsOf = (path: string) =>
  [...read(path).matchAll(/^(?:import|export)( type)? ([^;]*?) from '([^']+)';/gms)].map(([, type, what, from]) => ({
    from,
    parts: type ? [] : (what.match(/(type )?\w+/g) ?? []).filter((name) => !name.startsWith('type ')),
  }));

test('it finds the files', () => assert.ok(helpers.length > 20 && helpers.flatMap(importsOf).length > 40));

const linesOfAll = (some: string[]) => some.map(linesOf).reduce((sum, lines) => sum + lines, 0);
const folderOf = (path: string) => path.split('/')[0]!;

test('the core stays small', () => {
  const lines = linesOfAll(files.filter((path) => !(folderOf(path) in MOST_LINES_BESIDE)));
  assert.ok(lines <= MOST_LINES.core, `${lines} lines`);
});

for (const [folder, most] of Object.entries(MOST_LINES_BESIDE))
  test(`${folder} stays small, and nothing in the core loads it`, () => {
    const lines = linesOfAll(files.filter((path) => folderOf(path) === folder));
    assert.ok(lines > 0 && lines <= most, `${lines} lines`);
    for (const path of files.filter((path) => folderOf(path) !== folder))
      assert.ok(!importsOf(path).some(({ from }) => from.includes(`/${folder}/`)), `${path} loads it`);
  });

for (const path of files)
  test(`${path} is small, and knows only what it may`, () => {
    const lines = linesOf(path);
    assert.ok(lines <= (isShapes(path) ? MOST_LINES.shapes : MOST_LINES.helper), `${lines} lines`);
    const [own] = path.split('/');
    for (const { from } of importsOf(path)) {
      if (!from.startsWith('.')) {
        assert.ok((PACKAGES_OF[path] ?? PACKAGES).includes(from), from);
        continue;
      }
      const [to, file] = relative(src, join(src, dirname(path), from)).split('/');
      if (to === own) continue;
      assert.equal(file, 'index.ts', `it goes into ${to} past its door`);
      assert.ok(path === 'index.ts' || KNOWS[own].includes(to), `${own} may not know ${to}`);
    }
  });

for (const path of helpers)
  test(`${path} can be tested alone, and is`, () => {
    const beside = path.replace(/\.ts$/, '.test.ts');
    assert.ok(existsSync(join(src, beside)), 'it has no test beside it');
    const name = path.split('/').at(-1)!;
    assert.ok(read(beside).includes(`from './${name}'`), 'its test does not open it');
    if (path.startsWith('facade/')) return; // to put parts together is its job
    const own = importsOf(path).filter(({ from, parts }) => from.startsWith('.') && parts.length);
    assert.ok(own.length <= MOST_PARTS, `it uses ${own.map(({ from }) => from).join(', ')}`);
  });
