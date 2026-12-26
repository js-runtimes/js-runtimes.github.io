// memory below 300 MB
// Makes 5 million objects and keeps the last thousand. When objects are freed can only be seen from outside: all of them
// together need several hundred megabytes.
const kept = [];
const make = i => ({ id: i, name: 'x' + i, more: [i, i + 1, i + 2] });
for (let i = 0; i < 5000000; i++) kept[i % 1000] = make(i);
console.log('result ' + (kept.length === 1000 && kept[0].id === 4999000));
