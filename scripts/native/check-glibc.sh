#!/usr/bin/env bash
# 检查文件要求的 glibc / libstdc++ 不高于目标系统
# 用法: check-glibc.sh <glibc 上限> <文件>...
set -euo pipefail

LIMIT=$1
# 麒麟 V10 的 libstdc++ 来自 gcc 7
CXX_LIMIT=3.4.24
shift

highest() {
  readelf --dyn-syms -W "$2" | grep -oP "@$1_\K[0-9.]+" | sort -uV | tail -1 || true
}
not_above() {
  [[ $(printf '%s\n' "$1" "$2" | sort -V | tail -1) == "$2" ]]
}

failed=0
for file in "$@"; do
  glibc=$(highest GLIBC "$file")
  cxx=$(highest GLIBCXX "$file")
  echo "$file: glibc ${glibc:-无}, libstdc++ ${cxx:-无}"
  [[ -n $glibc ]] && not_above "$glibc" "$LIMIT" && not_above "${cxx:-0}" "$CXX_LIMIT" || failed=1
done
((failed == 0)) || { echo "超过上限: glibc $LIMIT, libstdc++ $CXX_LIMIT"; exit 1; }
