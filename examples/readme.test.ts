/** The examples in the guides are these files, and they print what the guides say. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createActions, createTrail, type Action, type Actions } from 'foottrailjs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

for (const [name, guide] of [
  ['first.ts', '../README.md'],
  ['order-desk.ts', '../README.md'],
  ['model.ts', '../docs/guide.md'],
  ['chart.ts', '../docs/guide.md'],
  ['other-tools.ts', '../docs/guide.md'],
  ['go-back.ts', '../docs/guide.md'],
])
  test(`${guide} shows ${name} and what it prints`, () => {
    const file = new URL(name, import.meta.url).pathname;
    const printed = execFileSync(process.execPath, ['--no-warnings', file], { encoding: 'utf8' });
    assert.ok(read(guide).includes(`\`\`\`ts\n${read(name)}\`\`\``), 'it has another example');
    if (printed)
      assert.ok(read(guide).includes(`\`\`\`text\n${printed}\`\`\``), `it says something else than:\n${printed}`);
  });

test('the rule of a page in the guide stops an agent, and lets no broken rule of a library pass', async () => {
  const list = createActions(createTrail({ start: { popUp: true }, onFault: () => {} }));
  const plain: Action = {
    does: 'Clears',
    reads: [],
    writes: [],
    run: () => 1,
    tells: () => ({ changes: { popUp: false } }),
  };
  const broken = { ...plain, needs: () => undefined } as unknown as Action; // as in plain JavaScript
  const joinChart = (page: Pick<Actions, 'add'>) => (page.add('clear', plain), page.add('forgot-its-return', broken));
  // The guide shows these very lines.
  joinChart({
    add: (name: string, action: Action) => {
      // Not `?? false`: a rule that forgot its `return` lets no agent through, and that has to stay so.
      const theirs: Action['needs'] = (asked) => (action.needs ? action.needs(asked) : false);
      const needs: Action['needs'] = (asked) => [theirs(asked), !!asked.state.popUp && 'A pop-up is open'].flat();
      return list.add(name, { ...action, needs });
    },
  });
  const [own] = /^  joinChart\(\{\n.*?^  \}\);\n/ms.exec(read('readme.test.ts'))!;
  assert.ok(
    read('../docs/guide.md').includes(`\`\`\`ts\n${own.replaceAll(/^  /gm, '')}\`\`\``),
    'the guide has another one',
  );

  const agent = list.agent();
  agent.look();
  assert.equal((await agent.ask('clear')).refused, 'not now');
  list.begin('close', { by: 'user', reads: [] }).done({ popUp: false });
  agent.look();
  assert.equal((await agent.ask('forgot-its-return')).refused, 'cannot tell');
  assert.equal((await agent.ask('clear')).ended, 'done');
});
