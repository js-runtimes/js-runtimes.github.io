# Moves this shell into a control group of Linux with less memory than the machine has. A program that needs more is ended
# there, and counts as failed. Without this the whole machine stops and takes all results with it. To be sourced.
group=/sys/fs/cgroup/fyi-memory
sudo mkdir -p $group
echo 14G | sudo tee $group/memory.max > /dev/null
echo 0 | sudo tee $group/memory.swap.max > /dev/null
echo $$ | sudo tee $group/cgroup.procs > /dev/null
