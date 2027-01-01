// From .test262-fyi, after building the host and checking out Test262:
// node --test ../fork/js2-host.test.mjs
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { prepare, withHost } from './js2-host.mjs';

const read = file => readFileSync(file, 'utf8');
const runtime = read('runtime.js');
const harness = name => read('test262/harness/' + name + '.js');
const prefix = runtime + harness('assert') + harness('sta');
const strict = '"use strict";\n';
const directory = t => {
  const dir = mkdtempSync(join(tmpdir(), 'js2-fyi-host-'));
  t.after(() => rmSync(dir, { recursive: true }));
  return dir;
};

test('raw inputs and ordinary scripts keep their exact bytes', () => {
  for (const script of ['$262.agent.start("x")', prefix + '1;', prefix + 'let x = "./a_FIXTURE.js"; import(x);', strict + prefix + 'throw new Error();']) {
    assert.equal(prepare(script, '.', false), undefined);
  }
});

test('agents exist before atomicsHelper reads them, also on the strict rerun', () => {
  const body = '$262.agent.start(`$262.agent.report("ok");`);';
  const helper = harness('atomicsHelper');
  for (const goal of ['', strict]) {
    const { text } = prepare(goal + helper + prefix + body, '.', false);
    assert.ok(text.startsWith(goal + runtime + read('agents.js')));
    assert.ok(text.indexOf('function __js2wasm_agent_programs()') < text.indexOf(helper));
    assert.ok(text.endsWith(helper + harness('assert') + harness('sta') + body));
    assert.equal(text.split(runtime).length, 2);
  }
});

test('only where test262 asks for it may the main thread not wait', () => {
  const entry = '__js2wasm_agent_cannot_block();';
  for (const goal of ['', strict]) {
    const body = flag => `/*---\nflags: [${flag}]\n---*/\nAtomics.wait(a, 0, 0, 0);`;
    assert.ok(prepare(goal + prefix + body('CanBlockIsFalse'), '.', false).text.startsWith(goal + entry));
    assert.equal(prepare(goal + prefix + body('CanBlockIsTrue'), '.', false), undefined);
  }
});

test('the strictness helper is a separate Script while the test stays strict', () => {
  const input = harness('sm/non262-strict-shell') + prefix + 'testLenientAndStrict("0");';
  assert.equal(prepare(input, '.', false), undefined);
  const { text } = prepare(strict + input, '.', false);
  assert.ok(text.startsWith(strict + '((text) => (0, eval)(text))'));
  assert.ok(text.endsWith(prefix + 'testLenientAndStrict("0");'));
});

test('computed imports and ShadowRealm get lazy loaders, no eager imports', t => {
  const dir = directory(t);
  writeFileSync(join(dir, 'a_FIXTURE.js'), 'throw new Error();');
  const body = 'const start = "./a"; import(start + "_FIXTURE.js"); new ShadowRealm().importValue("./b_FIXTURE.js", "x");';
  const { text } = prepare(prefix + body, dir, true);
  assert.ok(text.includes('() => import("./a_FIXTURE.js")'));
  assert.ok(text.includes('() => import("./b_FIXTURE.js")'));
  assert.ok(text.endsWith(body));
});

test('the module source is available during compilation and released even on failure', t => {
  const dir = directory(t), entry = join(dir, 'entry.js');
  const body = '/*---\nfeatures: [source-phase-imports-module-source]\n---*/\nvoid $262.AbstractModuleSource;';
  for (const module of [true, false]) {
    writeFileSync(entry, prefix + body);
    let provider;
    const run = withHost((file, goal) => {
      assert.equal(goal, module);
      const source = read(file);
      assert.ok(source.endsWith(body));
      provider = join(dir, source.match(/"(\.\/[^"]+\?js2-module-source\.js)"/)[1]);
      assert.match(read(provider), /export const moduleSource/);
      throw new Error('test failed');
    });
    assert.throws(() => run(entry, module), /test failed/);
    assert.equal(existsSync(provider), false);
  }
});
