# Moves this shell into a control group of its own and gives it a second one for the tests, see run-tests.mjs. To be sourced.
fyi=/sys/fs/cgroup/fyi
sudo mkdir -p $fyi/self $fyi/tests
echo '+pids +memory' | sudo tee /sys/fs/cgroup/cgroup.subtree_control $fyi/cgroup.subtree_control $fyi/tests/cgroup.subtree_control > /dev/null
# the machine has 16 GB, and the rest of it has to go on
echo 13G | sudo tee $fyi/tests/memory.max > /dev/null
echo 0 | sudo tee $fyi/tests/memory.swap.max > /dev/null
sudo chown -R "$(id -u)" $fyi
echo $$ | sudo tee $fyi/self/cgroup.procs > /dev/null
export FYI_CGROUP=$fyi/tests
