// Runs a test as a script, whose variables are global: Bun itself takes every file as a module.
(0, eval)(require('node:fs').readFileSync(process.argv[2], 'utf8'));
