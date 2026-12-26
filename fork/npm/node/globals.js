// What Node has in every module. Engines without a Node.js API get it from here.
export { default as process } from './process.js';
export { Buffer } from 'buffer';
export { URL } from './url.js';
export const __filename = '/project/program.js', __dirname = '/project';
// Shells without timers get ones that don't wait.
const soon = (f, _, ...args) => { Promise.resolve().then(() => f(...args)); };
export const setTimeout = globalThis.setTimeout ?? soon, clearTimeout = globalThis.clearTimeout ?? (() => {});
export const setImmediate = globalThis.setImmediate ?? ((f, ...args) => soon(f, 0, ...args));
