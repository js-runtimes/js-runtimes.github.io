export default () => {
  const start = performance.now();
  let last = start;
  for (let i = 0; i < 1e6 && last - start < 5; i++) { const now = performance.now(); if (now < last) return false; last = now; }
  return last > start;
};
