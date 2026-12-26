// An error is thrown deep inside, passes `finally` and is caught.
const steps = [];
const fail = depth => { if (depth === 0) throw new TypeError('deep'); try { fail(depth - 1); } finally { steps.push(depth); } };
let caught = '';
try { fail(3); } catch (error) { caught = error instanceof TypeError ? error.message : 'other'; }
console.log('result ' + (caught === 'deep' && steps.join() === '1,2,3'));
