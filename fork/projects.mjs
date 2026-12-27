// What GitHub, Codeberg, npm and ecosyste.ms know about the projects behind the engines: node fork/projects.mjs <projects.json>
// The page asks GitHub again while it is open (site/js/projects.js). Needs GH_TOKEN. A value that a site does not give
// is left out, so that the page is published in any case.
import { writeFileSync } from 'node:fs';
import { projects } from '../site/js/engines.js';

const ask = async (url, headers = {}) => {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
};
const json = async (...question) => (await ask(...question)).json();
const authorized = { Authorization: `Bearer ${process.env.GH_TOKEN}` };
const github = path => json(`https://api.github.com/repos/${path}`, authorized);

/** The newest and the first commit of a list with one commit on each page. */
const commits = async (url, headers) => {
  const response = await ask(url, headers);
  const [ newest ] = await response.json();
  const last = /<([^>]+)>; rel="last"/.exec(response.headers.get('link'))?.[1];
  const [ first ] = last ? await json(last, headers).catch(({ message }) => (console.log(`::warning::${message}`), [])) : [ newest ];
  const firstCommitAt = first?.commit.author.date;
  // Firefox's first commit has the date 0
  return { commitAt: newest.commit.committer.date, ...(Date.parse(firstCommitAt) > 0 && { firstCommitAt }) };
};

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let lastAsked = Promise.resolve(), refused = false;
/** The counts of who depends on a package. The site answers 429 to many questions at once, so that they go one by one,
 * and none more once it keeps refusing. */
const dependents = npm => lastAsked = lastAsked.catch(() => {}).then(async () => {
  for (let tries = 3; !refused; tries--) {
    await wait(1500);
    try {
      const { dependent_packages_count: dependentPackages, dependent_repos_count: dependentProjects } = await json(`https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages/${encodeURIComponent(npm)}`);
      return { dependentPackages, dependentProjects };
    } catch (error) {
      if (!error.message.endsWith(': 429')) throw error;
      refused = tries === 1;
      if (refused) throw error;
      await wait(15_000);
    }
  }
});

/** Many projects have no releases, only tags or not even these. */
const latestRelease = repository => github(`${repository}/releases/latest`).then(({ tag_name: version }) => ({ version }), () => ({}));

const about = async ({ github: repository, codeberg, npm }) => {
  const parts = await Promise.allSettled([
    repository && github(repository).then(({ stargazers_count: stars, pushed_at: pushedAt }) => ({ stars, pushedAt })),
    repository && commits(`https://api.github.com/repos/${repository}/commits?per_page=1`, authorized),
    codeberg && commits(`https://codeberg.org/api/v1/repos/${codeberg}/commits?limit=1&stat=false&files=false`),
    npm && json(`https://registry.npmjs.org/${encodeURIComponent(npm)}/latest`).then(({ version }) => ({ version })),
    !npm && repository && latestRelease(repository),
    npm && dependents(npm),
    npm && json(`https://api.npmjs.org/downloads/point/last-week/${npm}`).then(({ downloads }) => ({ downloads })),
  ]);
  for (const { reason } of parts) if (reason) console.log(`::warning::${reason.message}`);
  return Object.assign({}, ...parts.map(({ value }) => value));
};

const engines = Object.fromEntries(await Promise.all(Object.entries(projects).map(async ([ id, project ]) => [ id, await about(project) ])));
writeFileSync(process.argv[2], JSON.stringify({ generatedAt: Date.now(), engines }));
console.log(engines);
