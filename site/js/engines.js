// Names, colours and one-line descriptions of the engines. An engine keeps its colour everywhere; the ones that are
// no longer tested are gray. An _exp engine is its base engine with experimental flags.
import { unscored } from './unscored.js';

const targets = { native: 'machine code', wasm: 'WebAssembly', net: '.NET', c: 'C', cpp: 'C++' };

const abbreviations = { sm: 'SM', jsc: 'JSC', v8_maglev: 'Maglev', v8_sparkplug: 'Sparkplug', v8_ignition: 'Ignition' };

const known = {
  js2: ['JS² Wasm GC', 'compiles to WebAssembly with garbage collection', 'magenta'],
  js2_linear: ['JS² Wasm linear', 'compiles to WebAssembly with linear memory'],
  js2_native: ['JS²', 'compiles to machine code'],
  v8: ['V8', 'Chrome, Node.js, Deno', 'blue'],
  v8_maglev: ['V8 up to Maglev', 'without TurboFan, the last tier', 'blue'],
  v8_sparkplug: ['V8 up to Sparkplug', 'without the optimizing tiers', 'blue'],
  v8_ignition: ['V8 only Ignition', 'only the interpreter', 'blue'],
  sm: ['SpiderMonkey', 'Firefox', 'orange'],
  jsc: ['JavaScriptCore', 'Safari, Bun', 'aqua'],
  node: ['Node.js', 'a runtime on V8'],
  bun: ['Bun', 'a runtime on JavaScriptCore'],
  qjs: ['QuickJS', 'small, embeddable, in C', 'yellow'],
  boa: ['Boa', 'embeddable, in Rust', 'red'],
  kiesel: ['Kiesel', 'in Zig', 'green'],
  porffor: ['Porffor', 'compiles to C and machine code', 'violet'],
  porffor_wasm: ['Porffor Wasm', 'Porffor compiles to C and native programs, not to WebAssembly. Our own build of its C for WebAssembly was not reliable, so there are no figures'],
  bun_aot: ['Bun AOT', 'bun compile, machine code'],
  nightmonkey: ['StarlingMonkey', 'SpiderMonkey in WebAssembly, with programs compiled ahead of time by NightMonkey'],
  javy: ['Javy', 'QuickJS in WebAssembly'],
  perry: ['Perry', 'compiles to machine code'],
  perry_wasm: ['Perry Wasm', 'compiles to WebAssembly for web pages'],
  scriptc: ['scriptc', 'compiles to machine code'],
  scriptc_wasm: ['scriptc Wasm', 'compiles to WebAssembly with linear memory'],
  visaljs: ['visaljs', 'compiles to C'],
  maligator: ['Maligator', 'compiles to C'],
  tsn: ['tsn', 'compiles to C'],
  chamois: ['Chamois', 'compiles to C, with an interpreter'],
  nova: ['Nova', 'data-oriented, in Rust'],
  qjs_ng: ['QuickJS-NG', 'community fork of QuickJS'],
  xs: ['XS', 'Moddable, microcontrollers'],
  njs: ['njs', 'nginx scripting'],
  libjs: ['LibJS', 'Ladybird browser'],
  hermes: ['Hermes', 'React Native'],
  graaljs: ['GraalJS', 'GraalVM'],
  engine262: ['engine262', 'the specification in JavaScript'],
  chakra: ['ChakraCore', 'old Edge'],
  rhino: ['Rhino', 'in Java'],
  nashorn: ['Nashorn', 'in Java'],
  bali: ['Bali', 'in Nim'],
  babel: ['Babel', 'compiled to ES5'],
  swc: ['SWC', 'compiled to ES5'],
  sucrase: ['Sucrase', 'compiled to ES5'],
  ...Object.fromEntries(Object.entries(unscored).map(([id, { name, output }]) => [id, [name, `compiles to ${output.map(kind => targets[kind]).join(' and ')}`]])),
};

