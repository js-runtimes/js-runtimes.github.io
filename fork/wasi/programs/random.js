// two runs must print other numbers, which is tested outside
export default () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  console.log(`random ${Array.from(bytes).join()}`);
  return bytes.some(x => x !== bytes[0]);
};
