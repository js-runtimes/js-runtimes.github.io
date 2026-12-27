// The setup of engines that offer no finished program: builds the commit in ENGINE_VERSION in tools/<engine>, once.
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { $ } from '../util.js';

/** `build(source, folder)` gets the checkout of `repository` and builds into `folder`, both with full paths. */
export default (engine, repository, build) => () => {
  const version = process.env.ENGINE_VERSION, folder = resolve('tools', engine), built = `${folder}/${version}`;
  if (!version) throw new Error(`which commit of ${repository}?`);
  // the workflows keep the folder from run to run
  if (!existsSync(built)) {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(`${folder}/source`, { recursive: true });
    $(`git -C ${folder}/source init -q && git -C ${folder}/source fetch -q --depth 1 https://github.com/${repository} ${version} && git -C ${folder}/source checkout -q FETCH_HEAD`);
    build(`${folder}/source`, folder);
    writeFileSync(built, '');
  }
  return { version: version.slice(0, 7) };
};