/** More colours, darker and paler than the named ones. */
const hue = degrees => `light-dark(oklch(48% 0.1 ${degrees}), oklch(80% 0.09 ${degrees}))`;
const others = ['bun_aot', 'bun', 'nightmonkey', 'javy', 'perry', 'scriptc', 'visaljs', 'maligator', 'tsn', 'chamois', 'nova', 'qjs_ng', 'xs', 'njs', 'libjs', 'js2_linear', 'js2_native', 'porffor_wasm', 'perry_wasm', 'scriptc_wasm', ...Object.keys(unscored), 'node'];

const interpreter = { runs: ['engine', 'interpreter'], accepts: ['js'] };
const jit = { runs: ['engine', 'interpreter', 'jit'], accepts: ['js'] };
const compiler = (accepts, output, wasm) => ({ runs: ['aot'], accepts, output, ...(wasm && { wasm }) });
/** A compiler whose programs hold a JavaScript engine: JavaScriptCore, SpiderMonkey or an interpreter of its own. */
const withEngine = groups => ({ ...groups, runs: ['engine_aot', 'aot', 'engine', 'interpreter'] });
/** Whether what a compiler builds runs without a JavaScript engine. */
const standalone = ({ runs = [] }) => (runs.includes('aot') && !runs.includes('engine') ? ['yes'] : []);

/**
 * The version of WebAssembly that the modules need: 3.0 has garbage collection and exceptions, 2.0 SIMD and bulk memory,
 * without which none of them runs (tried with Wasmtime in December 2026).
 */
const wasmVersion = ({ output, wasm = [] }) => (output?.includes('wasm') ? (wasm.includes('gc') || wasm.includes('exceptions') ? 3 : 2) : undefined);

/** What must run the modules: any host with WASI, a JavaScript engine around them, or a certain one. Not known for all. */
const hosts = { js2: 'wasi', js2_linear: 'wasi', javy: 'wasi', nightmonkey: 'wasi', porffor_wasm: 'toolkit', perry_wasm: 'js', scriptc_wasm: 'wasi', ...Object.fromEntries(Object.entries(unscored).map(([id, { host }]) => [id, host])) };
/** The engine that is a part of what a compiler builds. */
const inside = { bun_aot: 'JavaScriptCore', nightmonkey: 'SpiderMonkey', javy: 'QuickJS', chamois: 'its own', ibex: 'its own' };

/** JavaScript or TypeScript, and of TypeScript whether it is only a subset or a new language that comes from it. */
const languages = {
  js: ['javascript'], 'js-subset': ['javascript'], ts: ['typescript'], 'ts-subset': ['typescript', 'subset'], new: ['typescript', 'new'],
};

/**
 * The groups that the filters use, after what each project says about itself. A compiler has an entry for
 * each target. An interpreter and a JIT compiler have no `output`. `wasm` holds
 * the features that Wasmtime must have for the modules that it built from our programs (tried in December 2026,
 * for Perry after its documents).
 */
const groups = {
  js2: compiler(['js', 'ts'], ['wasm'], ['gc', 'exceptions']),
  js2_linear: compiler(['js', 'ts'], ['wasm'], ['linear', 'exceptions', 'simd']),
  js2_native: compiler(['js', 'ts'], ['native']),
  porffor: compiler(['js', 'ts'], ['native', 'c']),
  porffor_wasm: compiler(['js', 'ts'], ['wasm'], ['linear']),
  bun_aot: withEngine(compiler(['js', 'ts'], ['native'])),
  nightmonkey: withEngine(compiler(['js'], ['wasm'], ['linear', 'component'])),
  perry: compiler(['ts-subset'], ['native']),
  perry_wasm: compiler(['ts-subset'], ['wasm'], ['linear']),
  scriptc: compiler(['ts-subset'], ['native']),
  scriptc_wasm: compiler(['ts-subset'], ['wasm'], ['linear']),
  visaljs: compiler(['js', 'ts'], ['native', 'c']),
  maligator: compiler(['js', 'ts'], ['native']),
  tsn: compiler(['ts-subset'], ['native', 'c']),
  chamois: withEngine(compiler(['js', 'ts'], ['native', 'c'])),
  javy: { ...interpreter, output: ['wasm'], wasm: ['linear', 'simd'] },
  njs: { ...interpreter, accepts: ['js-subset'] },
  v8: jit, node: { ...jit, accepts: ['js', 'ts-subset'] }, bun: { ...jit, accepts: ['js', 'ts'] }, sm: jit, jsc: jit, libjs: jit, v8_maglev: jit, v8_sparkplug: jit, v8_ignition: interpreter,
  boa: interpreter, kiesel: interpreter, nova: interpreter, qjs: interpreter, qjs_ng: interpreter, xs: interpreter,
  ...Object.fromEntries(Object.entries(unscored).map(([id, { runs = ['aot'], accepts, output, wasm }]) => [id, { runs, accepts: [accepts].flat(), output, wasm }])),
};

