// Only on this branch: the command of the latest release, not of the newest commit. Nova releases its library alone, whose
// package names the commit that it was made from.
import fromSource, { step } from '../../fork/from-source.mjs';
import { $ } from '../../util.js';

const refOf = version => $(`curl -fsSL https://static.crates.io/crates/nova_vm/nova_vm-${version}.crate | tar -xzO nova_vm-${version}/.cargo_vcs_info.json | jq -r .git.sha1`).trim();
const build = fromSource('nova', 'trynova/nova', (source, folder) => {
  step(folder, `cd ${source} && cargo build --release -p nova_cli`);
  $(`mv ${source}/target/release/nova_cli ${folder}/nova && rm -rf ${source}`);
}, { refOf });

export default async () => {
  const about = await build();
  $('ln -sf tools/nova/nova nova');
  return about;
};
