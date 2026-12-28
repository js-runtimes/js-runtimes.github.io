// The system as Javy offers it: the standard input and output, and nothing else.
const missing = what => () => { throw new Error(`Javy has no way to ${what}`); };

export const args = missing('the arguments');
export const env = missing('the environment');
export const exit = missing('end the program');
/** All of the standard input. */
export const input = () => {
  const pieces = [];
  let size = 0;
  for (;;) {
    const piece = new Uint8Array(1 << 16), count = Javy.IO.readSync(0, piece);
    if (count <= 0) break;
    pieces.push(piece.subarray(0, count));
    size += count;
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) { bytes.set(piece, at); at += piece.length; }
  return bytes;
};
const files = missing('files');
export { files as read, files as readAt, files as write, files as append, files as sizeOf, files as makeFolder, files as list, files as rename, files as remove, files as removeFolder };
