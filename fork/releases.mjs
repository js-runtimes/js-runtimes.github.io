// The latest releases of engines that offer no list of them in a form that fork/engine-versions.sh reads.
//   node fork/releases.mjs <engine>    prints the version
const text = async url => {
  const response = await fetch(url, { headers: { 'User-Agent': 'js-runtimes' } }); // crates.io refuses a question without one
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
};
const json = async url => JSON.parse(await text(url));

const releases = {
  /** V8 has no releases of its own. Its version for users is the one in Chrome's stable channel. */
  v8: async () => {
    const { versions } = await json('https://versionhistory.googleapis.com/v1/chrome/platforms/linux/channels/stable/versions?pageSize=1');
    return (await json(`https://chromiumdash.appspot.com/fetch_version?version=${versions[0].version}`)).v8_version;
  },
  /** SpiderMonkey comes out with Firefox. */
  sm: async () => (await json('https://product-details.mozilla.org/1.0/firefox_versions.json')).LATEST_FIREFOX_VERSION,
  /** The version of WebKit that Linux distributions get. */
  jsc: async () => (await text('https://webkitgtk.org/releases/')).match(/LATEST-STABLE-([\d.]*\d)/)[1],
  /** Its command is not released, only the library. */
  nova: async () => (await json('https://crates.io/api/v1/crates/nova_vm')).crate.max_stable_version,
  kiesel: async () => (await json('https://codeberg.org/api/v1/repos/kiesel-js/kiesel/releases/latest')).tag_name,
  qjs: async () => (await text('https://bellard.org/quickjs/')).match(/quickjs-(\d{4}-\d\d-\d\d)\.tar\.xz/)[1]
};

/** The version to install: the one in ENGINE_VERSION, or the latest release. */
export const versionToInstall = async engine => process.env.ENGINE_VERSION || releases[engine]();

if (process.argv[1] === import.meta.filename) console.log(await releases[process.argv[2]]());
