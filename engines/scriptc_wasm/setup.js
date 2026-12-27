import npmEngine from '../../fork/npm-engine.mjs';
import { $ } from '../../util.js';

/** scriptc for WASI: its runtime for that target is a package of its own, and it links with the clang of Zig. */
export default () => {
  const installed = npmEngine('scriptc_wasm', 'scriptc')();
  // npm refuses the package without --force, for it is made for the "platform" wasm32
  $(`npm install --force --no-fund --no-audit --prefix tools/scriptc_wasm @scriptc/runtime-wasm32-wasi@${installed.version}`);
  $('python3 -m pip install --quiet --target tools/scriptc_wasm/zig ziglang==0.17.1');
  return installed;
};
