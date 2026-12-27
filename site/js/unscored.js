// Compilers that have no results here, and why. What they aim at is after their own documents of December 2026.
const HELPERS = 'Does not build the code that every test of test262 starts with';

/**
 * Each: name, its GitHub repository, how it runs programs (`runs`), what it accepts, what it compiles to, the features of
 * WebAssembly that its modules need or can use, `host`: what must run them (see engines.js),
 * `wasmVersion`: the lowest one that they run in, if the features don't tell, `reason`: why it has no score, and for the text about it `who`, `since`
 * and `text`.
 */
const compilers = {
  assemblyscript: { name: 'AssemblyScript', github: 'AssemblyScript/assemblyscript', npm: 'assemblyscript', accepts: 'new', host: 'program', output: ['wasm'], wasm: ['linear', 'simd', 'threads'],
    reason: 'A derivative of TypeScript, the tests are not valid programs in it',
    who: 'The AssemblyScript project', since: 'Public since September 2017', text: 'A language in the style of TypeScript for WebAssembly, with types such as i32 and f64. It makes small modules and gives control over memory.', site: 'https://www.assemblyscript.org' },
  zena: { name: 'Zena', github: 'elematic/zena', accepts: 'new', host: 'zena', output: ['wasm'], wasm: ['gc', 'simd', 'exceptions'],
    reason: 'A derivative of TypeScript, the tests are not valid programs in it',
    who: 'Elematic', since: 'Public since November 2025', text: 'A language that starts from the syntax of TypeScript, with a sound type system, made for compact WebAssembly with garbage collection.', site: 'https://github.com/elematic/zena' },
  zena_v8: { name: 'Zena V8', github: 'elematic/zena', accepts: 'new', host: 'js', output: ['wasm'], wasm: ['gc', 'simd', 'exceptions'],
    reason: 'A derivative of TypeScript, the tests are not valid programs in it',
    who: 'Elematic', since: 'Public since November 2025', text: 'A language that starts from the syntax of TypeScript, with a sound type system, made for compact WebAssembly with garbage collection.', site: 'https://github.com/elematic/zena' },
  typescript_compiler: { name: 'TypeScriptCompiler', github: 'ASDAlexander77/TypeScriptCompiler', runs: ['aot', 'jit'], accepts: 'ts-subset', output: ['native', 'wasm'], wasm: ['linear'],
    reason: 'Not tried yet', who: 'ASDAlexander77', since: 'Public since January 2021', text: 'Compiles TypeScript with LLVM to executables and WebAssembly, or runs it with a JIT compiler. Functions can run on graphics processors.', site: 'https://asdalexander77.github.io/TypeScriptCompiler/' },
  jawsm: { name: 'Jawsm', github: 'drogus/jawsm', accepts: 'js', host: 'js', output: ['wasm'], wasm: ['gc', 'exceptions'],
    reason: 'Not tried yet, it has to be built from source',
    who: 'drogus', since: 'Public since October 2024', text: 'An experiment in Rust that aims at all of JavaScript, compiled to WebAssembly with garbage collection and exceptions, without an interpreter.', site: 'https://github.com/drogus/jawsm' },
  jz: { name: 'jz', github: 'dy/jz', npm: 'jz', accepts: 'js-subset', host: 'wasi', output: ['wasm'], wasm: ['linear', 'simd', 'threads', 'exceptions'], wasmVersion: 2,
    reason: `${HELPERS}: String can't be used as a value`,
    who: 'dy', since: 'Public since November 2024', text: 'Compiles a subset of JavaScript for calculations, such as sound, images and simulations, to small and fast WebAssembly.', site: 'https://jz.js.org' },
  wasmnizer: { name: 'Wasmnizer-ts', github: 'web-devkits/Wasmnizer-ts', accepts: 'ts-subset', host: 'wamr', output: ['wasm'], wasm: ['gc', 'exceptions'],
    reason: 'Not tried yet, dynamic types need functions of a host',
    who: 'The web-devkits project', since: 'Public since September 2023', text: 'Compiles a strict subset of TypeScript to WebAssembly with garbage collection.', site: 'https://github.com/web-devkits/Wasmnizer-ts' },
  scriptw: { name: 'scriptw', github: 'knervous/scriptc', npm: 'scriptw', accepts: 'ts-subset', host: 'js', output: ['wasm'], wasm: ['gc', 'exceptions'],
    reason: `${HELPERS}: some types of functions are not supported`,
    who: 'knervous', since: 'First released in November 2026', text: 'A fork of scriptc that compiles to WebAssembly with garbage collection, for browsers and Node.js.', site: 'https://github.com/knervous/scriptc' },
  static_hermes: { name: 'Static Hermes', github: 'meta/hermes', accepts: 'js', host: 'js', output: ['native', 'c', 'wasm'], wasm: ['linear'],
    who: 'Meta', since: 'In development, Hermes itself is public since 2019', text: 'The native mode of Hermes, the engine of React Native. It uses types where there are some, to compile JavaScript to machine code.', site: 'https://hermesengine.dev' },
  makecode: { name: 'MakeCode (PXT)', github: 'microsoft/pxt', accepts: 'ts-subset', output: ['native'],
    reason: 'Compiles for microcontrollers only',
    who: 'Microsoft', since: 'Public since January 2016', text: 'Editors for learning to program, with blocks and a subset of TypeScript that is compiled for boards such as the micro:bit.', site: 'https://makecode.com' },
  sharpts: { name: 'SharpTS', github: 'nickna/SharpTS', runs: ['aot', 'interpreter'], accepts: 'ts', output: ['net'], compatible: ['npm', 'node'],
    reason: 'Not tried yet',
    who: 'nickna', since: 'Public since January 2026', text: 'Interprets TypeScript or compiles it to .NET, and programs can use the classes of .NET.', site: 'https://sharpts.dev' },
  tsonic: { name: 'Tsonic', github: 'tsoniclang/tsonic', accepts: 'new', output: ['native'],
    reason: 'A derivative of TypeScript, the tests are not valid programs in it',
    who: 'The Tsonic project', since: 'Public since November 2025', text: 'A language with the syntax of TypeScript, but with numbers of fixed width and ownership of memory.', site: 'https://github.com/tsoniclang/tsonic' },
  ibex: { name: 'Ibex', github: 'expo/ibex', runs: ['aot', 'engine', 'interpreter'], accepts: ['js', 'ts'], output: ['native'], compatible: ['node'],
    reason: 'Not tried yet, it has to be built from source',
    who: 'Expo', since: 'Public since December 2026', text: 'Runs JavaScript and TypeScript in apps written in Rust, interpreted or compiled. A strict subset of TypeScript becomes machine code without a virtual machine.', site: 'https://ibex.expo.dev' },
  hop: { name: 'Hop', github: 'manuel-serrano/hop', accepts: 'js', output: ['native'],
    reason: 'Not tried yet, it has to be built from source',
    who: 'Manuel Serrano, Inria', since: 'On GitHub since August 2015', text: 'An environment for web applications whose server and browser parts are one program, with a compiler for JavaScript.', site: 'http://hop.inria.fr' },
  geatsc: { name: 'geatsc', github: 'geastack/compiler', npm: '@geastack/compiler', accepts: 'ts-subset', output: ['native', 'cpp'],
    reason: `${HELPERS}: it needs types to choose the representation of values`,
    who: 'GeaStack', since: 'Public since September 2026', text: 'Compiles typed TypeScript through C++ for microcontrollers, phones, desktops and servers.', site: 'https://geastack.com' },
  xbintsc: { name: 'xbintsc', github: 'zy445566/xbintsc', npm: 'xbintsc', accepts: 'ts-subset', output: ['native'],
    reason: "Functions with properties of their own don't work, which every test needs",
    who: 'zy445566', since: 'Public since September 2026', text: 'Compiles a practical subset of TypeScript through LLVM to one executable, and builds only what changed.', site: 'https://github.com/zy445566/xbintsc' },
  chadscript: { name: 'ChadScript', github: 'cs01/ChadScript', accepts: 'ts-subset', output: ['native'],
    reason: 'Not released yet, it has to be built from source',
    who: 'cs01', since: 'Public since November 2025', text: 'A subset of TypeScript that can be analyzed before it runs. Accepted programs are to behave exactly as in Node.js.', site: 'https://cs01.github.io/ChadScript/' },
  nish: { name: 'nish', github: 'amritk/nish', npm: 'nish', accepts: 'ts-subset', host: 'wasi', output: ['native', 'wasm'], wasm: ['linear'],
    reason: `${HELPERS}: every value needs a type`,
    who: 'amritk', since: 'Public since September 2026', text: 'A strictly static subset of TypeScript, compiled through LLVM without a garbage collector. The compiler is written in nish.', site: 'https://nishlang.com' },
  typecad: { name: 'typeCAD HAL', github: 'typecad/hal', accepts: 'ts-subset', output: ['native', 'cpp'],
    reason: 'Compiles firmware, not general programs',
    who: 'typeCAD', since: 'Public since September 2026', text: 'Firmware for microcontrollers in TypeScript, compiled through C++.', site: 'https://github.com/typecad/hal' },
  goodscript: { name: 'GoodScript', github: 'fcapolini/goodscript', accepts: 'ts-subset', output: ['native', 'cpp'],
    reason: `${HELPERS}: it leaves out "this" in functions and prototypes on purpose`,
    who: 'fcapolini', since: 'Public since December 2025', text: 'TypeScript without the parts of JavaScript that its author calls bad, compiled through C++ to one executable.', site: 'https://github.com/fcapolini/goodscript' },
  nectarjs: { name: 'Nerd (NectarJS)', github: 'NectarJS/nectarjs', accepts: 'js-subset', output: ['native', 'wasm'], wasm: ['linear'], compatible: ['npm', 'node'],
    reason: 'Not tried yet',
    who: 'The NectarJS project', since: 'First commit in January 2017', text: 'Compiles NerdLang, a part of JavaScript with additions, without a virtual machine or a garbage collector.', site: 'https://github.com/NectarJS/nectarjs' },
};

/** A compiler with WebAssembly beside other targets is two entries, because the numbers of the two can't be compared. */
export const unscored = Object.fromEntries(Object.entries(compilers).flatMap(([id, { name, output, host, wasm, ...rest }]) => {
  const others = output.filter(x => x !== 'wasm');
  if (!others.length || others.length === output.length) return [[id, { name, output, host, wasm, ...rest }]];
  return [[id, { name, output: others, ...rest }], [`${id}_wasm`, { name: `${name} Wasm`, output: ['wasm'], host, wasm, ...rest }]];
}));
