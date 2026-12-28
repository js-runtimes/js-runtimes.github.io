// Compiles a program with ComponentizeJS to a command of WASI 0.2: node component.mjs <source> <program>
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { finish } from '../bench/host.mjs';

const [ source, program ] = process.argv.slice(2);
const { componentize } = await import(pathToFileURL(resolve('tools/nightmonkey/node_modules/@bytecodealliance/componentize-js/src/componentize.js')));
const { component } = await componentize({ sourcePath: resolve(source), witPath: join(import.meta.dirname, 'io/component.wit'), worldName: 'program', disableFeatures: [ 'http', 'fetch-event' ], enableNightmonkey: true });
writeFileSync(`${program}.wasm`, component);
finish(program);
