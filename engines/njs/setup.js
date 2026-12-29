import { $ } from '../../util.js';

const buildDir = process.env.HOME + '/njs';
export default async () => {
  console.log('building njs... (this will take a while)');
  $(`rm -rf ${buildDir}`);
  // Only on this branch: the release in ENGINE_VERSION, not the newest commit
  const version = process.env.ENGINE_VERSION;
  $(`git -c advice.detachedHead=false clone --branch ${version} https://github.com/nginx/njs.git ${buildDir} --depth=1`);

  $(`cd ${buildDir}; ./configure`);
  $(`make -C ${buildDir}`);
  $(`cp -rf ${buildDir}/build/njs ./njs`);
  $(`rm -rf ${buildDir}`);

  return { version };
};
