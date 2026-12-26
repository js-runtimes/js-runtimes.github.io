const seen = [];
const watched = new Proxy({ a: 1 }, { get(target, key) { seen.push(key); return key in target ? target[key] : 'none'; } });
console.log('result ' + (watched.a === 1 && watched.b === 'none' && seen.join() === 'a,b'));
