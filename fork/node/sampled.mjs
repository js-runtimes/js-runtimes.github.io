/** Engines that take so long for each test that they run only every so many, until they are faster. */
const SAMPLED = { js2_native: 5 }; // most tests reach the limit of ten minutes for compiling

/** Every how many tests the engine takes one, where the others take every `every`-th. */
export const everyOf = (engine, every = 1) => every * (SAMPLED[engine] ?? 1);
/** How many of the tests that count the engine runs. */
export const testsFor = (engine, tests) => Math.floor(tests / everyOf(engine));
