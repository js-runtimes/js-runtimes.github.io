// Runs a compiler that refuses programs which replace a part of a built-in object: node own-random.mjs <source> <command ...>
// Octane replaces `Math.random` to get the same numbers each time. The command gets a copy of the source, in the place of
// the source, where that replacement has a name of its own.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const [ source, ...command ] = process.argv.slice(2);
const text = readFileSync(source, 'utf8');
let given = source;
if (/Math\.random = /.test(text)) {
  given = join(mkdtempSync(join(tmpdir(), 'random-')), basename(source));
  writeFileSync(given, `var seededRandom = Math.random; ${text.replaceAll('Math.random', 'seededRandom')}`);
}
const [ first, ...rest ] = command.map(part => (part === source ? given : part));
process.exit(spawnSync(first, rest, { stdio: 'inherit' }).status ?? 1);
