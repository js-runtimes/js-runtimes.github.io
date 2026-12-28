import fs from 'node:fs';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { $ } from '../../util.js';
import { versionToInstall } from '../../fork/releases.mjs';
import platform from '../platform.js';

export default async () => {
  // Only on this branch: the shell of the latest Firefox, not of the newest build
  const version = await versionToInstall('sm');
  const { body } = await fetch(`https://ftp.mozilla.org/pub/firefox/releases/${version}/jsshell/${platform.sm}`);
  await finished(Readable.fromWeb(body).pipe(fs.createWriteStream('sm.zip')));

  $(`unzip -oq sm.zip -d sm`);
  fs.rmSync('sm.zip');

  return { version };
};
