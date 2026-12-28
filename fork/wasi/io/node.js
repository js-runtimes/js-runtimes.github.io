// The system by the modules of Node.js, for compilers that bring them to WASI.
import { appendFileSync, closeSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';

export const args = () => process.argv.slice(2);
export const env = name => process.env[name];
export const exit = code => process.exit(code);
/** All of the standard input. */
export const input = () => readFileSync(0);
export const read = path => readFileSync(path);
export const readAt = (path, position, length) => {
  const file = openSync(path, 'r'), bytes = new Uint8Array(length);
  const count = readSync(file, bytes, 0, length, position);
  closeSync(file);
  return bytes.subarray(0, count);
};
export const write = (path, bytes) => writeFileSync(path, bytes);
export const append = (path, bytes) => appendFileSync(path, bytes);
export const sizeOf = path => statSync(path).size;
export const makeFolder = path => mkdirSync(path);
export const list = path => readdirSync(path);
export const rename = (from, to) => renameSync(from, to);
export const remove = path => unlinkSync(path);
export const removeFolder = path => rmdirSync(path);
