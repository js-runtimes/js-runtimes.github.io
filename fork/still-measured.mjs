// Leaves out the results of engines that we no longer measure, which the newest files still hold: node fork/still-measured.mjs <folder of the page's data>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import engines from './bench/engines.mjs';

const measured = results => Object.fromEntries(Object.entries(results).filter(([ engine ]) => engine in engines));
const change = (name, edit) => {
  const file = join(process.argv[2], name);
  if (existsSync(file)) writeFileSync(file, JSON.stringify(edit(JSON.parse(readFileSync(file, 'utf8')))));
};
change('packages.json', all => ({ ...all, engines: measured(all.engines) }));
change('programs.json', all => ({ ...all, programs: all.programs.map(program => ({ ...program, engines: measured(program.engines) })) }));
for (const name of [ 'node.json', 'wasi.json' ]) change(name, all => ({ ...all, engines: measured(all.engines) }));
