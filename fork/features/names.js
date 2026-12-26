// The stack of an error names the functions, as reports of errors need it.
function outerPart() { const stack = innerPart(); return stack; }
function innerPart() { const error = new Error('where'); return error.stack; }
const stack = String(outerPart());
console.log('result ' + (stack.includes('innerPart') && stack.includes('outerPart')));
