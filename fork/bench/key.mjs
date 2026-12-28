import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import engines, { installedAs, runsInV8 } from './engines.mjs';

export const hash = (...parts) => parts.reduce((sum, part) => sum.update(part), createHash('sha256')).digest('hex').slice(0, 16);

const read = file => readFileSync(file, 'utf8');
/** For a compiler that scripts of ours start: its name, its command and those scripts, with what it runs in V8. */
const scriptOf = name => {
  const command = engines[name].compile?.('source', 'program') ?? [], scripts = command.filter(x => x.endsWith('.mjs'));
  return scripts.length ? [ name, ...command.filter(x => !scripts.includes(x)), ...scripts.map(read), ...(runsInV8(name) ? [ read(join(import.meta.dirname, 'v8-wasi.js')) ] : []) ] : [];
};

/** Changes with everything that a result of an engine depends on. `versions` has those of the engines and Wasmtime. */
export const keyOf = (name, versions, programs, measuring) => {
  const version = versions[installedAs(name)], { compile, run, runtime } = engines[name];
  if (!version) throw new Error(`no version of ${name}`);
  const commands = [ compile, run, ...scriptOf(name) ].join(); // their source, so that other options count as a change
  return hash(version, programs, measuring, commands, runtime?.includes('wasmtime') ? versions.wasmtime : '', runtime?.includes('v8/d8') ? versions.v8 : '');
};
