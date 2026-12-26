const later = async x => { await null; return x * 2; };
const main = async () => {
  const values = await Promise.all([later(1), later(2), later(3)]);
  console.log('result ' + (values.join() === '2,4,6'));
};
main();
