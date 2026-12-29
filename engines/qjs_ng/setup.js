import { $ } from '../../util.js';

const buildDir = process.env.HOME + '/quickjs-ng';
export default async () => {
  console.log('building quickjs-ng... (this will take a while)');
  $(`rm -rf ${buildDir}`);
  // Only on this branch: the release in ENGINE_VERSION, not the newest commit
  const version = process.env.ENGINE_VERSION;
  $(`git -c advice.detachedHead=false clone --branch v${version} https://github.com/quickjs-ng/quickjs.git ${buildDir} --depth=1`);

  $(`make -C ${buildDir}`);
  $(`cp -rf ${buildDir}/build/run-test262 ./qjs_ng`);
  // only on this branch: the command that people install, for fork/bench
  $(`strip -o ./qjs_ng-installed ${buildDir}/build/qjs`);
  $(`rm -rf ${buildDir}`);

  return { version };
};
