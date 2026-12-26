// Calls itself without an end, which should give an error that the program can handle.
let caught = false;
const forever = x => forever(x + 1) + 1;
try { forever(0); } catch (error) { caught = error instanceof Error; }
console.log('result ' + caught);
