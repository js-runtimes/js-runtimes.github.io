// Makes programs that score how much of TypeScript a runtime can run, out of the tests of the TypeScript compiler itself:
//   node typescript.mjs <output folder>
// There is no official score. The compiler's tests check what it reports and what JavaScript comes out, not what a program
// does. So we take those that are whole programs without a type error, contain syntax that only TypeScript has, and leave
// values behind, and let each print these values. The right answers are Node's, with the JavaScript that the TypeScript
// compiler makes of the same file. The tests are downloaded and never kept here (Apache License 2.0).
import { spawn, spawnSync } from 'node:child_process';
import { globSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const FOLDER = 'tests/cases', KINDS = [ 'conformance', 'compiler' ], NAME = 'test.ts', MOST_VALUES = 12;
const settings = { target: ts.ScriptTarget.ESNext, lib: [ 'lib.esnext.d.ts', 'lib.dom.d.ts' ], strict: true, types: [] };

const libraries = new Map();
const { getSourceFile, ...files } = ts.createCompilerHost(settings);
/** Compiles a program: whether the compiler accepts it, its types and the JavaScript. */
const compile = text => {
  const source = ts.createSourceFile(NAME, text, settings.target, true);
  let script;
  const host = {
    ...files, fileExists: name => name === NAME || files.fileExists(name), writeFile: (_, content) => { script = content; },
    getSourceFile: (name, ...options) => (name === NAME ? source : libraries.get(name) ?? libraries.set(name, getSourceFile(name, ...options)).get(name)),
  };
  const program = ts.createProgram([ NAME ], settings, host);
  if (program.getSyntacticDiagnostics(source).length || program.getSemanticDiagnostics(source).length) return;
  program.emit();
  return { source, script, checker: program.getTypeChecker() };
};

/** Whether a program is more than JavaScript, by the errors that the compiler has for the same text in a JavaScript file. */
const needsTypeScript = text => {
  const program = ts.createProgram([ 'test.js' ], { allowJs: true, noLib: true, noResolve: true, types: [] }, { ...files, fileExists: () => true, getSourceFile: name => ts.createSourceFile(name, text, settings.target, true) });
  return program.getSyntacticDiagnostics(program.getSourceFile('test.js')).length > 0;
};

const PRIMITIVE = ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike | ts.TypeFlags.BooleanLike | ts.TypeFlags.BigIntLike;
const isPrimitive = type => (type.isUnion() ? type.types : [ type ]).every(({ flags }) => flags & PRIMITIVE);
/** The variables of a program and the properties of their values that hold a string, a number or a boolean. */
const valuesOf = ({ source, checker }) => source.statements.filter(ts.isVariableStatement)
  .filter(({ modifiers }) => !modifiers?.some(({ kind }) => kind === ts.SyntaxKind.DeclareKeyword))
  .flatMap(({ declarationList }) => declarationList.declarations).filter(({ name }) => ts.isIdentifier(name)).flatMap(({ name }) => {
    const type = checker.getTypeAtLocation(name);
    if (isPrimitive(type)) return [ name.text ];
    return type.flags & ts.TypeFlags.Object ? type.getProperties().filter(({ name: property }) => /^[a-z_$][\w$]*$/i.test(property)).filter(x => isPrimitive(checker.getTypeOfSymbolAtLocation(x, name))).map(({ name: property }) => `${name.text}.${property}`) : [];
  });

/** The program out of the text of a test and what it must print, or nothing if the test can't be used. */
const programOf = test => {
  if (/^\s*\/\/\s*@filename/im.test(test)) return; // several files
  if (/\bMath\.random|\bDate\b|\bIntl\b|\.toLocale/.test(test)) return; // another answer each time, or no question of TypeScript
  const text = test.replaceAll(/^\s*\/\/\s*@\w+\s*:.*\n?/gm, '').trim()
    .replaceAll(/\bmodule (?=[\w$.]+\s*\{)/g, 'namespace '); // the old word for it, which newer compilers refuse
  if (!needsTypeScript(text)) return;
  const compiled = compile(text);
  if (!compiled || ts.isExternalModule(compiled.source)) return;
  const candidates = [ ...new Set(valuesOf(compiled)) ];
  if (!candidates.length) return;
  const context = vm.createContext({ console: { log() {} } });
  try { vm.runInContext(compiled.script, context, { timeout: 2000 }); } catch { return; }
  const isKnown = value => { try { return [ 'string', 'number', 'boolean', 'bigint' ].includes(vm.runInContext(`typeof ${value}`, context)); } catch { return false; } };
  const values = candidates.filter(isKnown).slice(0, MOST_VALUES);
  if (!values.length) return;
  const program = `${text}\nconsole.log('result ' + ${values.join(" + ' | ' + ")});\n`;
  const script = compile(program)?.script;
  if (!script) return;
  const [ , answer ] = /^result (.*)$/m.exec(spawnSync('node', [ '-' ], { input: script, encoding: 'utf8', timeout: 10_000 }).stdout) ?? [];
  return answer && { program, answer };
};

const [ folder, tests, part, parts ] = process.argv.slice(2);
if (tests) {
  // one of the processes that share the work
  for (const file of globSync('**/*.ts', { cwd: tests }).sort().filter((_, i) => i % parts === Number(part))) {
    const { program, answer } = programOf(readFileSync(join(tests, file), 'utf8')) ?? {};
    if (!program) continue;
    const name = join(folder, `typescript-${file.replace(/\.ts$/, '').replaceAll(/[^\w-]+/g, '_')}`);
    writeFileSync(`${name}.ts`, program);
    writeFileSync(`${name}.answer`, answer);
  }
} else {
  const out = resolve(folder), download = mkdtempSync(join(tmpdir(), 'typescript-'));
  mkdirSync(out, { recursive: true });
  const response = await fetch(`https://codeload.github.com/microsoft/TypeScript/tar.gz/refs/tags/v${ts.version}`);
  if (!response.ok) throw new Error(`no tests of TypeScript ${ts.version}: ${response.status}`);
  const { status } = spawnSync('tar', [ 'xz', '-C', download, '--strip-components=1', '--wildcards', ...KINDS.map(kind => `*/${FOLDER}/${kind}`) ], { input: Buffer.from(await response.arrayBuffer()), stdio: [ 'pipe', 'inherit', 'inherit' ] });
  if (status !== 0) throw new Error('the tests could not be unpacked');
  await Promise.all(cpus().map((_, i, { length }) => new Promise((done, failed) => {
    spawn('node', [ import.meta.filename, out, join(download, FOLDER), i, length ], { stdio: 'inherit' }).on('close', code => (code === 0 ? done() : failed(new Error(`part ${i} ended with ${code}`))));
  })));
  console.log(`${globSync('typescript-*.ts', { cwd: out }).length} programs from the tests of TypeScript ${ts.version}`);
}
