function* count(to) { for (let i = 1; i <= to; i++) yield i; }
let sum = 0;
for (const x of count(10)) sum += x;
console.log('result ' + (sum === 55));
