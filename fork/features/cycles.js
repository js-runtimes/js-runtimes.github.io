// memory below 300 MB
// Makes 5 million pairs of objects that refer to each other and keeps the last thousand. Counting references alone can't
// free the others.
const kept = [];
const make = i => { const a = { id: i, name: 'a' + i, other: null }, b = { id: i, name: 'b' + i, other: a }; a.other = b; return a; };
for (let i = 0; i < 5000000; i++) kept[i % 1000] = make(i);
console.log('result ' + (kept.length === 1000 && kept[0].other.other === kept[0]));
