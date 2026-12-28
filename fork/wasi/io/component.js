// The system by the interfaces of WASI 0.2 itself, as ComponentizeJS offers them to a program.
import { getArguments, getEnvironment } from 'wasi:cli/environment@0.2.3';
import { exit as end } from 'wasi:cli/exit@0.2.3';
import { getStdin } from 'wasi:cli/stdin@0.2.3';
import { getDirectories } from 'wasi:filesystem/preopens@0.2.3';

const PIECE = 1 << 20;
const folder = () => getDirectories()[0][0];
const open = (path, flags, rights) => folder().openAt({ symlinkFollow: true }, path, flags, rights);
const joined = pieces => {
  const bytes = new Uint8Array(pieces.reduce((sum, x) => sum + x.length, 0));
  let at = 0;
  for (const piece of pieces) { bytes.set(piece, at); at += piece.length; }
  return bytes;
};

export const args = () => getArguments().slice(1);
export const env = name => getEnvironment().find(([key]) => key === name)?.[1];
export const exit = code => end(code ? { tag: 'err' } : { tag: 'ok' });
/** All of the standard input. */
export const input = () => {
  const stream = getStdin(), pieces = [];
  try {
    for (;;) pieces.push(stream.blockingRead(BigInt(PIECE)));
  } catch (error) {
    if (error.payload?.tag !== 'closed') throw error;
  }
  return joined(pieces);
};
export const read = path => {
  const file = open(path, {}, { read: true }), pieces = [];
  for (let at = 0, done = false; !done;) {
    const [piece, isEnd] = file.read(BigInt(PIECE), BigInt(at));
    pieces.push(piece);
    at += piece.length;
    done = isEnd;
  }
  return joined(pieces);
};
export const readAt = (path, position, length) => open(path, {}, { read: true }).read(BigInt(length), BigInt(position))[0];
const store = (file, bytes, start) => {
  for (let at = 0; at < bytes.length;) at += Number(file.write(bytes.subarray(at, at + PIECE), start + BigInt(at)));
};
export const write = (path, bytes) => store(open(path, { create: true, truncate: true }, { write: true }), bytes, 0n);
export const append = (path, bytes) => { const file = open(path, { create: true }, { write: true }); store(file, bytes, file.stat().size); };
export const sizeOf = path => Number(folder().statAt({ symlinkFollow: true }, path).size);
export const makeFolder = path => folder().createDirectoryAt(path);
export const list = path => {
  const entries = open(path, { directory: true }, { read: true }).readDirectory(), names = [];
  for (let entry; (entry = entries.readDirectoryEntry());) names.push(entry.name);
  return names;
};
export const rename = (from, to) => folder().renameAt(from, folder(), to);
export const remove = path => folder().unlinkFileAt(path);
export const removeFolder = path => folder().removeDirectoryAt(path);
