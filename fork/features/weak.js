const key = {}, map = new WeakMap([[key, 'kept']]), reference = new WeakRef(key), registry = new FinalizationRegistry(() => {});
registry.register(key, 1);
console.log('result ' + (map.get(key) === 'kept' && reference.deref() === key));
