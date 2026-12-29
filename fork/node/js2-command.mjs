// Runs a program of js2 in Node.js: node js2-command.mjs <program.wasm> <threads.js of js2>
// A program that names `node:worker_threads`, as the helpers of Node's tests do, needs a host that starts threads.
// Wasmtime has none, and js2 documents `runCommand` for them. The program still reaches the system only through WASI.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [ program, js2 ] = process.argv.slice(2);
const { runCommand } = await import(pathToFileURL(js2));
process.exitCode = runCommand(readFileSync(program), { args: [ program ], env: process.env, preopens: { '/': '/' } });
