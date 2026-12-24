# node-legacy-builds

给老系统用的 Node 24 和原生模块, 用 GitHub Actions 编译. 都不是官方版本.

## 包列表

都在 [Releases](../../releases) 下载. `prebuild-<序号>` 里的 `prebuild.zip` 是整包, 包含下面全部文件; `v<版本>-win7.<序号>` 只有 Win7 版的 `node.exe`.

| 包 | 版本 | 平台 | 系统要求 | 来源 |
|---|---|---|---|---|
| Node | 24.24.0 | win32-x64 | Windows 7 SP1 | 本仓库打补丁编译 |
| Node | 24.24.0 | linux-x64 | glibc 2.17 | 原样取自 [unofficial-builds](https://unofficial-builds.nodejs.org) 的 `linux-x64-glibc-217` |
| Node | 24.24.0 | linux-arm64 | glibc 2.28 | 原样取自 [nodejs.org](https://nodejs.org) |
| better-sqlite3, 给 Node 24 用 (`node-v137`) | 12.11.1 | linux-x64 | glibc 2.14 | 本仓库编译 |
| better-sqlite3, 给 Node 24 用 (`node-v137`) | 12.11.1 | linux-arm64 | glibc 2.28 | 本仓库编译 |
| better-sqlite3, 给 Electron 22 用 (`electron-v110`) | 9.6.0 | linux-x64 | glibc 2.14 | 本仓库编译 |
| better-sqlite3, 给 Electron 22 用 (`electron-v110`) | 9.6.0 | linux-arm64 | glibc 2.28 | 本仓库编译, 官方没有 |
| @homebridge/node-pty-prebuilt-multiarch, 给 Electron 22 用 (`electron-v110`) | 0.11.14 | linux-x64 | glibc 2.2.5 | 本仓库编译 |
| @homebridge/node-pty-prebuilt-multiarch, 给 Electron 22 用 (`electron-v110`) | 0.11.14 | linux-arm64 | glibc 2.28 | 本仓库编译 |

系统要求是最低版本, 更高版本的系统也能用. 参考: Ubuntu 18 是 glibc 2.27, 麒麟 V10 是 2.28. 原生模块的官方包最高要求 glibc 2.29.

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

## 整包

在 Actions 里手动运行 `prebuild`, 约 10 分钟, 编译 Linux 原生模块, 和三个平台的 Node 一起打成 `prebuild.zip` 发布到 Releases. 解开后的目录可以直接放到文件服务器上:

```
prebuild/
├── better-sqlite3/<node-v137 | electron-v110>/<linux-x64 | linux-arm64>/better_sqlite3.node
├── node-pty-prebuilt-multiarch/v0.11.14/node-pty-prebuilt-multiarch-v0.11.14-electron-v110-<平台>.tar.gz
├── node/v24.24.0/<win32-x64/node.exe | linux-x64/node | linux-arm64/node>
└── SHA256SUMS
```

x64 超过 glibc 2.27, arm64 超过 2.28 会直接失败. 编完在 Ubuntu 18 (x64) 和 AlmaLinux 8 (arm64) 容器里用真正的 Node 和 Electron 实跑, 通过才发布.

加包或升级版本: 改 `scripts/native/build.sh`, 在 `scripts/native/test.cjs` 里加对应的测试, 再更新上面的列表.
