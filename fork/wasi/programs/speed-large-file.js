import { read, write } from 'io';
export default () => {
  const bytes = new Uint8Array(32 << 20).fill(5);
  write('large', bytes);
  const again = read('large');
  return again.length === bytes.length && again[12345678] === 5;
};
