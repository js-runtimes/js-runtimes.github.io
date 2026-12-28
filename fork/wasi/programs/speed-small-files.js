import { read, remove, write } from 'io';
export default () => {
  const bytes = new Uint8Array(4096).fill(3);
  let sum = 0;
  for (let i = 0; i < 1000; i++) write(`small-${i}`, bytes);
  for (let i = 0; i < 1000; i++) sum += read(`small-${i}`).length;
  for (let i = 0; i < 1000; i++) remove(`small-${i}`);
  return sum === 4096000;
};
