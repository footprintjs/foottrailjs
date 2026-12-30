#!/bin/sh
# The package as an app gets it: installed in a new folder, and the examples checked and run there. As another library
# gets it too: that can hand on each part of it, so TypeScript has to find a public name for the type of each.
# Usage: sh check/packed.sh <the package, from `npm pack` after a build> <a folder that is not there yet>
set -eu
here=$PWD
mkdir "$2"
cp -R "$1" README.md docs examples tsconfig.json "$2"
cd "$2"
echo '{ "type": "module" }' >package.json
npm install --ignore-scripts --no-audit --no-fund ./foottrailjs-*.tgz @types/node@22
test -s node_modules/foottrailjs/LICENSE
test -s node_modules/foottrailjs/docs/guide.md
mkdir with-mcp
mv examples/serve.ts examples/serve.test.ts with-mcp # all the rest has to work without the package for MCP
cat >examples/library.ts <<'END'
import { createActions, createTrail } from 'foottrailjs';
export const trail = createTrail();
export const { begin, record, save, state, steps, subscribe } = trail;
export const list = createActions(trail);
export const { add, agent, listen, offers } = list;
export const beginStep = list.begin;
export const { press, remove } = add('open', { does: 'Opens an order', run: (order: string) => order });
export const { ask, look, turn } = agent();
END
node "$here/node_modules/typescript/bin/tsc" -p examples/tsconfig.json --skipLibCheck false \
  --noEmit false --declaration --emitDeclarationOnly --outDir types # the types of the package too
node --no-warnings --test 'examples/*.test.ts'

npm install --ignore-scripts --no-audit --no-fund @modelcontextprotocol/sdk@^1.32.0
mv with-mcp/serve.ts with-mcp/serve.test.ts examples
node "$here/node_modules/typescript/bin/tsc" -p examples/tsconfig.json --skipLibCheck false
node --no-warnings --test examples/serve.test.ts
