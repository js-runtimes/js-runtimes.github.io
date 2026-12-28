import npmEngine from '../../fork/npm-engine.mjs';

// the package that holds the program itself: `node` only downloads it
export default npmEngine('node', 'node-linux-x64');
