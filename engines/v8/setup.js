import fs from 'node:fs';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { $ } from '../../util.js';
import { versionToInstall } from '../../fork/releases.mjs';
import platform from '../platform.js';

export default async () => {
  // Only on this branch: the version in Chrome's stable channel, not the newest build
  const version = await versionToInstall('v8');
  const { body } = await fetch(`https://storage.googleapis.com/chromium-v8/official/${version.split('.', 2).join('.')}/${platform.v8}-${version}.zip`);
  await finished(Readable.fromWeb(body).pipe(fs.createWriteStream('v8.zip')));

  $(`unzip -oq v8.zip -d v8`);
  fs.rmSync('v8.zip');

  return { version };
};
