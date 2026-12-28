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
import { buildExecutable, findClang, LINK, runClang } from "../src/native/build-executable.js";
import { moduleToLlvm } from "../src/native/module-to-llvm.js";
import { MAIN_C, RUNTIME_C } from "../src/native/runtime-c.js";
import { WASI_RUNTIME_C } from "../src/native/wasi-c.js";
import { readProgramFiles } from "../src/run/program-files.js";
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
  const { entry, linked, importable, linksModules } = readProgramFiles(source);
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
  if (result.success && errors.length === 0) return result.binary;
  const kind = requiredPreparedFrontendFailure(result) ? "SyntaxError" : "js2: not supported yet";
  throw new Refused(`${kind}: ${errors[0]?.message ?? "the program does not compile"}`);
}

function writeWasmtimeProgram(binary: Uint8Array, program: string): void {
  writeFileSync(`${program}.wasm`, binary);
  const { status, stderr } = spawnSync("wasmtime", ["compile", `${program}.wasm`, "-o", program], { encoding: "utf8" });
  if (status !== 0) throw new Refused(stderr);
}

/** Compiles many tests in `folder`, where the module of a test is kept, because both targets start from the same one. */
class WarmCompiler {
  private clang: string | undefined;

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
    this.clang ??= findClang(process.env.CC?.trim());
    writeFileSync(`${program}.ll`, moduleToLlvm(binary, { names: ["_start"] }));
    runClang(this.clang, ["-O0", `${program}.ll`, this.runtime(this.clang), "-o", program, ...LINK]);
  }

  /** The part that every program has in common. */
  private runtime(clang: string): string {
    const object = join(this.folder, "runtime.o");
    if (existsSync(object)) return object;
    const own = join(this.folder, `runtime-${process.pid}-${threadId}`);
    writeFileSync(`${own}.c`, [RUNTIME_C, WASI_RUNTIME_C, MAIN_C].join("\n"));
    runClang(clang, ["-O3", "-c", `${own}.c`, "-o", `${own}.o`]);
    renameSync(`${own}.o`, object);
    return object;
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
