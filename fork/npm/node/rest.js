// Modules of Node that the packages load, but that their test programs do not reach.
const nothing = () => {};
export const env = {};
export const isatty = () => false;
export const randomFillSync = array => array, createHash = nothing, randomBytes = nothing;
export const spawn = nothing, spawnSync = nothing, execFile = nothing, execFileSync = nothing, createServer = nothing, request = nothing, get = nothing, connect = nothing, isIP = () => 0;
export const createRequire = nothing, createDeflateRaw = nothing, createInflateRaw = nothing, constants = {}, Z_DEFAULT_WINDOWBITS = 15;
export const performance = { now: () => Date.now() };
export const channel = () => ({ hasSubscribers: false, publish: nothing }), tracingChannel = () => ({ hasSubscribers: false, start: channel(), end: channel(), asyncStart: channel(), asyncEnd: channel(), error: channel(), traceSync: (f, _, self, ...args) => f.apply(self, args), tracePromise: (f, _, self, ...args) => f.apply(self, args) });
export class AsyncResource { static bind(f) { return f; } runInAsyncScope(f, self, ...args) { return f.apply(self, args); } }
export class AsyncLocalStorage { run(_, f, ...args) { return f(...args); } getStore() {} }
export class Server {}
export const STATUS_CODES = {};
export default { isatty, randomFillSync, createHash, randomBytes, spawn, spawnSync, execFile, execFileSync, createServer, request, get, connect, isIP, createRequire, createDeflateRaw, createInflateRaw, constants, Z_DEFAULT_WINDOWBITS, performance, channel, tracingChannel, AsyncResource, AsyncLocalStorage, Server, STATUS_CODES };
