// Named groups, looking behind and letters of any script.
const day = /(?<year>\d{4})-(?<month>\d\d)/.exec('on 2026-12-26').groups;
const price = /(?<=\$)\d+/.exec('for $42')[0];
console.log('result ' + (day.year === '2026' && day.month === '12' && price === '42' && /^\p{Letter}+$/u.test('Жук')));
