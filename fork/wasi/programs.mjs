// What a program can ask of its system through WASI: a file in the folder programs for each. An entry says what the program is
// `given` (args, input, or a file in its folder), and tests outside what the program can't see itself: `right` gets the `output`
// before the result, the `errors`, the exit `code`, the `time` when it started and ended, and the function `file`, which reads
// one that it left. `again` gives the same for a second run to compare with.
const given = { 'given.txt': 'given \u00fc\n' };

export const programs = {
  arguments: { args: [ 'one', 'two words', 'drei \u00fc' ] },
  environment: { env: { GREETING: 'hello w\u00f6rld' } },
  input: { input: 'line 1\nZeile \u00fc\n' },
  output: { right: ({ output }) => output === 'first line\nGr\u00fc\u00dfe \u4e16\u754c \u{1f30d}\n\nlast line\n' },
  errors: { right: ({ output, errors }) => output === '' && errors === 'a warning\n' },
  'exit-code': { code: 1, right: ({ all }) => !all.includes('goes on') },
  clock: { right: ({ output, time: [ start, end ] }) => { const now = Number(/^time (\d+)/.exec(output)?.[1]); return now >= start - 1 && now <= end + 1; } },
  stopwatch: {},
  sleep: {},
  random: { twice: true, right: ({ output }, again) => output !== again.output },
  'read-file': { files: given },
  'read-part': { files: given },
  'file-size': { files: given },
  'missing-file': { files: given },
  'write-file': { right: ({ file }) => file('written.txt') === 'written \u00fc\n' },
  append: { right: ({ file }) => file('written.txt') === 'written \u00fc\n' },
  folders: { files: given },
  rename: { files: given, right: ({ file }) => file('renamed.txt') === given['given.txt'] && file('given.txt') === undefined },
  delete: { files: given, right: ({ file }) => file('given.txt') === undefined },
};
/** The same for the programs that are timed. */
export const timed = {
  'speed-output': { right: ({ output }) => output.length === 2488890 && output.endsWith('line 99999 of the output\n') },
  'speed-input': { input: new Uint8Array(16 << 20).fill(7) },
  'speed-large-file': {},
  'speed-small-files': {},
};
