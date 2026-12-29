// The setup of engines that offer no finished program: builds the version in ENGINE_VERSION in tools/<engine>, once.
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { $ } from '../util.js';

/**
 * `build(source, folder)` gets the checkout of `repository`, a path on GitHub or an address, and builds into `folder`, both with full paths.
 * `refOf(version)` is the commit or tag of a release, and `only` are the folders that are needed of a large repository.
 */
export default (engine, repository, build, { refOf = version => version, only = [] } = {}) => async () => {
  const version = process.env.ENGINE_VERSION, folder = resolve('tools', engine), built = `${folder}/${version}`;
  if (!version) throw new Error(`which version of ${repository}?`);
  // the workflows keep the folder from run to run
  if (!existsSync(built)) {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(`${folder}/source`, { recursive: true });
    const git = `git -C ${folder}/source`, address = repository.includes(':') ? repository : `https://github.com/${repository}`;
    $(`${git} init -q && ${git} remote add origin ${address}${only.length ? ` && ${git} sparse-checkout set ${only.join(' ')}` : ''}`);
    $(`${git} fetch -q --depth 1${only.length ? ' --filter=blob:none' : ''} origin ${await refOf(version)} && ${git} checkout -q FETCH_HEAD`);
    build(`${folder}/source`, folder);
    writeFileSync(built, '');
  }
  return { version: /^[0-9a-f]{40}$/.test(version) ? version.slice(0, 7) : version };
};

/** Runs a command that builds something. Shows the end of what it printed if it fails. */
export const step = (folder, command) => $(`(${command}) > ${folder}/log 2>&1 || { tail -n 40 ${folder}/log; exit 1; }`);
