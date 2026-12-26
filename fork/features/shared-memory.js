// Memory that several threads could use at once.
const shared = new Int32Array(new SharedArrayBuffer(16));
Atomics.add(shared, 0, 41);
Atomics.add(shared, 0, 1);
console.log('result ' + (Atomics.load(shared, 0) === 42));
