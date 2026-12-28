#!/bin/zsh
# Double-click in Finder. Reuse the current Studio when it is already open.
set -eu
unsetopt BG_NICE
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:${PATH}"
studio_url=http://127.0.0.1:4180/
studio_running() {
  /usr/bin/curl --noproxy '*' --silent --fail --max-time 2 "$studio_url" | /usr/bin/grep -Fq 'name="publisher-token"'
}
if studio_running; then
  /usr/bin/open "$studio_url"
  exit 0
fi
if ! command -v node >/dev/null || ! command -v pnpm >/dev/null; then
  print '请先安装 Node.js 24 和 pnpm。'
  exit 1
fi
[[ -d node_modules/gray-matter ]] || pnpm install --frozen-lockfile
[[ -d tools/publisher/node_modules/sharp ]] || pnpm content:install
node tools/publisher/server.mjs &
studio_pid=$!
trap 'kill "$studio_pid" 2>/dev/null || true' EXIT
for attempt in {1..60}; do
  if ! kill -0 "$studio_pid" 2>/dev/null; then
    print '发布台未能启动，请检查端口 4180 和上方提示。'
    exit 1
  fi
  if studio_running; then
    /usr/bin/open "$studio_url"
    print '浏览器已打开。本机版使用期间请保留此窗口，退出请按 Control + C。'
    wait "$studio_pid"
    exit 0
  fi
  sleep 0.2
done
print '启动超时，请检查上方提示。'
exit 1
