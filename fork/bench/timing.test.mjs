import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import engines from './engines.mjs';
import { pair } from './pair.mjs';
import { sample } from './sample.mjs';

// The site's shared UI module reads the tooltip node and registers a scroll listener on import.
Object.assign(globalThis, { location: { search: '' }, document: { getElementById: () => null }, addEventListener() {} });
const { choose } = await import('../../site/js/benchmarks.js');
const { middleOf, speedAt, shippedBy } = await import('../../site/js/results.js');

test('snapshot initialization registers work without running it and awaits the first call', async () => {
  const events = [], lines = [];
  const ticks = [1, 2, 100, 111, 120, 124];
  const context = {
    onlyLoad: true, Date: { now: () => ticks.shift() }, console: { log: line => lines.push(line) },
    answer: String, workOnce: async () => { events.push('begin'); await Promise.resolve(); events.push('end'); return 42; },
  };
  runInNewContext('var started = Date.now();' + pair, context);
  assert.deepEqual(events, []);
  assert.deepEqual(lines, []);
  await context.program();
  assert.deepEqual(events, ['begin', 'end', 'begin', 'end']);
  assert.deepEqual(sample({ stdout: lines.join('\n'), start: 98, memory: 500 }), {
    answer: '42', start: 2, load: 0, work: 11, warm: 4, memory: 500,
  });
});

test('a fresh process loads once, with separate times for the two full calls', () => {
  const ticks = [100, 110, 125, 130, 137], lines = [];
  runInNewContext('var started = Date.now();' + pair, {
    Date: { now: () => ticks.shift() }, workOnce: () => 1, answer: String, console: { log: line => lines.push(line) },
  });
  assert.deepEqual(sample({ stdout: lines.join('\n'), start: 95, memory: 22 }, '1'), {
    answer: '1', start: 5, load: 10, work: 15, warm: 7, memory: 22,
  });
});

test('neither missing timings nor wrong answers can be ranked', () => {
  const cold = 'result ok\ntimes 1 2 4\n', warm = 'result ok\ntimes 5 5 6\n';
  for (const stdout of ['', cold, cold + warm + warm, cold + cold, cold + warm.replace('5 5 6', '5 6 7'), cold + 'result ok\ntimes 5 5 4']) {
    assert.equal(sample({ stdout }).status, 'fails');
  }
  assert.match(sample({ stdout: cold + warm }, 'other').reason, /Cold/);
  assert.match(sample({ stdout: cold + warm.replace('ok', 'wrong') }).reason, /Warm/);
});

const result = { status: 'right', load: 10, work: 20, warm: 4, v8: { load: 2, work: 10, warm: 3 } };
test('each mode compares matching V8 calls and keeps missing pairs out of medians', () => {
  for (const [timing, speed] of [['load', .4], ['cold', .5], ['warm', .75]]) {
    choose({ timing });
    assert.equal(speedAt(result, 'node'), speed);
    assert.equal(speedAt({ ...result, status: 'fails' }, 'node'), undefined);
  }
  const old = { ...result, warm: undefined };
  for (const r of [old, { ...result, warm: 0 }, { ...result, v8: { work: 10 } }, { ...result, v8: { warm: 0 } }]) {
    assert.equal(speedAt(r, 'node'), undefined);
  }
  const programs = [result, old, old].map(node => ({ engines: { node } }));
  assert.equal(middleOf(programs, 'node').middle, undefined);
  assert.equal(middleOf(programs.slice(0, 2), 'node').middle, .75);
});

test('both NightMonkey hosts require a snapshot, without discarding earlier sizes', () => {
  for (const id of ['nightmonkey', 'nightmonkey_v8']) {
    assert.equal(engines[id].initialization, 'snapshot');
    assert.ok(engines[id].compile('in', 'out').includes('benchmark'));
  }
  choose({ timing: 'load', benchmark: 'acorn' });
  assert.equal(speedAt(result, 'nightmonkey'), undefined);
  assert.equal(speedAt({ ...result, initialization: 'snapshot' }, 'nightmonkey'), .4);
  const programs = [{ program: 'acorn', engines: { nightmonkey: { ...result, module: 12, runtime: 4 } } }];
  assert.equal(shippedBy({ programs })({ id: 'nightmonkey', groups: { output: ['wasm'] } }), 12);
});
