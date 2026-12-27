import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import engines, { installedAs } from './engines.mjs';

export const hash = (...parts) => parts.reduce((sum, part) => sum.update(part), createHash('sha256')).digest('hex').slice(0, 16);

const js2Build = readFileSync(join(import.meta.dirname, '../js2-build.mjs'), 'utf8');
const zenaCompile = readFileSync(join(import.meta.dirname, '../../engines/zena/compile.mjs'), 'utf8');

/** Changes with everything that a result of an engine depends on. `versions` has those of the engines and Wasmtime. */
export const keyOf = (name, versions, programs, measuring) => {
  const version = versions[installedAs(name)], { compile, run, runtime } = engines[name];
  if (!version) throw new Error(`no version of ${name}`);
  const commands = [ compile, run, ...(name.startsWith('js2') ? [ name, js2Build ] : []), ...(name.startsWith('zena') ? [ name, zenaCompile ] : []) ].join(); // their source, so that other options count as a change
  return hash(version, programs, measuring, commands, runtime?.includes('wasmtime') ? versions.wasmtime : '', runtime?.includes('v8/d8') ? versions.v8 : '');
};
