// Only on this branch: the latest release of WebKitGTK, not the newest build of its main branch. There is no finished
// program of a release, so the shell is built from the release's tag.
import fromSource, { step } from '../../fork/from-source.mjs';
import { $ } from '../../util.js';

const build = fromSource('jsc', 'WebKit/WebKit', (source, folder) => {
  step(folder, `cmake -S ${source} -B ${folder}/build -G Ninja -DPORT=JSCOnly -DCMAKE_BUILD_TYPE=Release -DDEVELOPER_MODE=ON -DENABLE_STATIC_JSC=ON && cmake --build ${folder}/build --target jsc`);
  // its libraries and their loader come along, as in the builds that test262.fyi takes
  $(`mkdir ${folder}/bin ${folder}/lib && mv ${folder}/build/bin/jsc ${folder}/bin/jsc && strip ${folder}/bin/jsc`);
  $(`ldd ${folder}/bin/jsc | grep -o '/[^ ]*' | xargs -I{} cp -L {} ${folder}/lib/ && rm -rf ${source} ${folder}/build`);
}, { refOf: version => `refs/tags/webkitgtk-${version}`, only: [ 'Source', 'Tools' ] });

export default async () => {
  const about = await build();
  $('ln -sfn tools/jsc jsc');
  return about;
};
