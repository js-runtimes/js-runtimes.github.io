// Installs js2 from the package that fork/build-js2.sh made, .test262-fyi/js2.tgz.
import { readFileSync } from 'node:fs';
import { $ } from '../util.js';

export default () => {
  $('npm install --no-fund --no-audit --prefix tools/js2 ./js2.tgz');
  const { version } = JSON.parse(readFileSync('tools/js2/node_modules/@loopdive/js2/package.json', 'utf8'));
  return { version: `${version}-${process.env.ENGINE_VERSION.slice(0, 9)}` };
};
