#!/usr/bin/env bash
# NovaChat 部署脚本（服务器直接用 Node.js 运行，不用 Docker）
# 适配 ~1GB 内存的小服务器。用法： bash deploy.sh
set -e

echo "==> [1/5] 检查 Node 版本"
node -v || { echo "未安装 Node.js，请先安装 Node 20+"; exit 1; }

echo "==> [2/5] 安装依赖 (npm ci)"
# 限制构建/安装阶段堆内存，避免 1GB 机器 OOM
export NODE_OPTIONS=--max-old-space-size=768
export NEXT_TELEMETRY_DISABLED=1
npm ci || npm install

echo "==> [3/5] 构建 (next build + 拷贝 standalone 资源)"
npm run build

echo "==> [4/5] 启动 / 重启 (PM2)"
if ! command -v pm2 >/dev/null 2>&1; then
  echo "    未检测到 pm2，正在全局安装..."
  npm install -g pm2
fi
pm2 startOrReload ecosystem.config.js
pm2 save

echo "==> [5/5] 完成"
pm2 status novachat || true
echo ""
echo "访问: http://<服务器IP>:3000"
echo "如需开机自启: 运行一次 'pm2 startup' 并按提示执行输出的命令。"
