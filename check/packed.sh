#!/bin/sh
# The package as an app gets it: installed in a new folder, and the examples checked and run there.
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
node "$here/node_modules/typescript/bin/tsc" -p examples/tsconfig.json --skipLibCheck false # the types of the package too
node --no-warnings --test 'examples/*.test.ts'
