import { existsSync, mkdirSync } from 'node:fs';
import { $ } from '../../util.js';
import porffor from '../porffor/setup.js';

const SDK = '27.0', ADA = '4.0.0';

/** Porffor, the WASI SDK, whose clang turns the C that Porffor writes into WebAssembly, and Ada, which that C uses for `URL`. */
export default async () => {
  const { version } = await porffor();
  if (!existsSync('wasi-sdk')) {
    mkdirSync('wasi-sdk');
    const arch = { x64: 'x86_64', arm64: 'arm64' }[process.arch], os = { linux: 'linux', darwin: 'macos' }[process.platform];
    $(`curl -fsSL https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-${parseInt(SDK)}/wasi-sdk-${SDK}-${arch}-${os}.tar.gz | tar -xz --strip-components=1 -C wasi-sdk`);
  }
  if (!existsSync('ada/libada.a')) {
    mkdirSync('ada', { recursive: true });
    $(`cd ada && curl -fsSLO https://github.com/ada-url/ada/releases/download/v${ADA}/singleheader.zip && unzip -oq singleheader.zip`);
    $('wasi-sdk/bin/clang++ --target=wasm32-wasip1 -std=c++20 -O2 -w -fno-exceptions -c ada/ada.cpp -o ada/ada.o');
    $('wasi-sdk/bin/llvm-ar rcs ada/libada.a ada/ada.o');
  }
  return { version };
};
