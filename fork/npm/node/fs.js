// A few files in memory in place of Node's fs, for packages that look for files.
const files = { '/bin/tool': '', '/bin/sh': '', '/usr/bin/sh': '', '/project/package.json': '{}', '/project/README.md': '# x', '/project/src/a.js': '1', '/project/src/b.css': '', '/project/src/deep/c.js': '2' };
const folders = new Set(Object.keys(files).flatMap(file => file.split('/').slice(1, -1).map((_, i, all) => `/${all.slice(0, i + 1).join('/')}`)).concat('/'));

const plain = path => { const text = String(path?.pathname ?? path).replace(/\/+(\.?\/+)*/g, '/').replace(/\/\.?$/, ''); return text || '/'; };
const missing = (path, call) => Object.assign(new Error(`ENOENT: no such file or directory, ${call} '${path}'`), { code: 'ENOENT', path });
const is = (name, directory) => ({
  name, mode: directory ? 0o40755 : name && /^\/?(usr\/)?bin/.test(name) ? 0o100755 : 0o100644, uid: 0, gid: 0, size: 1,
  isFile: () => !directory, isDirectory: () => directory, isSymbolicLink: () => false,
  isBlockDevice: () => false, isCharacterDevice: () => false, isFIFO: () => false, isSocket: () => false,
});

export const statSync = (path, options) => {
  path = plain(path);
  if (folders.has(path)) return is(path, true);
  if (path in files) return is(path, false);
  if (options?.throwIfNoEntry === false) return undefined;
  throw missing(path, 'stat');
};
export const lstatSync = statSync;
export const existsSync = path => !!statSync(path, { throwIfNoEntry: false });
export const accessSync = path => { statSync(path); };
export const readFileSync = path => { if (plain(path) in files) return files[plain(path)]; throw missing(path, 'open'); };
export const readdirSync = (path, options) => {
  path = plain(path);
  if (!folders.has(path)) throw missing(path, 'scandir');
  const inside = path === '/' ? '/' : `${path}/`;
  const all = [...Object.keys(files), ...folders].filter(x => x !== path && x.startsWith(inside) && !x.slice(inside.length).includes('/'));
  return all.map(x => (options?.withFileTypes ? { ...is(x, folders.has(x)), name: x.slice(inside.length), parentPath: path } : x.slice(inside.length)));
};
export const realpathSync = path => plain(path);
realpathSync.native = realpathSync;
export const readlinkSync = path => { throw missing(path, 'readlink'); };

const later = f => async (...args) => f(...args);
export const promises = { stat: later(statSync), lstat: later(lstatSync), access: later(accessSync), readFile: later(readFileSync), readdir: later(readdirSync), realpath: later(realpathSync), readlink: later(readlinkSync) };
export const { access: accessLater, readFile: readFileLater, realpath: realpathLater, readlink: readlinkLater } = promises;

const withCallback = f => (path, options, done = options) => { let result; try { result = f(path, options); } catch (error) { return void Promise.resolve().then(() => done(error)); } Promise.resolve().then(() => done(null, result)); };
export const stat = withCallback(statSync), lstat = withCallback(lstatSync), readdir = withCallback(readdirSync), access = withCallback(accessSync), readFile = withCallback(readFileSync), realpath = withCallback(realpathSync);
export const constants = { R_OK: 4, W_OK: 2, X_OK: 1, F_OK: 0 };
export default { statSync, lstatSync, existsSync, accessSync, readFileSync, readdirSync, realpathSync, readlinkSync, promises, stat, lstat, readdir, access, readFile, realpath, constants };
