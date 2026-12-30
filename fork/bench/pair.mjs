// Shared by the three JavaScript suites. Each defines workOnce() and answer(value).
// Clock boundaries exclude printing, checksums and the gap between calls.
export const pair = `
function report(value, begin, ready) {
  var done = Date.now();
  console.log('result ' + answer(value));
  console.log('times ' + begin + ' ' + ready + ' ' + done);
}
function warm(value) {
  report(value, started, loaded);
  var begin = Date.now();
  var next = workOnce();
  if (next && typeof next.then === 'function') {
    return next.then(function (value) { report(value, begin, begin); });
  }
  report(next, begin, begin);
}
function runPair() {
  var value = workOnce();
  if (value && typeof value.then === 'function') return value.then(warm);
  return warm(value);
}
var loaded = Date.now();
if (globalThis.onlyLoad) {
  globalThis.program = function () {
    started = loaded = Date.now();
    return runPair();
  };
} else runPair();
`;
