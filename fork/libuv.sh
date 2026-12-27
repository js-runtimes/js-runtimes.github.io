#!/usr/bin/env bash
# Installs libuv, which Porffor builds servers, child processes and threads with. Ubuntu's is too old for it.
set -euo pipefail

version=v1.53.0
folder=$(mktemp -d)
curl -fsSL "https://github.com/libuv/libuv/archive/refs/tags/$version.tar.gz" | tar -xz --strip-components=1 -C "$folder"
cmake -S "$folder" -B "$folder/build" -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTING=OFF > /dev/null
cmake --build "$folder/build" -j4 > /dev/null
sudo cmake --install "$folder/build" > /dev/null
sudo ldconfig
echo "libuv $(pkg-config --modversion libuv)"
