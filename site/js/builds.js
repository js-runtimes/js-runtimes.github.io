// The commands that build the finished programs of each compiler, as in fork/bench/engines.mjs and the engines' compile.mjs.
const wasmtime = 'then wasmtime compile';
export const builds = {
  js2: `js2 --target wasi -O, ${wasmtime}`,
  js2_linear: `js2's library: target linear, environment wasi, optimize 3, without LLVM, ${wasmtime}`,
  js2_native: 'js2 --native -O, which uses LLVM',
  porffor: 'porf native',
  porffor_wasm: `porf c, then clang -O2 for wasm32-wasip1, ${wasmtime}`,
  bun_aot: 'bun compile',
  perry: 'perry compile',
  scriptc: 'scriptc build',
  scriptc_wasm: `scriptc build for wasm32-wasi, ${wasmtime}`,
  visaljs: 'visaljs build',
  maligator: 'maligator build --production, with Clang 19',
  tsn: 'tsn build --release --strip',
  chamois: 'chamois build --aot',
  nightmonkey: `ComponentizeJS with enableNightmonkey, ${wasmtime}`,
  static_hermes: 'shermes -O',
  assemblyscript: `asc -O3, ${wasmtime}`,
  zena: 'zena -O2 build',
  javy: `javy build -J event-loop=y, ${wasmtime}`,
};
