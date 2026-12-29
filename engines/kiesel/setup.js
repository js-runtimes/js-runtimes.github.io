// Only on this branch: the latest release, not the nightly build. Kiesel releases only its source.
import { readFileSync } from 'node:fs';
import fromSource, { step } from '../../fork/from-source.mjs';
import { $ } from '../../util.js';

const build = fromSource('kiesel', 'https://codeberg.org/kiesel-js/kiesel', (source, folder) => {
  const [ , zig ] = readFileSync(`${source}/build.zig.zon`, 'utf8').match(/minimum_zig_version = "([^"]+)"/);
  step(folder, `pip install --target ${folder}/zig 'ziglang~=${zig}' && cd ${source} && ${folder}/zig/ziglang/zig build -Doptimize=ReleaseFast`);
  $(`mv ${source}/zig-out/bin/kiesel ${folder}/kiesel && rm -rf ${source} ${folder}/zig`);
});

export default async () => {
  const about = await build();
  $('ln -sf tools/kiesel/kiesel kiesel');
  return about;
};
