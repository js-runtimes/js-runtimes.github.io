import { $ } from '../../util.js';

const buildDir = process.env.HOME + '/moddable';
const platform = process.platform === 'darwin' ? 'mac' : 'lin';
export default async () => {
  console.log('building xs... (this will take a while)');
  $(`rm -rf ${buildDir}`);
  // Only on this branch: the release in ENGINE_VERSION, not the newest commit
  const version = process.env.ENGINE_VERSION;
  $(`git -c advice.detachedHead=false clone --branch ${version} https://github.com/Moddable-OpenSource/moddable.git ${buildDir} --depth=1`);

  $(`make -C ${buildDir}/xs/makefiles/${platform} release MODDABLE=${buildDir}`);
  $(`cp -rf ${buildDir}/build/bin/${platform}/release/xst ./xs`);
  $(`rm -rf ${buildDir}`);

  return { version };
};
