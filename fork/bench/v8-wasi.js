// Runs a program in V8's shell: a module that asks for WASI 0.1, or what `jco` made of a component of WASI 0.2. Here are the
// functions that the programs of fork/bench use. What they must not have, such as files, answers with an error.

const bytesToText = bytes => { let text = ''; for (let i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]); return text; };
const fromUtf8 = text => decodeURIComponent(escape(text));

/** Text goes to the shell line by line, because `print` ends the line. */
const lines = { 1: '', 2: '' };
const write = (output, bytes) => {
  const text = lines[output] + bytesToText(bytes), end = text.lastIndexOf('\n');
  if (end >= 0) (output === 1 ? print : printErr)(fromUtf8(text.slice(0, end)));
  lines[output] = text.slice(end + 1);
};
const flush = () => { for (const output of [ 1, 2 ]) if (lines[output]) write(output, [ 10 ]); };

/** The clock with the number `id`, in nanoseconds: 0 is the time of day. */
const now = id => (id === 0 ? BigInt(Date.now()) * 1_000_000n : BigInt(Math.round(performance.now() * 1e6)));
const randomByte = () => Math.floor(Math.random() * 256);

const runModule = file => {
  const OK = 0, BAD_FILE = 8, UNSUPPORTED = 52;
  let memory;
  const view = () => new DataView(memory.buffer);
  /** An empty list of arguments, variables or folders. */
  const none = (count, size) => { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return OK; };

  const wasi = {
    args_get: () => OK, args_sizes_get: none, environ_get: () => OK, environ_sizes_get: none,
    clock_time_get: (id, precision, time) => { view().setBigUint64(time, now(id), true); return OK; },
    clock_res_get: (id, resolution) => { view().setBigUint64(resolution, 1_000_000n, true); return OK; },
    random_get: (start, length) => { for (let i = 0; i < length; i++) view().setUint8(start + i, randomByte()); return OK; },
    sched_yield: () => OK,
    proc_exit: code => { flush(); quit(code); },
    fd_write: (output, parts, count, written) => {
      if (output !== 1 && output !== 2) return BAD_FILE;
      let total = 0;
      for (let part = parts; part < parts + 8 * count; part += 8) {
        const start = view().getUint32(part, true), length = view().getUint32(part + 4, true);
        write(output, new Uint8Array(memory.buffer, start, length));
        total += length;
      }
      view().setUint32(written, total, true);
      return OK;
    },
    fd_read: (input, parts, count, read) => { view().setUint32(read, 0, true); return OK; },
    /** Standard input and output are character devices with all rights. */
    fd_fdstat_get: (file, stat) => {
      if (file > 2) return BAD_FILE;
      view().setBigUint64(stat, 2n, true);
      view().setBigUint64(stat + 8, -1n, true);
      view().setBigUint64(stat + 16, -1n, true);
      return OK;
    },
    fd_prestat_get: () => BAD_FILE,
    /** Waits for the earliest of the clocks. Nothing else that a program could wait for ever happens. */
    poll_oneoff: (subscriptions, events, count, ready) => {
      const SUBSCRIPTION = 48, CLOCK = 0;
      let first;
      for (let i = 0; i < count; i++) {
        const at = subscriptions + i * SUBSCRIPTION, id = view().getUint32(at + 16, true);
        if (view().getUint8(at + 8) !== CLOCK) continue;
        const isAbsolute = view().getUint16(at + 40, true) & 1, end = view().getBigUint64(at + 24, true) + (isAbsolute ? 0n : now(id));
        if (!first || end - now(id) < first.end - now(first.id)) first = { at, id, end };
      }
      if (!first) return UNSUPPORTED;
      while (now(first.id) < first.end);
      view().setBigUint64(events, view().getBigUint64(first.at, true), true);
      view().setBigUint64(events + 8, 0n, true);
      view().setUint32(ready, 1, true);
      return OK;
    },
  };

  const module = new WebAssembly.Module(readbuffer(file));
  const imports = {};
  for (const { module: from, name } of WebAssembly.Module.imports(module)) (imports[from] ??= {})[name] = wasi[name] ?? (() => UNSUPPORTED);
  const { exports } = new WebAssembly.Instance(module, imports);
  ({ memory } = exports);
  exports._start();
  flush();
};

