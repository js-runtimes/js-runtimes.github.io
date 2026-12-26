let big = 1n;
for (let i = 1n; i <= 30n; i++) big *= i;
console.log('result ' + (big.toString() === '265252859812191058636308480000000'));
