import { existsSync, mkdirSync } from 'node:fs';
import { $ } from '../../util.js';
import porffor from '../porffor/setup.js';

const SDK = '27.0';

/** Porffor and the WASI SDK, whose clang turns the C that Porffor writes into WebAssembly. */
export default async () => {
  const { version } = await porffor();
  if (!existsSync('wasi-sdk')) {
    mkdirSync('wasi-sdk');
    const arch = { x64: 'x86_64', arm64: 'arm64' }[process.arch], os = { linux: 'linux', darwin: 'macos' }[process.platform];
    $(`curl -fsSL https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-${parseInt(SDK)}/wasi-sdk-${SDK}-${arch}-${os}.tar.gz | tar -xz --strip-components=1 -C wasi-sdk`);
  }
  return { version };
};
