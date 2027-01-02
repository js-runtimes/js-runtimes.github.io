# How the page is made

This branch is a fork of [test262.fyi](https://github.com/test262-fyi/data) with more runtimes and measurements, and with workflows that publish
<https://runtimes.js.org/>. The runner is unchanged. The page shows:

- **The official results** of all engines and their history as test262.fyi last published them (branch
  `gh-pages` of test262-fyi/data). Only the history leaves out days on which the run of an engine broke.
- **js2** from our own run, with the same revision of test262. The page says so, and that a sample is a sample.
- **Bun AOT, Chamois, Javy, Maligator, Node.js, StarlingMonkey, Perry, scriptc, tsn and visaljs** from our own runs, because test262.fyi does not have them.
- **Times** from our own runs of all engines on the same kind of machine, because test262.fyi publishes none per test.

What a proposal to test262.fyi would contain is on branch `claude/project-thread-ksa3hx`: three `engines/js2` files and a
line in `controller/index.js`.

## What differs from test262.fyi

None of this belongs in a proposal:

- **Limits:** each step of a test may take 120 seconds and 3 GB, not 10 seconds and 1 GB (`fork/times.mjs`,
  `fork/memory.mjs`, one line in `util.js`). Several tests run at once, so one that runs into the 120 seconds gets them again, alone on
  the machine (`fork/run-part.mjs`). If more than ten tests of a run do that, none gets them again, as then the engine is slow.
- **All tests count, for every runtime.** test262 asks for nine of them only in some hosts: seven where the main thread may wait for another one
  (`CanBlockIsTrue`), and two where it may not, as that of a browser's page (`CanBlockIsFalse`), so that `Atomics.wait` has to throw. Our runs set up
  js2, V8, Node.js and JavaScriptCore for both (`mayNotBlock`). We know of no such switch in the other shells. They fail the two, or the
  seven if their main thread never waits, as in XS.
- **A rejected promise fails no test.** 74 tests reject a promise that they never handle, which the standard allows. V8's shell, Node.js
  and Bun end with an error then, and QuickJS and JavaScriptCore don't. The runner counts such an error as a failure, which says nothing about
  the language. So these tests only have to run to their end, with every runtime (`fork/to-the-end.mjs`, called in `util.js`; the list is in
  `fork/rejecting-tests.txt`). An asynchronous test still has to report that it passed.
- **Times:** `engines/*/run.js` record how long compiling and running took. Porffor therefore compiles and runs in two
  steps, js2 reports both itself (`--times`; the rest is the start of its executable), and V8 compiles while it runs, so it has only one time.
- **A full run of js2 keeps its compiler for the next test** (`--keep-warm`), which takes about a fifth less time. The
  times on the page don't come from that: the tests that the other engines run too (every 40th) go first, each with a
  fresh start, and only they count for the speed. A test that takes over 5 seconds with a warm compiler runs again with a
  fresh start, because the page lists the slowest tests with their times. Tests of Temporal and Intl are that slow
  mostly, so they always start fresh (`engines/js2/run.js`). With another `every` than 1 all tests do.
- js2 is what `fork/run.json` says: the latest release on npm (`release`), or a commit, which counts until a release contains it (`fork/js2-version.sh`). The Test262 host and fixture helpers come from the same checkout as the compiler.

## Versions

Every engine is measured in its latest release, and in an alpha only if there is nothing else. Since 28 December 2026 js2 is
measured at a commit of its main branch until its next release. Porffor releases every change of its main branch.
`fork/engine-versions.sh` finds the version: from npm (`npm` in `fork/engines.json`), from the releases on GitHub
(`github`), or by `fork/releases.mjs` for projects that publish theirs elsewhere (`release`): V8 is the one in Chrome, SpiderMonkey the
one in Firefox, JavaScriptCore the one in WebKitGTK. Zena and Static Hermes have no release (`weekly`): they are taken as they were at
the start of the week, and the page says so (`unreleased` in `site/js/engines.js`).

`fork/from-source.mjs` builds what has no finished program for its release: JavaScriptCore, Kiesel, Nova, Static Hermes and
Zena. `.github/actions/sources` keeps the result, so that each version is built once. LibJS is the build of Ladybird's main branch
closest to where the release branched off (`engines/libjs/setup.js`), as its releases come without the command.

## The other engines

`.github/workflows/engines.yml` runs those in `fork/engines.json`, all on the same sample: every 40th test, and as
many more as it takes for 40 of each edition (`perEdition`). Those only tell which edition an engine supports. The times come from the
sample. Then each engine runs all tests, kept as the artifact `all-<engine>`, and as soon as these results are there they take the place
of the sample. Slow compilers are divided among more machines for it (`parts`), all engines together take about 500 hours. The
workflow looks once a day and runs an engine only if its newest version, test262 or the sample changed since its newest results, which stay stored as the
artifact `engine-<name>` for 90 days. Every publishing takes the newest ones. "Run workflow" with another `every` is a
trial: nothing is kept or published. With names of `engines` it runs only those, beside a run that is still going. With `rejecting` it
runs only the tests of `fork/to-the-end.mjs` again and puts them into the results that are there.

The entries with `official` are engines of test262.fyi, which tests their newest builds. Our results of their latest release take the place of the
official ones. Without them the results stay the official ones, and times are left out when an engine passes far less here than there. If an engine passes nothing
at test262.fyi, as LibJS since its download changed, the page shows our sample instead. Each engine is compared with V8 over the tests that both pass.

Every job also runs V8 with the same tests (`reference.json`), because engines run on different days and machines. The
page therefore shows the times of a run relative to V8, and beside them the time itself, the date and the processor.

Our own runs count what passes within 120 seconds and 3 GB, for every engine alike. The figures of
test262.fyi have its 10 seconds and 1 GB, and the page marks them “with time limit”. The categories of the switches are in `site/js/engines.js`.

The page can count only the tests up to an edition. A test belongs to the newest edition among its features, by
test262.fyi's own table (`fork/test-editions.mjs`). A test without features is ES5 if it says so, otherwise ES2015,
because test262 asks for the features in every newer test. Stars, downloads and the last commit come from
`fork/projects.mjs`, and while the page is open from GitHub (`site/js/projects.js`).

Each gets test262's own harness, unchanged, and `fork/runtime.js` as the host. What to know about the numbers:

- **Bun AOT** (`bun compile`), **Perry** and **scriptc** take a file as a module of its own. A script's `var` is therefore
  not a global variable, and the tests about that fail.
- These three do not say "SyntaxError" when they refuse a program that is not valid JavaScript. `engines/*/run.js`
  recognizes their messages, so that such a refusal counts as test262 wants it.
- **StarlingMonkey** (engine `nightmonkey`, its compiler, which it took in on 24 November 2026; `componentize-js --nightmonkey`, whose submodule is that StarlingMonkey) runs a file's top level while it compiles. A script is therefore
  wrapped into a function that the program calls. That takes an `eval`, whose code NightMonkey mostly leaves to its
  interpreter: the times of these tests are not those of its compiled code. A module can't be wrapped: it runs
  during the compilation, by SpiderMonkey's interpreter.
- **visaljs** and **tsn** take every file as a module, which is strict. tsn checks types first and refuses a program with
  a type error, which some of test262's own helper files have for it.
- **Maligator** gets all optional parts of the language (`engines/maligator/setup.js`). It needs Clang 19. It keeps every program it built for a day, about
  150 MB for a test, so all tests need 140 machines one after the other: a machine has room for about 450 tests.
- **Chamois** compiles a program to machine code and has an interpreter for the rest, such as `eval`.
- **Javy** takes every file as a module. A script is handed to its QuickJS with an indirect `eval`.
- **Node.js** runs a script with `node:vm`, which also gives it `$262.createRealm` (`engines/node`). It is the newest version that is not an alpha.
- **Porffor** keeps what it compiled in `~/.cache/porffor`, 82 GB for part of the tests, so its run is divided among four machines.
- **Bun** runs a script through an indirect `eval`, so that its `var` is a global variable, and a module directly.
- **js2** counts three times: with Wasm GC (`results.yml`, all tests), and with linear memory and as machine code
  (`engines.yml`, the source of its latest release, compiled by `fork/js2-program.ts` with
  the settings of the js2 executable and the same host). Before compilation, `fork/js2-host.mjs` installs
  `$262.agent` before the Atomics helpers, supplies module sources and registers lazy fixture imports.
  JS² compiles supported agent texts ahead of time and schedules them cooperatively on one thread.
  These tests exercise that scheduling model. They do not measure parallel execution. The runner still
  selects tests, runs strict variants and decides each verdict.
  Two things of this only js2 gets, and the page says so under "How we measure". The 112 tests of Atomics with agents are
  one. The other are 15 tests with the helper `sm/non262-strict-shell.js`: the runner puts `"use strict"` in front of all
  files, so the helper's own evals are strict too. js2 gets the helper as a script of its own. V8 fails 13 of the 15.
- With linear memory and as machine code js2 also runs all tests (`js2-all.yml`), in three groups that are started by hand:
  `new` (ES2016 and later), `old` (ES5 and ES2015) and `rest` (Intl, staging and proposals). Its compiler stays for the next
  test (`fork/js2-warm.mjs`), both outputs come from the same module, and machine code is made without the optimizer of LLVM.
  So these runs only say what passes; the times still come from the sample. Until all groups are there, they only help to
  tell which editions js2 supports, then they take the place of the sample.
- All three compile tests with js2's default build, as people get it. Before 27 December 2026 that was its quick build,
  which leaves out tail calls and some conversions of unused values. `failures.yml` prints what each target says on the tests that js2 fails.
- **Static Hermes** is built from source, from the branch `static_h` as it was at the start of the week. It has no modules.
- **Porffor Wasm** has no results any more. Porffor does not offer WebAssembly, `engines/porffor_wasm` was our own trial to
  compile its C with the WASI SDK. Its garbage collector looks for values in use on the stack, but in WebAssembly many are only in
  local variables, which no program can look at. So it freed some that were still in use. **scriptc Wasm** is scriptc's own target
  `wasm32-wasi`, for which it needs Zig.
- **scriptc** refuses programs that replace a part of a built-in object, as Octane does with `Math.random` to get the same
  numbers each time. For scriptc the replacement has a name of its own (`bench/own-random.mjs`), the numbers stay the same.
- Every program in WebAssembly runs twice, in Wasmtime and in V8's shell, and the page shows one of the two. For Wasmtime,
  compiling includes `wasmtime compile`. In V8 (names that end in `_v8`) the module gets what it needs of WASI from
  `bench/v8-wasi.js`, and `jco` turns StarlingMonkey's component into modules and JavaScript, as V8 has no component model.
  js2 builds another module for V8 (`js2-build.mjs`), and Zena uses V8's own strings there.

## Real programs

`.github/workflows/programs.yml` looks once a day which engines or programs changed (`fork/bench/plan.mjs`) and
measures only those, with V8 on the same machine. All others keep their newest results (`fork/bench/merge.mjs`). The
programs in `fork/bench/programs` are made of npm packages, and `fork/bench/octane.mjs` downloads eight parts of the benchmark Octane, which are microbenchmarks like those of Are We Fast Yet. The speeds of the page are medians of a kind of programs. Measured is how long it compiles, starts and runs, its peak memory and the size of the result. `fork/bench/bundle.mjs`
bundles each into one file, the same for all engines, and the result must be V8's. V8 also runs with a lower tier as its
highest (`fork/bench/engines.mjs`). "Run workflow" with names of programs is a trial.

### Cold and warm calls

Each sample starts a new process and runs the same workload twice on the same input. A call includes all the
program’s configured rounds. The first call gets no warm-up. The second reuses the loaded code and any caches or
JIT work from the first. It measures one repeat, without assuming the engine has reached steady state. Both calls
must finish in 240 seconds together and give V8’s answer. A missing, malformed or incorrect pair fails the sample.

We take the median for each phase across up to five processes (we stop at three or four if the runs together
already took over a minute). **Cold + load** adds the medians of runtime loading and first-call work, as before.
**Cold execution** counts the first call alone. **Warm execution** counts only the second. Each speed is relative
to the same timing for V8 on the same machine. A missing or zero duration on either side gives no speed.
Older results have only cold times. Process startup and ahead-of-time builds are separate. Peak memory covers the
whole process.

For StarlingMonkey, ComponentizeJS evaluates the bundle’s top level and registers the entry point during the
build. NightMonkey can analyze the functions in that snapshot before the host invokes the workload. This uses
plain JavaScript. If the two-phase build fails, we report it and give no speed. We also exclude earlier
StarlingMonkey speeds whose setup cannot be verified. Test262 and package compatibility checks have separate
entry points and do not supply these timings.

Run the timing checks with `node --test fork/bench/timing.test.mjs` from the repository root.

## npm packages

`fork/npm/uses.mjs` has a short program for each of the 50 most downloaded packages. `fork/npm/bundle.mjs` puts each
into one file with its package and stand-ins for the parts of Node.js that it loads (`fork/npm/node`), and writes down
what Node prints for it. `.github/workflows/packages.yml` lets every engine that changed run all of them once a day
(`fork/npm/check.mjs`): a package works if the engine prints the same. "Run workflow" with names of engines runs those
again, as a trial if you tick that. The same run tries `fork/features`: small programs that print `result true` if the
engine has a feature. One that starts with `// memory below 300 MB` shows by its peak memory whether objects are freed.
Their names and texts are in `site/js/features.js`. The engines that say they take TypeScript also run programs that
`fork/npm/typescript.mjs` makes of the TypeScript compiler's own tests, for the column TypeScript. To take a newer version of a package, change `fork/npm/package.json`.

## Node's own tests

`fork/node` runs tests of Node.js itself, `test/parallel` and `test/es-module` of version 24.24.0. `bundle.mjs` packs each into
one file, as most compilers take only one. The rule for which of them count is the same for all: Node itself has to pass the
file twice, started without options, because a test that only works with an option is about the program `node` or its
internals. That leaves about 3,600 of 5,024 tests, among them those of `cluster`, `worker_threads`, the debugger
and the REPL.

- A test works if the program ends by itself with exit code 0 within 60 seconds. One that the runtime skips does not work.
- Node.js itself is measured like the others, in its newest version. A test that works in 24.24.0 may not work there.
- One check of Node's is off for everyone: at its end, each test fails if there are global names that Node does not have.
- Bun runs tests that use `node:test` with `bun test`, because it runs them no other way.
- Programs in Wasmtime get the files, the network and the environment of the machine, as native programs have them.
- JS²'s programs in WebAssembly run in Node.js as the host for WASI, with the `runCommand` that js2 documents, because Wasmtime
  starts no threads and the helpers of all these tests name `worker_threads`. They still reach the system only through WASI.
- JS² compiles Node's own JavaScript library, which its package brings along, with its own replacement for the parts in C++.

The workflow `Node's own tests` runs each night the engines that changed. Its log has a line for every test with the reason why it does not work.
JS² as native programs reaches the limit of 10 minutes for compiling in most tests. It takes every fifth until it compiles faster (`sampled.mjs`),
and the page calls that a sample. JS² needs about 150 hours of machine time for each of its targets, which 28 machines at once share (`plan.mjs` has the number of jobs). A job that hits its limit of 6 hours keeps what it has: "Re-run failed
jobs" goes on from there.

    cd .test262-fyi && TESTS=parallel/test-path-join.js node ../fork/node/check.mjs <folder of bundle.mjs> results.json bun

## WASI

`fork/wasi` has a small program for each thing that a program can ask of its system through WASI, and four that are timed. The
official [wasi-testsuite](https://github.com/WebAssembly/wasi-testsuite) tests hosts, not compilers, so these are our own.

- All compilers to WebAssembly that take JavaScript get the same programs. What reaches the system is one file for each way
  that their documentation gives: `io/node.js` with the modules of Node.js (JS², scriptc), `io/component.js` with the
  interfaces of WASI 0.2 (StarlingMonkey) and `io/javy.js` with Javy's own functions, which has no files. AssemblyScript and Zena
  would need a port.
- `programs.mjs` says what a program is given and what is tested from outside: its output, exit code and files. Node.js has to
  pass each of them first.
- One build runs in Wasmtime and in V8 (`in-v8.mjs`). V8 has no WASI, so there the host is Node.js with `node:wasi`, or for a component
  the `preview2-shim` of the Bytecode Alliance.
- The timed ones run five times in turn with Node.js. The program itself takes the time, so its start does not count.

The workflow `WASI` runs once a week.

    cd .test262-fyi && node ../fork/wasi/check.mjs results.json javy read-file

## Add or correct a runtime

- **Something about a runtime is wrong:** change its text in `site/js/about.js` or its groups in `site/js/engines.js`.
- **It is built or started in the wrong way:** `engines/<name>/setup.js` installs it, `engines/<name>/run.js` runs a test
  of test262, and `fork/bench/engines.mjs` has the commands for the other programs.
- **A runtime is missing:** add these files, an entry in `fork/engines.json`, and one in `site/js/engines.js` and
  `site/js/about.js`. If it can't run yet, `site/js/unscored.js` lists it with the reason.

Open an issue or a pull request, as you like. Every runtime gets the same tests, programs and limits.

## What the page says about the runtimes

The texts are in `site/js/about.js`, compilers without results and the reason in `site/js/unscored.js`, white logos in
`site/logos`. The questions at the top are in `site/js/questions.js`, and their answers filter the whole page (`site/js/filters.js`): each answer has a test on the groups of
`site/js/engines.js`.

## Start a run

`.github/workflows/nightly.yml` looks every evening (21:17 UTC) and starts one when js2 or test262 differ from the
published page; when only the official results do, it publishes the page again with them. It does nothing while a run is
still going, but looks again when a run that somebody started ends during the night. By hand, either of these:

- [Actions, "test262 results", Run workflow](https://github.com/js-runtimes/js-runtimes.github.io/actions/workflows/results.yml),
  with a commit or branch of loopdive/js2.
- Change `fork/run.json` on this branch and push. Node's own tests have a commit of their own in `fork/node/js2.json`, as js2's port of Node's modules still changes fast.

`every` picks the tests: 50 runs every 50th test (1,083 of 54,111), 1 runs all of them.

The organization has 60 machines for all workflows. Each kind of measurement takes at most its share (`max-parallel`), so that none
waits for the jobs of another. The shares follow the hours that a run takes, and 2 machines stay free for publishing and preparing:

| Workflow | Machines | Hours of all its jobs |
| --- | --- | --- |
| Node's own tests | 28 | about 350 when JS² changed |
| test262 results | 20 | 80 |
| other engines | 5 ("Run workflow" with `machines` takes more) | about 500 when all changed |
| real programs | 3 | 5 |
| npm packages | 2 | 4 |

"js2 on all tests" is started by hand and has no share: its 20 machines come on top, so start it when the others are done.

Each kind of measurement has one line, in the order the runs were asked for. No runtime goes ahead of another, also not by
a run for named engines.

A run also takes over the newest official results; between runs the figures of the page do not change. A change in
`site/` is published right away with the same results. A sample replaces the figures
of js2 until the next run. Only full runs of js2 enter the history chart.

`fork/timeline.mjs` adds to `view/timeline.json` what changed on the page with each publishing, with the versions. The chart plays it.
It goes from one publishing to the next as the artifact `timeline`. If it is lost, `timeline.yml` builds it again from the results that
are kept for 90 days. That asks GitHub about 180 times for each moment, and all workflows together have 1,000 requests an hour, so
five moments at a time.

## Run it on your own computer

macOS (Apple silicon) or Linux (x64), Node 25.5 or newer, pnpm, `unzip`, `jq`, and
a recent `tcc` (Porffor's test262.fyi setup calls it; Ubuntu's is too old, build it from
<https://github.com/TinyCC/tinycc>). In a clone of this branch:

```sh
mkdir -p .test262-fyi parts
git clone --depth 1 -b gh-pages https://github.com/test262-fyi/data .test262-fyi/official
git clone https://github.com/tc39/test262 .test262-fyi/test262
git -C .test262-fyi/test262 checkout "$(jq -r .test262.revision .test262-fyi/official/meta.json)"

# js2 from the commit that is checked out in your clone of loopdive/js2
(cd ../js2 && pnpm install --frozen-lockfile && node scripts/build-js2-executable.mjs "$OLDPWD/.test262-fyi/js2")
bash fork/build-js2-host.sh ../js2
cp .test262-fyi/runtime.js engines/js2/runtime.js
(cd .test262-fyi && node --test ../fork/js2-host.test.mjs)

for engine in v8 porffor js2; do
  node fork/run-part.mjs $engine 500
  mkdir -p parts/$engine && mv .test262-fyi/results/$engine.json parts/$engine/
done

GITHUB_TOKEN=$(gh auth token) node fork/publish.mjs parts 500 '{}'
python3 -m http.server -d .test262-fyi/page 8262   # then open http://localhost:8262
```

This runs every 500th test, 109 in all. All tests take js2 about 41 hours on four cores.

## Where the page comes from

`site/` is new code in the style of [wasm.fyi](https://wasm.fyi). `fork/build-data.mjs` turns the official results
and ours into the files the page reads.

The page opens with all runtimes. The answers to its questions and the runtimes switched off are part of the address, such
as `?target=wasm&hide=jz`, and `#limits` opens that part of the page. The groups of an engine are in `site/js/engines.js`
and follow what its project says about itself; a new engine needs an entry there. "Of V8" is the share of the tests that V8 passes that an engine passes too, counted only
over the tests that the engine ran.
