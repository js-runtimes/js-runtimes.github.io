import fs from 'node:fs';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { $ } from '../../util.js';
import platform from '../platform.js';

export default async () => {
  // Only on this branch: the release in ENGINE_VERSION, not the nightly build
  const version = process.env.ENGINE_VERSION;
  const { body } = await fetch(`https://github.com/boa-dev/boa/releases/download/v${version}/${platform.boa}`);
  await finished(Readable.fromWeb(body).pipe(fs.createWriteStream('boa')));

  $('chmod +x boa');

  return { version };
};