/** The project of an engine with flags on, a tier of V8 or one of the targets of a compiler. */
export const projectOf = id => id.replace(/_exp$/, '').replace(/_(wasm|linear|native|maglev|sparkplug|ignition)$/, '');

/** Where the projects are: on GitHub or Codeberg, and on npm where that is a way to install the engine itself. */
export const projects = {
  js2: { github: 'loopdive/js2', npm: '@loopdive/js2' },
  v8: { github: 'v8/v8' },
  sm: { github: 'mozilla-firefox/firefox' },
  jsc: { github: 'WebKit/WebKit' },
  qjs: { github: 'bellard/quickjs' },
  qjs_ng: { github: 'quickjs-ng/quickjs' },
  boa: { github: 'boa-dev/boa' },
  kiesel: { codeberg: 'kiesel-js/kiesel' },
  nova: { github: 'trynova/nova' },
  xs: { github: 'Moddable-OpenSource/moddable' },
  njs: { github: 'nginx/njs' },
  libjs: { github: 'LadybirdBrowser/ladybird' },
  porffor: { github: 'CanadaHonk/porffor', npm: 'porffor' },
  node: { github: 'nodejs/node', npm: 'node' },
  bun: { github: 'oven-sh/bun', npm: 'bun' },
  bun_aot: { github: 'oven-sh/bun', npm: 'bun' },
  perry: { github: 'PerryTS/perry', npm: '@perryts/perry' },
  scriptc: { github: 'vercel-labs/scriptc', npm: 'scriptc' },
  visaljs: { github: 'invisal/visaljs', npm: 'visaljs' },
  maligator: { github: 'dirkdev98/maligator', npm: '@maligator/cli' },
  tsn: { github: 'typenoon/tsn' },
  chamois: { github: 'tsapeta/chamois', npm: 'chamois' },
  nightmonkey: { github: 'bytecodealliance/StarlingMonkey', npm: '@bytecodealliance/componentize-js' },
  javy: { github: 'bytecodealliance/javy' },
  ...Object.fromEntries(Object.entries(unscored).map(([id, { github, npm }]) => [projectOf(id), { github, npm }])),
};

/** Whether an engine says that it runs TypeScript or a part of it. */
export const takesTypeScript = ({ groups }) => !!groups.accepts?.some(language => language.startsWith('ts'));

/** Projects that have not released anything yet. */
export const unreleased = new Set(['zena', 'static_hermes']);
/** All that the page compares, without V8's tiers: they make no difference in test262. */
export const compared = Object.keys(groups).filter(id => !id.startsWith('v8_'));

/**
 * What the projects aim or claim to be compatible with, by their own documents of December 2026, whatever our results say:
 * programs with npm packages, and Node.js with its modules. For ECMAScript see `accepts`: all that take `js`.
 */
const compatible = {
  npm: ['bun', 'bun_aot', 'chamois', 'js2', 'maligator', 'node', 'perry', 'porffor', 'scriptc', 'tsn', 'visaljs'],
  node: ['bun', 'bun_aot', 'maligator', 'node', 'perry', 'scriptc', 'tsn', 'visaljs'],
};

