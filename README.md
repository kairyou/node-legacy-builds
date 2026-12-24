# node-legacy-builds

给老系统用的 Node 24 和原生模块, 用 GitHub Actions 编译. 都不是官方版本.

| workflow | 产出 | 支持的系统 |
|---|---|---|
| `build` | `node.exe`, 发布到 Releases | Windows 7 SP1 x64 |
| `prebuild` | Linux 原生模块, 加上三个平台的 Node, 打成一个整包 | Ubuntu 18 (x64), 麒麟 V10 (x64 / arm64) |

## Win7 版 Node

在 Actions 里手动运行 `build`, 填 Node 版本, 约 40 分钟. 全部检查通过后发布到 Releases, 附 SHA-256 校验值.

编译机是 Windows Server 2022, 流程里的检查不能代替 Win7 实测. 在 Win7 上可以跑:

```bat
node.exe smoke.mjs
```

### 改了什么

都在 `patches/win7.patch`:

| 位置 | 改动 |
|---|---|
| `deps/uv/src/win/util.c` | 没有 `GetSystemTimePreciseAsFileTime` / `GetHostNameW` 时用旧函数 |
| `deps/v8/.../etw-provider-win.h` | 运行时查找 `EventSetInformation`, 不要求装 KB3080149 |
| `deps/v8/.../platform-win32.cc` | 系统不支持高精度定时器时用普通定时器 |
| `src/node_main.cc` | 最低系统版本改为 Windows 7 SP1 |

升级 Node 时补丁打不上会直接失败, 按新源码改补丁即可.

## Linux 原生模块

官方预编译包要求 glibc 2.29 以上, 在 Ubuntu 18 (2.27) 和麒麟 V10 (2.28) 上加载不了. 在 Actions 里手动运行 `prebuild`, 产物 `prebuild` 是一个目录, 解开就能放到文件服务器上:

```
better-sqlite3/node-v137/<linux-x64 | linux-arm64>/better_sqlite3.node       Node 24
better-sqlite3/electron-v110/<linux-x64 | linux-arm64>/better_sqlite3.node   Electron 22
node-pty-prebuilt-multiarch/v0.11.14/*.tar.gz                                Electron 22
node/v<版本>/<win32-x64/node.exe | linux-x64/node | linux-arm64/node>
SHA256SUMS
```

x64 兼容到 glibc 2.27, arm64 兼容到 2.28, 超过会直接失败. 编完在 Ubuntu 18 (x64) 和 AlmaLinux 8 (arm64) 容器里用真正的 Node 和 Electron 实跑.
