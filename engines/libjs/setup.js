import fs from 'node:fs';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { $ } from '../../util.js';
import platform from '../platform.js';

export default async () => {
  const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const api = async path => (await fetch(`https://api.github.com/repos/LadybirdBrowser/ladybird/${path}`, { headers })).json();

  // Only on this branch: what Ladybird's own workflows built of the commit of the release in ENGINE_VERSION, not of the newest one
  const version = process.env.ENGINE_VERSION, { sha } = await api(`commits/${version}`);
  const { workflow_runs: runs } = await api(`actions/runs?head_sha=${sha}&per_page=100`);
  const artifacts = (await Promise.all(runs.map(({ id }) => api(`actions/runs/${id}/artifacts?name=${platform.libjs}`)))).flatMap(x => x.artifacts);
  if (!artifacts.length) {
    const all = await Promise.all(runs.map(async ({ id, name }) => `${name}: ${(await api(`actions/runs/${id}/artifacts?per_page=100`)).artifacts.map(x => x.name).join(' ')}`));
    const { assets = [] } = await api(`releases/tags/${version}`);
    throw new Error(`Ladybird ${version} (${sha}) has no ${platform.libjs}\n${all.join('\n')}\nrelease: ${assets.map(x => x.name).join(' ')}`);
  }
  const [ artifact ] = artifacts;

  const { body } = await fetch(artifact.archive_download_url, { headers });
  await finished(Readable.fromWeb(body).pipe(fs.createWriteStream('libjs.zip')));

  fs.rmSync('_libjs', { recursive: true, force: true });
  $(`unzip -oq libjs.zip -d _libjs`);
  fs.rmSync('libjs.zip', { force: true });
  $(`tar -xf _libjs/${platform.libjs}.tar.gz -C _libjs`);
  $(`rm _libjs/${platform.libjs}.tar.gz`);
  // Only on this branch: its ICU data is no longer where test262.fyi's setup looks for it, so everything stays together
  console.log($('find _libjs -not -name "*.h" | head -100'));
  $('ln -sfn _libjs/bin/js libjs');

  return { version };
};
