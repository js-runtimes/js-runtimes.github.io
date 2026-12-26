// The global object `process` for the packages.
const nothing = () => {};
const process = {
  env: {}, argv: ['node', 'program'], execArgv: [], platform: 'linux', version: 'v25.0.0', versions: { node: '25.0.0' }, pid: 1, browser: false,
  cwd: () => '/project', nextTick: (f, ...args) => { Promise.resolve().then(() => f(...args)); }, emitWarning: nothing, emit: () => false, reallyExit: nothing,
  on: nothing, once: nothing, off: nothing, addListener: nothing, removeListener: nothing, listeners: () => [], listenerCount: () => 0,
  hrtime: () => [0, 0], umask: () => 18, getuid: () => 0, getgid: () => 0, getgroups: () => [0],
  stdout: { isTTY: false, write: nothing, fd: 1 }, stderr: { isTTY: false, write: nothing, fd: 2 }, stdin: { fd: 0 },
};
export const { env, argv, platform, cwd, stdout, stderr, versions, version, execArgv, nextTick } = process;
export default process;