const lists = { engines: 'JavaScript engines', interpreters: 'Interpreters', compilers: 'AOT compilers', subsets: 'Subsets', languages: 'TypeScript derivatives' };
const listOf = ({ runs = [], accepts = [] }) => {
  if (runs.includes('aot')) return accepts.includes('new') ? 'languages' : accepts.some(x => x.endsWith('-subset')) ? 'subsets' : 'compilers';
  return runs.includes('jit') ? 'engines' : 'interpreters';
};
/** The engines by category as [ title, engines ], the ones with the most `stars(id)` first. */
export const byCategory = (engines, stars) => Object.entries(lists)
  .map(([key, title]) => [title, engines.filter(e => e.list === key).sort((a, b) => (stars(b.id) ?? 0) - (stars(a.id) ?? 0) || byName(a, b))])
  .filter(([, some]) => some.length);

/** The order of all that have the same result, or none. */
export const byName = (a, b) => a.name.localeCompare(b.name);

export const isWasm = ({ groups }) => !!groups.output?.includes('wasm');
/** Bun with and without AOT are one family, although `projects` has both. */
const familyOf = id => projectOf(id).replace(/^bun_aot$/, 'bun');
const placesOf = (engines, together, known) => {
  const families = Map.groupBy(engines, ({ id }) => (together ? familyOf(id) : id));
  let place = 0;
  return [...families.values()].flatMap(([best, ...others]) => [[best, known(best) ? ++place : '–'], ...others.map(e => [e, '↳'])]);
};
/** The name without the target. */
export const projectName = ({ name }) => name.replace(/ Wasm.*$/, '');

const takes = (e, language) => !!e.groups.accepts?.some(x => x.startsWith(language)), has = (e, group, value) => !!e.groups[group]?.includes(value);
const compiles = e => has(e, 'runs', 'aot');
/** The kinds that the charts tell apart, with their names and colours. */
export const KINDS = { jit: ['JIT engines', 'var(--blue)'], interpreter: ['Interpreters', 'var(--orange)'], compiler: ['AOT compilers', 'var(--aqua)'] };
export const kindOf = e => (compiles(e) ? 'compiler' : has(e, 'runs', 'jit') ? 'jit' : 'interpreter');

/** What the page can group by: the name, and its groups as [ title, whether an engine belongs to it ]. The first that fits counts. */
export const groupings = {
  side: ['Native or WebAssembly', [['WebAssembly', isWasm], ['Native', () => true]], ['Native', 'WebAssembly']],
  kind: ['Kind', [
    ['Engines', e => !compiles(e)],
    ['Compilers for JavaScript', e => takes(e, 'js')],
    ['Compilers for TypeScript', e => takes(e, 'ts')],
    ['Compilers for TypeScript derivatives', () => true],
  ]],
  language: ['Language', [
    ['Runs JavaScript', e => takes(e, 'js')],
    ['Runs only TypeScript, or a part of it', e => takes(e, 'ts')],
    ['TypeScript derivatives', () => true],
  ]],
  target: ['Target', [
    // an engine compiles for no target, so its own groups are the ways in which it runs programs
    ['With a JIT compiler', e => !compiles(e) && has(e, 'runs', 'jit')], ['Interpreters', e => !compiles(e)],
    ['WebAssembly', isWasm], ['Native', () => true],
  ], ['With a JIT compiler', 'Interpreters', 'Native', 'WebAssembly']],
  memory: ['Memory', [
    ['Garbage collection of WebAssembly', e => isWasm(e) && has(e, 'wasm', 'gc')],
    ['Linear memory of WebAssembly', isWasm],
    ['Memory of the system', () => true],
  ], ['Memory of the system', 'Garbage collection of WebAssembly', 'Linear memory of WebAssembly']],
  runs: ['Way to run', [
    ['Compiles ahead of time', compiles],
    ['Compiles while it runs', e => has(e, 'runs', 'jit')],
    ['Interprets', () => true],
  ]],
};
/** [ title, engines ] for each group of `by` that has any, in the order of the page, the one with the title `top` first. */
const grouped = (engines, by, top) => {
  const [, groups, order = groups.map(([title]) => title)] = groupings[by];
  const some = Map.groupBy(engines, e => groups.find(([, fits]) => fits(e))[0]);
  return order.filter(title => some.has(title)).sort((a, b) => (b === top) - (a === top)).map(title => [title, some.get(title)]);
};
/** The engines of the browsers that most people use. They had the most time and people, so they are measured apart from all others. */
const BROWSERS = 'Browser engines';
export const inBrowser = ({ id }) => ['v8', 'jsc', 'sm'].includes(id);
/**
 * Puts sorted engines into the groups that the page shows, as [ { title, heads, places: [ engine, place ] } ]. Those of the
 * browsers come first, led by the `reference`. `by` holds up to two names of `groupings` for the others, the second one
 * divides the groups of the first, and without it they are one group. `heads` are the titles that begin with this group.
 * The group with the title `leads` comes first among the others. With `together`, the variants of a project stand at the
 * place of the best one and the others have ↳ instead of a number. Engines without a value (`known`) have no place.
 */
