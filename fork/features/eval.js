// Code that is known only when the program runs.
const plus = new Function('a', 'b', 'return a + b');
console.log('result ' + (plus(20, 22) === 42 && (0, eval)('6 * 7') === 42));
