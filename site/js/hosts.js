// Programs in WebAssembly ran twice, in Wasmtime and in V8. The page shows the results of one of the two at a time.
import { setAddress } from './ui.js';
import { describe, isWasm } from './engines.js';

export const HOSTS = { v8: 'V8', wasmtime: 'Wasmtime' };
/** The end of the name under which a compiler's results in V8 stand in view/programs.json. */
const IN_V8 = '_v8';

/** The compiler that a result stands for if it ran in `host`, undefined if it did not. What is no WebAssembly has no host. */
export const ofHost = (id, host) => {
  const inV8 = id.endsWith(IN_V8), compiler = inV8 ? id.slice(0, -IN_V8.length) : id;
  return isWasm(describe(compiler)) && inV8 !== (host === 'v8') ? undefined : compiler;
};

/** Keeps in `programs` only the results of the host that is chosen, by the address at first. */
export const hostsOf = programs => {
  let host = new URLSearchParams(location.search).get('host') === 'wasmtime' ? 'wasmtime' : 'v8';
  const all = (programs?.programs ?? []).map(program => ({ program, results: Object.entries(program.engines) }));
  const apply = () => {
    for (const { program, results } of all) {
      program.engines = Object.fromEntries(results.flatMap(([id, result]) => {
        const compiler = ofHost(id, host);
        return compiler ? [[compiler, result]] : [];
      }));
    }
  };
  apply();
  return {
    host: () => host,
    /** Chooses without a change of the address. */
    set: chosen => { host = chosen; apply(); },
    choose: chosen => { host = chosen; setAddress('host', host !== 'v8' && host); apply(); },
  };
};
