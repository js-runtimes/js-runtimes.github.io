// The commands that build the finished programs of each compiler, as in fork/bench/engines.mjs and the engines' compile.mjs.
/** The command and what follows it, for each host that runs the module. */
const wasmtime = command => ({ wasmtime: `${command}, then wasmtime compile`, v8: `${command}, on V8 with a small WASI host in JavaScript` });
export const builds = {
  js2: { ...wasmtime('js2 --target wasi -O'), v8: wasmtime('js2\'s library: target standalone, environment wasi, optimize 3').v8 },
  js2_linear: wasmtime('js2\'s library: target linear, environment wasi, optimize 3, without LLVM'),
  js2_native: 'js2 --native -O, which uses LLVM',
  porffor: 'porf native, with Clang and libuv',
  bun_aot: 'bun compile',
  perry: 'perry compile',
  scriptc: 'scriptc build',
  scriptc_wasm: wasmtime('scriptc build for wasm32-wasi'),
  visaljs: 'visaljs build',
  maligator: 'maligator build --production, with Clang 19',
  tsn: 'tsn build --release --strip',
  chamois: 'chamois build --aot',
  nightmonkey: { ...wasmtime('ComponentizeJS with enableNightmonkey'), v8: 'ComponentizeJS with enableNightmonkey, then jco transpile, on V8' },
  static_hermes: 'shermes -O',
  assemblyscript: wasmtime('asc -O3'),
  zena: { wasmtime: 'zena -O2 build --dispatch table, then zena-run --precompile', v8: 'zena -O2 build --target zena-js, on V8' },
  javy: wasmtime('javy build -J event-loop=y'),
};
