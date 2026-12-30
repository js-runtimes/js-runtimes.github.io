// One process must finish both calls. Never use a later process as the warm call.
export const sample = ({ stdout, start, memory }, expected) => {
  const lines = stdout.split(/\r?\n/).filter(line => /^(result|times) /.test(line));
  const read = offset => {
    const answer = /^result (.+)$/.exec(lines[offset])?.[1];
    const times = /^times (\d+) (\d+) (\d+)$/.exec(lines[offset + 1])?.slice(1).map(Number);
    if (!answer || !times?.every(Number.isSafeInteger)) return;
    const [ begin, ready, end ] = times;
    if (begin <= ready && ready <= end) return { answer, begin, ready, end };
  };
  const cold = read(0), warm = read(2);
  if (lines.length !== 4 || !cold || !warm || cold.end > warm.begin || warm.begin !== warm.ready) {
    return { status: 'fails', reason: 'Missing or invalid cold and warm timings' };
  }
  // V8 sets the reference on its first call. Its repeat must agree too.
  expected ??= cold.answer;
  for (const [ phase, { answer } ] of [ [ 'Cold', cold ], [ 'Warm', warm ] ]) {
    if (answer !== expected) return { status: 'wrong result', reason: `${phase}: ${answer} instead of ${expected}` };
  }
  return {
    answer: expected,
    start: Math.max(0, cold.begin - start), load: cold.ready - cold.begin,
    work: cold.end - cold.ready, warm: warm.end - warm.begin, memory,
  };
};
