// Runs a module or a component for WASI in V8, that is in Node.js: node in-v8.mjs <program.wasm> <folder of the component's JavaScript or -> [argument ...]
// V8 itself knows neither WASI nor components. For WASI 0.1 the host is Node.js's own `node:wasi`, for 0.2 the shim of the Bytecode Alliance.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [ module, component, ...args ] = process.argv.slice(2);
if (component === '-') {
  const { WASI } = await import('node:wasi');
  const wasi = new WASI({ version: 'preview1', args: [ module, ...args ], env: process.env, preopens: { '.': '.' }, returnOnExit: false });
  const { instance } = await WebAssembly.instantiate(readFileSync(module), wasi.getImportObject());
  wasi.start(instance);
} else {
  // it gives a program the arguments and the environment of this one
  process.argv.splice(1, 3, module);
  const { _setPreopens } = await import(pathToFileURL(join(component, 'node_modules/@bytecodealliance/preview2-shim/dist/nodejs/filesystem.js')));
  _setPreopens({ '.': '.' });
  const { run } = await import(pathToFileURL(join(component, 'program.js')));
  await run.run();
}