export const arrange = (engines, { by: [first, second], together, reference, leads }, known = () => true) => {
  const { true: browsers = [], false: others = [] } = Object.groupBy(engines, inBrowser), isReference = e => e.id === reference;
  const compared = [...browsers.filter(isReference).map(e => [e, 'ref']), ...placesOf(browsers.filter(e => !isReference(e)), together, known)];
  const top = compared.length ? [{ title: BROWSERS, heads: [BROWSERS], places: compared }] : [];
  if (!first) return [...top, ...(others.length ? [{ title: 'All others', heads: ['All others'], places: placesOf(others, together, known) }] : [])];
  return [...top, ...grouped(others, first, leads).flatMap(([main, some]) => (second ? grouped(some, second) : [[undefined, some]]).map(([sub, members], i) => ({
    title: [main, sub].filter(Boolean).join(' · '), heads: [i ? undefined : main, sub],
    places: placesOf(members, together, known),
  })))];
};

/** Why some that could have a score have none. */
const reasons = {
  porffor_wasm: 'Porffor does not offer WebAssembly. We compiled its C for it, but its garbage collector can’t see all values there and frees some that are still in use. So its results said more about our build than about Porffor',
  perry_wasm: 'Not tried yet, it needs the JavaScript of a web page around it',
};

export const describe = id => {
  const experimental = id.endsWith('_exp');
  const base = experimental ? id.slice(0, -4) : id;
  const [name, about, colour] = known[base] ?? [id, ''], own = groups[base] ?? {};
  // neighbours in the list get hues that are far apart
  const other = others.indexOf(base), hues = other * 137.5;
  const aims = unscored[base]?.compatible ?? Object.keys(compatible).filter(x => compatible[x].includes(projectOf(base)));
  const flagged = text => (experimental ? `${text} + flags` : text);
  return {
    // results with JavaScript say nothing about a language that does not claim to run it
    runsJavaScript: takes({ groups: own }, 'js') || aims.includes('npm'),
    id, experimental, name: flagged(name), short: flagged(abbreviations[base] ?? name), about: experimental ? 'experimental features on' : about,
    list: listOf(own), reason: unscored[base]?.reason ?? reasons[base], wasmVersion: unscored[base]?.wasmVersion ?? wasmVersion(own), host: hosts[base], inside: inside[base], groups: { ...own, host: hosts[base] === 'js' ? ['js'] : hosts[base] === 'wasi' ? ['wasi'] : [], standalone: standalone(own), language: own.accepts?.flatMap(x => languages[x]), compatible: aims }, colour: colour ? `var(--${colour})` : other >= 0 ? hue(hues % 360) : 'var(--gray)', quiet: !colour && other < 0,
  };
};
