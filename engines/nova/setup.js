// Only on this branch: the command of the latest release, not of the newest commit. Nova releases its library alone, whose
// package names the commit that it was made from.
import fromSource, { step } from '../../fork/from-source.mjs';
import { $ } from '../../util.js';

const fromPackage = (version, file) => `curl -fsSL https://static.crates.io/crates/nova_vm/nova_vm-${version}.crate | tar -xzO nova_vm-${version}/${file}`;
const refOf = version => $(`${fromPackage(version, '.cargo_vcs_info.json')} | jq -r .git.sha1`).trim();
const build = fromSource('nova', 'trynova/nova', (source, folder) => {
  // the package also has the versions of the dependencies at that time, newer ones don't fit
  step(folder, `cd ${source} && ${fromPackage(process.env.ENGINE_VERSION, 'Cargo.lock')} > Cargo.lock && cargo build --release -p nova_cli`);
  $(`mv ${source}/target/release/nova_cli ${folder}/nova && rm -rf ${source}`);
}, { refOf });

export default async () => {
  const about = await build();
  $('ln -sf tools/nova/nova nova');
  return about;
};
