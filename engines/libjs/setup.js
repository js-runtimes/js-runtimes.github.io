import fs from 'node:fs';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { $ } from '../../util.js';
import platform from '../platform.js';

export default async () => {
  const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const api = async path => (await fetch(`https://api.github.com/repos/LadybirdBrowser/ladybird/${path}`, { headers })).json();

  // Only on this branch: not the newest build of Ladybird. Its releases don't have the command and nobody builds it for them, so this
  // is the build of the main branch that is closest to where the release in ENGINE_VERSION branched off, and the version names its commit.
  const { merge_base_commit: { commit } } = await api(`compare/master...${process.env.ENGINE_VERSION}`);
  const distance = ({ created_at }) => Math.abs(Date.parse(created_at) - Date.parse(commit.committer.date));
  const builds = [];
  for (let page = 1, more = true; more; page++) {
    const { artifacts = [] } = await api(`actions/artifacts?name=${platform.libjs}&per_page=100&page=${page}`);
    builds.push(...artifacts.filter(x => !x.expired));
    more = artifacts.length === 100 && Date.parse(artifacts.at(-1).created_at) > Date.parse(commit.committer.date);
  }
  const [ artifact ] = builds.sort((a, b) => distance(a) - distance(b));
  if (!artifact) throw new Error(`no ${platform.libjs} among the builds of Ladybird`);
  console.log(`Ladybird ${process.env.ENGINE_VERSION} branched off ${commit.committer.date}, this build is of ${artifact.created_at}`);
  const version = `${process.env.ENGINE_VERSION} (${artifact.workflow_run.head_sha.slice(0, 7)})`;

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
