export default async () => {
  const start = Date.now();
  await new Promise(done => setTimeout(done, 200));
  return Date.now() - start >= 195 && Date.now() - start < 5000;
};
