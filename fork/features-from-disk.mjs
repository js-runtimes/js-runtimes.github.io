// Preloaded into the generator, which downloads test262's list of features without checking the answer. GitHub refuses
// that at times, and the same file is in our checkout.
import { readFileSync } from 'node:fs';

const download = globalThis.fetch;
globalThis.fetch = (address, ...rest) =>
  (/^https:\/\/raw\.githubusercontent\.com\/tc39\/test262\/\w+\/features\.txt$/.test(address) ? Promise.resolve(new Response(readFileSync('test262/features.txt'))) : download(address, ...rest));
