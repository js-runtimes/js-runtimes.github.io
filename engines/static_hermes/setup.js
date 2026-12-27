import fromSource from '../../fork/from-source.mjs';
import { $ } from '../../util.js';

export default fromSource('static_hermes', 'facebook/hermes', (source, folder) => {
  $(`cmake -S ${source} -B ${folder}/build -G Ninja -DCMAKE_BUILD_TYPE=Release > ${folder}/log 2>&1 && cmake --build ${folder}/build --target shermes-dep >> ${folder}/log 2>&1 || { tail -n 40 ${folder}/log; exit 1; }`);
  $(`find ${folder}/build -name '*.o' -delete && rm -rf ${source}/.git ${source}/test ${source}/android`);
});
