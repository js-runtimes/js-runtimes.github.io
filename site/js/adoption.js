// Where the runtimes are in use, and whether programs can use several threads and SIMD, after what their projects and users
// say. Only what a source backs up is here: what is missing is shown as unknown. Looked up in December 2026.
import { projectOf } from './engines.js';

/** By project: [ a known product, its source, whether this product is released ]. */
const used = {
  v8: ['Chrome and Node.js', 'https://v8.dev', true],
  sm: ['Firefox', 'https://spidermonkey.dev', true],
  jsc: ['Safari', 'https://docs.webkit.org/Deep%20Dive/JSC/JavaScriptCore.html', true],
  node: ['Electron', 'https://www.electronjs.org/docs/latest/', true],
  bun: ['Claude Code', 'https://bun.com/blog/bun-joins-anthropic', true],
  bun_aot: ['Claude Code', 'https://bun.com/1.5', true],
  qjs: ['NGINX', 'https://blog.nginx.org/blog/quickjs-engine-support-for-njs', true],
  njs: ['NGINX', 'https://blog.nginx.org/blog/quickjs-engine-support-for-njs', true],
  qjs_ng: ['Qbs, radare2, LLRT', 'https://quickjs-ng.github.io/quickjs/projects', true],
  xs: ['Agoric', 'https://moddable.com/agoric', true],
  libjs: ['Ladybird', 'https://ladybird.org', false],
  javy: ['Shopify Functions', 'https://shopify.dev/docs/apps/build/functions/programming-languages/javascript-for-functions', true],
  nightmonkey: ['Fastly Compute', 'https://bytecodealliance.github.io/StarlingMonkey/ADOPTERS.html', true],
  assemblyscript: ['The Graph', 'https://thegraph.com/docs/en/subgraphs/developing/creating/assemblyscript-mappings', true],
  makecode: ['micro:bit', 'https://microbit.org/code/', true],
};
export const usedIn = id => used[projectOf(id)];

const isStable = version => +/(\d+)\.\d+/.exec(version ?? '')?.[1] >= 1 && !/alpha|beta|rc|pre/i.test(version);
/** Why a runtime counts as ready for production, by the same rule for all, or undefined. `version` is its newest release. */
export const readiness = (id, { version }) => {
  if (isStable(version)) return `Version ${version.replace(/^v/, '')} is released`;
  return usedIn(id)?.[2] ? `In use in ${usedIn(id)[0]}` : undefined;
};
/** Whether there was a commit in the last 90 days, undefined if the last one is not known. */
export const isMaintained = ({ commitAt }) => commitAt && Date.now() - Date.parse(commitAt) < 90 * 864e5;

const WORKERS = 'Workers run on threads of their own and can share memory', IN_WASM = 'As an API: the WebAssembly that a program loads can use it';
/** By entry: whether a program can run on several cores at the same time, and how. */
const threads = {
  v8: [true, WORKERS], sm: [true, WORKERS], jsc: [true, WORKERS], node: [true, WORKERS], bun: [true, WORKERS],
  qjs: [true, 'os.Worker starts a thread, and SharedArrayBuffer is shared between them'],
  xs: [true, 'Workers of the Moddable SDK, each a machine of its own'],
  porffor: [true, 'Workers run on threads of their own, but each gets a copy of a SharedArrayBuffer'],
  perry: [true, 'parallelMap, parallelFilter and spawn run on threads of the system'],
  assemblyscript: [true, 'With shared memory and atomics. The host has to start the threads'],
  jz: [true, 'With shared memory and Atomics. The host has to start the threads'],
  js2: [false, 'Not in a normal build so far'], js2_linear: [false, 'Not in a normal build so far'], js2_native: [false, 'Not in a normal build so far'],
};
/** By entry: whether it calculates several numbers with one instruction, and whether the compiler decides that or the program. */
const simd = {
  v8: [true, IN_WASM], sm: [true, IN_WASM], jsc: [true, IN_WASM], node: [true, IN_WASM], bun: [true, IN_WASM],
  assemblyscript: [true, 'As an API: the type v128'],
  zena: [true, 'As a part of the language'],
  jz: [true, 'The compiler decides, for loops over numbers'],
  js2_linear: [true, 'The compiler decides, for loops over numbers'],
};
export const abilities = { threads: id => threads[id], simd: id => simd[id] };
