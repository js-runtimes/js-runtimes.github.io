import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mayNotBlock } from '../../fork/test-editions.mjs';
import { timesRuns } from '../../fork/times.mjs';
import { $$ } from '../../util.js';

const script = join(import.meta.dirname, 'script.cjs');
// Node.js asks the nearest package.json whether a .js file is a module, as all are that a test imports
writeFileSync('test262/test/package.json', '{ "type": "module" }');
const cannotBlock = [ '--allow-natives-syntax', '--import', 'data:text/javascript,%25SetAllowAtomicsWait(false)' ];

export default timesRuns((file, module = false) => $$('tools/node/node_modules/.bin/node',
  [ '--expose-gc', ...(mayNotBlock(readFileSync(file, 'utf8')) ? cannotBlock : []), ...(module ? [] : [ script ]), file ]));
