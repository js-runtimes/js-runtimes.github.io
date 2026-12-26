// Values of several kinds in one variable, and properties that come and go.
const things = [1, 'two', null, { three: 3 }, [4]];
const kinds = things.map(x => typeof x).join();
const bag = {}, names = ['a', 'b', 'c'];
for (let i = 0; i < 3; i++) bag[names[i] + names[i]] = i;
delete bag.bb;
console.log('result ' + (kinds === 'number,string,object,object,object' && Object.keys(bag).join() === 'aa,cc'));
