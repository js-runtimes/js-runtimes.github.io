import { join } from 'node:path';
import { timesRuns } from '../../fork/times.mjs';
import { $$ } from '../../util.js';

const script = join(import.meta.dirname, 'script.js');

export default timesRuns((file, module = false) => $$('tools/bun/node_modules/.bin/bun', module ? [ file ] : [ script, file ]));
