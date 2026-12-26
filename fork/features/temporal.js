const day = Temporal.PlainDate.from('2026-12-26').add({ days: 6 });
console.log('result ' + (day.toString() === '2027-01-01'));