/** `folder` holds program.js and the files `modules`, which jco made with `--instantiation sync`. */
const runComponent = async (folder, modules) => {
  globalThis.TextDecoder ??= class { decode(bytes = []) { return fromUtf8(bytesToText(ArrayBuffer.isView(bytes) ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new Uint8Array(bytes))); } };
  globalThis.TextEncoder ??= class { encode(text = '') { return Uint8Array.from(unescape(encodeURIComponent(text)), x => x.charCodeAt(0)); } };

  class Pollable {
    constructor(end = 0n) { this.end = end; }
    ready() { return now(1) >= this.end; }
    block() { while (!this.ready()); }
  }
  /** Waits for the first that is ready. */
  const poll = all => {
    for (;;) {
      const ready = all.flatMap((x, i) => (x.ready() ? [ i ] : []));
      if (ready.length) return new Uint32Array(ready);
    }
  };
  class Stream { subscribe() { return new Pollable(); } }
  class InputStream extends Stream {
    read() { throw { tag: 'closed' }; }
    blockingRead() { throw { tag: 'closed' }; }
  }
  class OutputStream extends Stream {
    constructor(output) { super(); this.output = output; }
    checkWrite() { return 1_000_000n; }
    write(bytes) { write(this.output, bytes); }
    blockingWriteAndFlush(bytes) { this.write(bytes); }
    flush() {}
    blockingFlush() {}
  }
  class Descriptor {}
  class Terminal {}
  class IoError {}
  const getRandomBytes = length => Uint8Array.from({ length: Number(length) }, randomByte);
  const imports = {
    'wasi:cli/environment': { getEnvironment: () => [], getArguments: () => [] },
    'wasi:cli/exit': { exit: ({ tag }) => { flush(); quit(tag === 'ok' ? 0 : 1); } },
    'wasi:cli/stdin': { getStdin: () => new InputStream() },
    'wasi:cli/stdout': { getStdout: () => new OutputStream(1) },
    'wasi:cli/stderr': { getStderr: () => new OutputStream(2) },
    'wasi:cli/terminal-input': { TerminalInput: Terminal },
    'wasi:cli/terminal-output': { TerminalOutput: Terminal },
    'wasi:cli/terminal-stdin': { getTerminalStdin: () => undefined },
    'wasi:cli/terminal-stdout': { getTerminalStdout: () => undefined },
    'wasi:cli/terminal-stderr': { getTerminalStderr: () => undefined },
    'wasi:clocks/monotonic-clock': { now: () => now(1), resolution: () => 1n, subscribeInstant: end => new Pollable(end), subscribeDuration: time => new Pollable(now(1) + time) },
    'wasi:clocks/wall-clock': { now: () => { const ms = Date.now(); return { seconds: BigInt(Math.floor(ms / 1000)), nanoseconds: (ms % 1000) * 1e6 }; }, resolution: () => ({ seconds: 0n, nanoseconds: 1e6 }) },
    'wasi:filesystem/preopens': { getDirectories: () => [] },
    'wasi:filesystem/types': { Descriptor, filesystemErrorCode: () => undefined },
    'wasi:io/error': { Error: IoError },
    'wasi:io/poll': { Pollable, poll },
    'wasi:io/streams': { InputStream, OutputStream },
    'wasi:random/random': { getRandomBytes, getRandomU64: () => new BigUint64Array(getRandomBytes(8).buffer)[0] },
  };
  const compiled = Object.fromEntries(modules.map(name => [ name, new WebAssembly.Module(readbuffer(`${folder}/${name}`)) ]));
  const { instantiate } = await import(`${folder}/program.js`);
  instantiate(name => compiled[name], imports).run();
  flush();
};
