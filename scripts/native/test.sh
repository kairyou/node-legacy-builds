#!/usr/bin/env bash
# 在旧系统的容器里加载并实跑编好的模块 (由 prebuild.yml 调用)
set -euo pipefail

cd /repo/work
ldd --version | head -1

# 先测 Node: 系统里什么都没装, 能跑说明不缺额外的库
node/bin/node ../scripts/native/test.cjs "$PWD/modules/node-better-sqlite3"

echo "安装 Electron 依赖的系统库"
if command -v apt-get > /dev/null; then
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -qqy libgtk-3-0 libnss3 libasound2 libgbm1 libxss1 > /dev/null
else
  dnf install -qy gtk3 nss alsa-lib mesa-libgbm libXScrnSaver
fi
export ELECTRON_RUN_AS_NODE=1
electron/electron ../scripts/native/test.cjs "$PWD/modules/electron-better-sqlite3" "$PWD/modules/electron-node-pty-prebuilt-multiarch"
