import { mkdirSync, writeFileSync } from 'node:fs';
import npmEngine from '../../fork/npm-engine.mjs';
import { awfy, portOf } from '../../fork/bench/awfy.mjs';

/** The port of "Are We Fast Yet" that Zena's authors made for their own comparison. */
const PORT = 'https://raw.githubusercontent.com/elematic/zena/08f7d177658635aca1fcd29997b2827fbd2df256/benchmarks/are-we-fast-yet/assemblyscript';
const files = [ 'benchmark', 'som', 'json-input', 'wasi_snapshot_preview1', ...awfy.map(program => portOf(program).file) ];

export default async () => {
  const installed = npmEngine('assemblyscript', 'assemblyscript')();
  const folder = 'tools/assemblyscript/awfy';
  mkdirSync(folder, { recursive: true });
  await Promise.all(files.map(async file => {
    const response = await fetch(`${PORT}/${file}.ts`);
    if (!response.ok) throw new Error(`${file}.ts: ${response.status}`);
    writeFileSync(`${folder}/${file}.ts`, await response.text());
  }));
  return installed;
};
