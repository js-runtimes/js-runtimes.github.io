// Runs a test as a script, whose variables are global: Node.js itself takes every file as a module.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { constants, runInThisContext } = require('node:vm');

const filename = resolve(process.argv[2]);
runInThisContext(readFileSync(filename, 'utf8'), { filename, importModuleDynamically: constants.USE_MAIN_CONTEXT_DEFAULT_LOADER });
