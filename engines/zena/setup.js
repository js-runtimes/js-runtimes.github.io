import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import fromSource from '../../fork/from-source.mjs';
import { $ } from '../../util.js';

const fromGitHub = fromSource('zena', 'elematic/zena', (source, folder) => {
  $(`(cd ${source} && cargo build --release -p zena -p zena-run && target/release/zena build ./packages/cli:build) > ${folder}/log 2>&1 || { tail -n 40 ${folder}/log; exit 1; }`);
  // The compiler is written in Zena: an older one from the repository compiles it. The command needs it and the standard
  // library from the checkout, but not what Cargo built on the way.
  $(`mv ${source}/target/release/zena ${folder}/zena && mv ${source}/target/release/zena-run ${folder}/zena-run && rm -rf ${source}/target ${source}/.git && mkdir -p ${source}/target/release && mv ${folder}/zena ${source}/target/release/zena && mv ${folder}/zena-run ${source}/target/release/zena-run`);
});

export default () => {
  if (process.env.ZENA_LOCAL) {
    const local = resolve(process.env.ZENA_LOCAL), folder = resolve('tools/zena');
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    symlinkSync(local, `${folder}/source`);
    const sha = execFileSync('git', [ '-C', local, 'rev-parse', '--short=7', 'HEAD' ], { encoding: 'utf8' }).trim();
    return { version: `${sha}-local` };
  }
  return fromGitHub();
};
