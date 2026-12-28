import fromSource, { step } from '../../fork/from-source.mjs';
import { $ } from '../../util.js';

export default fromSource('static_hermes', 'facebook/hermes', (source, folder) => {
  step(folder, `cmake -S ${source} -B ${folder}/build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build ${folder}/build --target shermes-dep`);
  $(`find ${folder}/build -name '*.o' -delete && rm -rf ${source}/.git ${source}/test ${source}/android`);
});
