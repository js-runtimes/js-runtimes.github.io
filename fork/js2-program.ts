// Compiles a test of test262 as the js2 executable does, but for linear memory: node js2-program.mjs <linear or native>
// <source> <program> [--module]. fork/build-js2-program.sh bundles it in a checkout of js2, because the command line of js2
// has no way to say whether a file is a script or a module, nor which modules an import() may load.
//
// fork/js2-warm.mjs loads it in a thread instead, which compiles one test after the other.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, type MessagePort, threadId, workerData } from "node:worker_threads";
import { gunzipSync, gzipSync } from "node:zlib";
import { buildExecutable, linkFlags, nativeSources, runClang } from "../src/native/build-executable.js";
import { findClang, madeFor } from "../src/native/clang.js";
import { missingModule, readProgramFiles } from "../src/run/program-files.js";
import {
  compile,
  compileMulti,
  requiredPreparedFrontendFailure,
  type Test262CompileOptions,
} from "../src/test262/test262-prepared-entry.js";

type Target = "linear" | "native";
interface Task {
  readonly target: Target;
  readonly source: string;
  readonly program: string;
  readonly module: boolean;
}

/** Why a test does not compile. */
class Refused extends Error {}

async function compileTest({ source, module }: Task): Promise<Uint8Array> {
  const { entry, linked, importable, linksModules, missing } = readProgramFiles(source, module);
  const options: Test262CompileOptions = {
    wholeProgram: { kind: "prepared-program-required", version: 1 },
    target: "linear",
    environment: "wasi",
    allowJs: true,
    skipSemanticDiagnostics: true,
    strictJsSyntax: true,
    enforceJsEarlyErrors: true,
    emitWat: false,
    moduleGoal: module,
    inferModuleStrictArguments: module,
    scriptGoal: !module,
    importableModules: importable,
    // as js2's own command line does: the program names the error that ends it, which test262 asks for
    exceptionKindExport: true,
  };
  const result = await (linksModules
    ? compileMulti(linked, entry, options)
    : compile(linked[entry]!, { ...options, fileName: entry }));

  const errors = result.errors.filter(({ severity }) => severity === "error");
  const frontendFailure = requiredPreparedFrontendFailure(result);
  // an error in the syntax comes before a file that is not there
  if (missing !== undefined && (!frontendFailure || frontendFailure.phase === "resolution")) throw missingModule(missing);
  if (result.success && errors.length === 0) return result.binary;
  const kind = frontendFailure ? "SyntaxError" : "js2: not supported yet";
  throw new Refused(`${kind}: ${errors[0]?.message ?? "the program does not compile"}`);
}

function writeWasmtimeProgram(binary: Uint8Array, program: string): void {
  writeFileSync(`${program}.wasm`, binary);
  const { status, stderr } = spawnSync("wasmtime", ["compile", `${program}.wasm`, "-o", program], { encoding: "utf8" });
  if (status !== 0) throw new Refused(stderr);
}

/** Compiles many tests in `folder`, where the module of a test is kept, because both targets start from the same one. */
class WarmCompiler {
  private clang: { readonly path: string; readonly system: string } | undefined;

  constructor(private readonly folder: string) {
    mkdirSync(folder, { recursive: true });
  }

  async build(task: Task): Promise<void> {
    const binary = await this.module(task);
    if (task.target === "native") this.buildQuickly(binary, task.program);
    else writeWasmtimeProgram(binary, task.program);
  }

  private async module(task: Task): Promise<Uint8Array> {
    const key = createHash("sha256").update(JSON.stringify([task.source, task.module])).update(readFileSync(task.source));
    const kept = join(this.folder, `${key.digest("hex").slice(0, 32)}.gz`);
    if (existsSync(kept)) return gunzipSync(readFileSync(kept));
    const binary = await compileTest(task);
    if (task.target === "linear") writeFileSync(kept, gzipSync(binary, { level: 1 }));
    return binary;
  }

  /** The same program as `buildExecutable` makes, without the optimizer of LLVM, which takes most of the time. */
  private buildQuickly(binary: Uint8Array, program: string): void {
    const { path, system } = (this.clang ??= this.findCompiler());
    const { "runtime.c": runtime, ...modules } = nativeSources(binary, system);
    const files = Object.entries(modules).map(([name, text]) => {
      const file = `${program}-${name}`;
      writeFileSync(file, text);
      return file;
    });
    runClang(path, ["-O0", ...files, this.runtime(path, runtime!), "-o", program, ...linkFlags(system)]);
  }

  private findCompiler(): { path: string; system: string } {
    const path = findClang(process.env.CC?.trim());
    return { path, system: madeFor(path) };
  }

  /** The part in C, which most programs have in common. */
  private runtime(clang: string, text: string): string {
    const name = join(this.folder, `runtime-${createHash("sha256").update(text).digest("hex").slice(0, 16)}`);
    if (existsSync(`${name}.o`)) return `${name}.o`;
    const own = `${name}-${process.pid}-${threadId}`;
    writeFileSync(`${own}.c`, text);
    runClang(clang, ["-O3", "-c", `${own}.c`, "-o", `${own}.o`]);
    renameSync(`${own}.o`, `${name}.o`);
    return `${name}.o`;
  }
}

/** Answers undefined, or why there is no program. */
const refusal = (building: Promise<void>): Promise<string | undefined> =>
  building.then(
    () => undefined,
    (error: unknown) => (error instanceof Refused ? error.message : String((error as Error).stack ?? error)),
  );

if (isMainThread) {
  const { values, positionals } = parseArgs({ options: { module: { type: "boolean", default: false } }, allowPositionals: true });
  const [target, source, program] = positionals as [Target, string, string];
  const build = async (task: Task): Promise<void> => {
    const binary = await compileTest(task);
    if (target === "native") buildExecutable(binary, program);
    else writeWasmtimeProgram(binary, program);
  };
  const why = await refusal(build({ target, source, program, module: values.module }));
  if (why !== undefined) {
    console.error(why);
    process.exit(1);
  }
} else {
  const { port, signal, folder } = workerData as { port: MessagePort; signal: Int32Array; folder: string };
  const compiler = new WarmCompiler(folder);
  port.on("message", async (task: Task) => {
    port.postMessage({ refused: await refusal(compiler.build(task)) });
    Atomics.store(signal, 0, 1);
    Atomics.notify(signal, 0);
  });
}
