import { list, makeFolder, removeFolder, write } from 'io';
export default () => {
  makeFolder('made');
  write('made/b', new Uint8Array(1));
  write('made/a', new Uint8Array(1));
  makeFolder('made/c');
  makeFolder('empty');
  removeFolder('empty');
  return list('made').sort().join() === 'a,b,c' && !list('.').includes('empty');
};
