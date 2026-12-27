// How each engine builds a program into a file and runs it. The paths are relative to .test262-fyi, where the engines
// are. Every engine gets the same bundle and its own defaults for a finished program.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const bin = (engine, name) => `tools/${engine}/node_modules/.bin/${name}`;
const native = (compile, runtime) => ({ compile, runtime, run: program => [ program ] });
/** For compilers whose output runs in Wasmtime, which turns it into machine code first, as part of compiling. */
const wasm = (compile, ...invoke) => ({ compile, module: program => `${program}.wasm`, runtime: [ 'wasmtime' ], run: program => [ 'wasmtime', 'run', '--allow-precompiled', ...invoke, program ] });
const adapter = engine => join(import.meta.dirname, '../../engines', engine, 'compile.mjs');
const v8 = (...flags) => ({ runtime: [ 'v8/d8', 'v8/icudtl.dat', 'v8/snapshot_blob.bin' ], run: (_, source) => [ 'v8/d8', ...flags, source ] });

const js2 = target => (source, program) => [ 'node', join(import.meta.dirname, '../js2-build.mjs'), target, source, program ];

/** The engine that has to be installed: the tiers of V8 and the targets of js2 are one program each. */
export const installedAs = name => /^(v8|js2|zena)_/.exec(name)?.[1] ?? name;

/** The source for a shell that may have `print` instead of a console that writes to the output. */
const printing = source => {
  const copy = join(tmpdir(), `printing-${basename(source)}`);
  writeFileSync(copy, `if (typeof print === 'function') globalThis.console = { log: x => print(x) };\n${readFileSync(source, 'utf8')}`);
  return copy;
};
const shell = (...command) => ({ runtime: [ command[0] ], run: (_, source) => [ ...command, printing(source) ] });
/** A shell with libraries of its own in a folder, which is there only after setup.mjs. */
const withLibraries = (folder, isLibrary, engine) => ({
  ...engine,
  get runtime() { return [ ...engine.runtime, ...(existsSync(folder) ? readdirSync(folder).filter(isLibrary).map(name => join(folder, name)) : []) ]; },
});

/** Languages of their own, which run a port of some programs (awfy.mjs). */
export const ported = [ 'assemblyscript', 'zena', 'zena_v8' ];

/** The first one is the reference: its results are the right ones. */
export default {
  v8: v8(),
  // V8 with a tier as the highest one: code that runs often is compiled again by the next tier up to that one
  v8_maglev: v8('--no-turbofan'),
  v8_sparkplug: v8('--no-maglev', '--no-turbofan'),
  v8_ignition: v8('--no-sparkplug', '--no-maglev', '--no-turbofan'),
  js2: wasm(js2('gc')),
  js2_linear: wasm(js2('linear')),
  js2_native: native(js2('native')),
  porffor: native((source, program) => [ './porf', 'native', source, '-o', program ]),
  bun_aot: native((source, program) => [ bin('bun_aot', 'bun'), 'compile', source, '--outfile', program ]),
  perry: native((source, program) => [ bin('perry', 'perry'), 'compile', source, '-q', '-o', program ]),
  scriptc: native((source, program) => [ bin('scriptc', 'scriptc'), 'build', source, '--no-keep-llvm', '-o', program ]),
  scriptc_wasm: wasm((source, program) => [ 'node', adapter('scriptc_wasm'), source, program ]),
  visaljs: native((source, program) => [ bin('visaljs', 'visaljs'), 'build', source, '-o', program ]),
  maligator: native((source, program) => [ 'node', adapter('maligator'), source, program, '--production' ]),
  tsn: native((source, program) => [ 'tools/tsn/bin/tsn', 'build', '--release', '--strip', source, '-o', program ]),
  chamois: native((source, program) => [ bin('chamois', 'chamois'), 'build', source, '--aot', '-o', program ]),
  nightmonkey: wasm((source, program) => [ 'node', adapter('nightmonkey'), source, 'packages', program ], '--invoke', 'run()'),
  static_hermes: native((source, program) => [ 'tools/static_hermes/build/bin/shermes', '-O', source, '-o', program ],
    [ 'tools/static_hermes/build/lib/libhermesvm.so', 'tools/static_hermes/build/tools/shermes/libshermes_console.so' ]),
  assemblyscript: wasm((source, program) => [ 'node', adapter('assemblyscript'), source, program ]),
  // its programs import from its own runner, not from WASI
  zena: { ...wasm((source, program) => [ 'node', adapter('zena'), source, program ]),
    runtime: [ 'tools/zena/source/target/release/zena-run' ], run: program => [ 'tools/zena/source/target/release/zena-run', `${program}.wasm` ] },
  zena_v8: { compile: (source, program) => [ 'node', adapter('zena'), source, program, '--v8' ],
    module: program => `${program}.wasm`, runtime: [ 'v8/d8', 'v8/icudtl.dat', 'v8/snapshot_blob.bin' ], run: program => [ 'v8/d8', program ] },
  javy: wasm((source, program) => [ 'node', adapter('javy'), source, 'script', program ]),
  bun: { runtime: [ bin('bun', 'bun') ], run: (_, source) => [ bin('bun', 'bun'), source ] },
  sm: withLibraries('sm', name => /\.so$/.test(name), shell('sm/js')),
  // its Linux build works only with the C library and the loader beside it
  jsc: withLibraries('jsc/lib', name => /\.so/.test(name), { ...shell('jsc/lib/ld-linux-x86-64.so.2', '--library-path', 'jsc/lib', 'jsc/bin/jsc'), runtime: [ 'jsc/bin/jsc' ] }),
  // the command that people install, test262 runs in another one
  qjs: shell('./qjs-installed'),
  qjs_ng: shell('./qjs_ng-installed'),
  boa: shell('./boa'),
  kiesel: shell('./kiesel'),
  libjs: shell('./libjs', '--disable-ansi-colors', '--raw-strings'), // else `print` shows a string in quotes and colors
  nova: shell('./nova', 'eval'),
  njs: shell('./njs'),
  xs: shell('./xs', '-s'),
};
