#!/usr/bin/env bash
# 在旧版 glibc 的容器里编 Linux 原生模块 (由 prebuild.yml 调用), 产物放 work/dist
# 用法: build.sh <x64 | arm64>
set -euo pipefail

ARCH=$1
WORK=/repo/work
DIST="$WORK/dist"

export PATH="$WORK/node/bin:$PATH" HOME=/tmp
export PYTHON=/opt/python/cp312-cp312/bin/python
gcc --version | head -1
node --version

# 编一个模块: <包名> <版本> <node | electron>; 目录留在 work/modules/<运行时>-<包名>, 供 test.sh 加载
build() {
  local dir="$WORK/modules/$3-${1##*/}"
  local target=("--target=$NODE_VERSION" --dist-url=https://nodejs.org/dist)
  # Electron 的 V8 编译选项和 Node 不同, 必须用它自己的头文件
  [[ $3 == electron ]] && target=("--target=$ELECTRON_VERSION" --runtime=electron --dist-url=https://artifacts.electronjs.org/headers/dist)
  mkdir -p "$dir"
  npm install --prefix "$dir" --ignore-scripts --no-audit --no-fund "$1@$2"
  cd "$dir/node_modules/$1"
  rm -rf build prebuilds
  npx --yes node-gyp@11 rebuild --release --arch="$ARCH" --jobs=max "${target[@]}"
  strip --strip-unneeded build/Release/*.node
}

# better-sqlite3 只有 9.6.0 及更早的版本支持 Electron 22
build better-sqlite3 12.11.1 node
install -D build/Release/better_sqlite3.node "$DIST/better-sqlite3/node-v137/linux-$ARCH/better_sqlite3.node"

build better-sqlite3 9.6.0 electron
install -D build/Release/better_sqlite3.node "$DIST/better-sqlite3/electron-v110/linux-$ARCH/better_sqlite3.node"

build @homebridge/node-pty-prebuilt-multiarch 0.11.14 electron
mkdir -p "$DIST/node-pty-prebuilt-multiarch/v0.11.14"
tar --mtime=@0 --owner=0 --group=0 -c build/Release/pty.node | gzip -n \
  > "$DIST/node-pty-prebuilt-multiarch/v0.11.14/node-pty-prebuilt-multiarch-v0.11.14-electron-v110-linux-$ARCH.tar.gz"

install -D "$WORK/node/bin/node" "$DIST/node/v$NODE_VERSION/linux-$ARCH/node"
chmod -R a+rwX "$WORK"
