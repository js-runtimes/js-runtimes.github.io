// JS² compiles a file ahead of time. Supply the Test262 host and the lazy module graph before it does.
// The runner owns the original file and restores it after each invocation, including the strict rerun.
import { readFileSync, readdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { agentProgramsSource, moduleSourceHarness, supplyModuleSource, computedFixtureSpecifiers, dynamicFixtureSpecifiers } from '../.test262-fyi/js2-host.mjs';
import { mayNotBlock } from './test-editions.mjs';

const read = path => readFileSync(path, 'utf8');
const runtime = read('runtime.js');
const agents = read('agents.js');
const harness = name => read(join('test262/harness', name + '.js'));
const prefix = runtime + harness('assert') + harness('sta');
const strictShell = harness('sm/non262-strict-shell');
const directive = '"use strict";\n';
/** JS² reads this name as: the main thread of this program may not wait. */
const cannotBlock = '__js2wasm_agent_cannot_block();\n';

// A compiled import() can only find modules the host has made available. Register loaders without
// evaluating the modules. In particular importValue and computed specifiers need no literal import().
function loaders(body, directory) {
  if (!body.includes('_FIXTURE.js')) return [];
  if (!/\bimport\s*\(|\.\s*importValue\s*\(/.test(body)) return [];
  // JS² already discovers complete relative strings in a script containing import().
  const spelled = new Set(computedFixtureSpecifiers(body));
  const files = computedFixtureSpecifiers(body, () => readdirSync(directory)).filter(f => !spelled.has(f));
  if (/\.\s*importValue\s*\(/.test(body)) files.push(...dynamicFixtureSpecifiers(body));
  return [...new Set(files)];
}

export function prepare(source, directory, module) {
  const offset = source.indexOf(prefix);
  if (offset < 0) return; // raw
  const body = source.slice(offset + prefix.length);
  const strict = source.startsWith(directive) ? directive : '';
  let includes = source.slice(strict.length, offset);
  let host = runtime, provider;
  const files = loaders(body, directory);
  if (/\$262\.agent\b/.test(body)) {
    // atomicsHelper reads the host at the top level, before the test starts.
    includes = runtime + agents + agentProgramsSource(body) + includes;
    host = '';
  }
  if (mayNotBlock(body)) includes = cannotBlock + includes;
  if (strict && includes.includes(strictShell)) {
    // Includes are separate Scripts. A strict test must not make their own direct eval strict.
    includes = includes.replace(strictShell, () => `((text) => (0, eval)(text))(${JSON.stringify(strictShell)});\n`);
  }
  if (/\$262\.AbstractModuleSource\b/.test(body)) {
    const supplied = /^features:.*\bsource-phase-imports-module-source\b/m.test(body);
    let base = moduleSourceHarness(supplied, module);
    if (supplied) {
      const sources = {};
      supplyModuleSource(sources, module);
      [provider] = Object.entries(sources);
      const [name] = provider;
      if (module) base = base.replace(JSON.stringify(name.slice(2)), JSON.stringify(name));
      else files.push(name);
    }
    host += base;
  }
  if (files.length) host += `$262.moduleLoaders = [${files.map(f => `() => import(${JSON.stringify(f)})`).join(',')}];\n`;
  const text = strict + includes + host + source.slice(offset + runtime.length);
  if (text !== source) return { text, provider };
}

export function withHost(run) {
  return (file, module = false) => {
    const directory = dirname(file);
    const prepared = prepare(read(file), directory, module);
    if (!prepared) return run(file, module);
    writeFileSync(file, prepared.text);
    if (!prepared.provider) return run(file, module);
    const [name, text] = prepared.provider;
    const path = join(directory, name);
    // Sibling tests use the same provider path. Wait for its owner and never overwrite a file.
    const deadline = Date.now() + 120_000;
    for (;;) {
      try {
        writeFileSync(path, text, { flag: 'wx' });
        break;
      } catch (error) {
        if (error.code !== 'EEXIST' || Date.now() >= deadline) throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
      }
    }
    try { return run(file, module); } finally { unlinkSync(path); }
  };
}
