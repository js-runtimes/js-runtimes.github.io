import { versionToInstall } from '../../fork/releases.mjs';
import { $ } from '../../util.js';

const buildDir = process.env.HOME + '/quickjs';
export default async () => {
  console.log('building quickjs... (this will take a while)');
  $(`rm -rf ${buildDir}`);
  // Only on this branch: the latest release, not the newest commit
  const version = await versionToInstall('qjs');
  $(`mkdir ${buildDir} && curl -fsSL https://bellard.org/quickjs/quickjs-${version}.tar.xz | tar -xJ --strip-components=1 -C ${buildDir}`);

  $(`make -C ${buildDir}`);
  $(`cp -rf ${buildDir}/run-test262 ./qjs`);
  // only on this branch: what `make install` installs, for fork/bench
  $(`strip -o ./qjs-installed ${buildDir}/qjs`);
  $(`rm -rf ${buildDir}`);

  return { version };
};
