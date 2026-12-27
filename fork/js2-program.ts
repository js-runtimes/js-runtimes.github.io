// Compiles a test of test262 as the js2 executable does, but for linear memory: node js2-program.mjs <linear or native>
// <source> <program> [--module] [--default-build]. fork/build-js2-program.sh bundles it in a checkout of js2, because the command line of js2
// has no way to say whether a file is a script or a module, nor which modules an import() may load.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { buildExecutable } from "../src/native/build-executable.js";
import { readProgramFiles } from "../src/run/program-files.js";
import {
  compile,
  compileMulti,
  requiredPreparedFrontendFailure,
  type Test262CompileOptions,
} from "../src/test262/test262-prepared-entry.js";

const { values, positionals } = parseArgs({ options: { module: { type: "boolean", default: false }, "default-build": { type: "boolean", default: false } }, allowPositionals: true });
const [target, source, program] = positionals as [string, string, string];
const { module } = values;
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
  ...(!values["default-build"] && { prefer: "quick-build" }),
};
const result = await (linksModules
  ? compileMulti(linked, entry, options)
  : compile(linked[entry]!, { ...options, fileName: entry }));

const errors = result.errors.filter(({ severity }) => severity === "error");
if (!result.success || errors.length > 0) {
  const kind = requiredPreparedFrontendFailure(result) ? "SyntaxError" : "js2: not supported yet";
  console.error(`${kind}: ${errors[0]?.message ?? "the program does not compile"}`);
  process.exit(1);
}
if (target === "native") buildExecutable(result.binary, program);
else {
  writeFileSync(`${program}.wasm`, result.binary);
  const { status } = spawnSync("wasmtime", ["compile", `${program}.wasm`, "-o", program], { stdio: "inherit" });
  process.exitCode = status ?? 1;
}
