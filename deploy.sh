#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
APP_NAME="whatsapp-frontend"
DEPLOY_DIR="${DEPLOY_DIR:-/opt/$APP_NAME}"
USE_NGINX=false
NPM_BIN=""
NODE_BIN=""

# 优先加载生产环境配置，PORT 可在前端 .env.production 中覆盖默认端口。
if [[ -f "$SCRIPT_DIR/.env.production" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/.env.production"
  set +a
elif [[ -f "$SCRIPT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/.env"
  set +a
fi
PORT="${PORT:-3000}"
BACKEND_URL="${BACKEND_URL:-http://127.0.0.1:8090}"

info() { printf '\033[36m%s\033[0m\n' "$*"; }
ok() { printf '\033[32m%s\033[0m\n' "$*"; }
warn() { printf '\033[33m%s\033[0m\n' "$*" >&2; }
die() { printf '\033[31m错误：%s\033[0m\n' "$*" >&2; exit 1; }

check_requirements() {
  command -v git >/dev/null 2>&1 || die "未找到 Git。"
  command -v node >/dev/null 2>&1 || die "未找到 Node.js。"
  command -v npm >/dev/null 2>&1 || die "未找到 npm。"
  NODE_BIN="$(command -v node)"
  NPM_BIN="$(command -v npm)"
  export PATH="$(dirname "$NODE_BIN"):$PATH"
}

install_global_package() {
  local package="$1"
  local npm_prefix
  npm_prefix="$("$NPM_BIN" config get prefix)"
  if [[ -w "$npm_prefix" ]]; then
    "$NPM_BIN" install -g "$package" --registry=https://registry.npmmirror.com
  else
    sudo env "PATH=$(dirname "$NODE_BIN"):$PATH" "$NPM_BIN" install -g "$package" --registry=https://registry.npmmirror.com
  fi
}

run_pm2() {
  local pm2_bin
  pm2_bin="$(command -v pm2)" || die "未找到 PM2。"
  "$NODE_BIN" "$pm2_bin" "$@"
}

sync_code() {
  info "==> 拉取前端项目最新代码"
  local backup_dir pull_status file
  backup_dir="$(mktemp -d)"
  for file in .env .env.production; do
    if [[ -f "$SCRIPT_DIR/$file" ]]; then
      cp "$SCRIPT_DIR/$file" "$backup_dir/$(basename "$file")"
    fi
  done
  # 服务器旧版本可能仍将环境文件视为已跟踪文件，先恢复 Git 状态再拉取。
  git -C "$SCRIPT_DIR" checkout -- .env .env.production 2>/dev/null || true
  if git -C "$SCRIPT_DIR" pull --ff-only; then
    pull_status=0
  else
    pull_status=$?
  fi
  for file in .env .env.production; do
    if [[ -f "$backup_dir/$file" ]]; then
      cp "$backup_dir/$file" "$SCRIPT_DIR/$file"
    fi
  done
  rm -rf "$backup_dir"
  [[ "$pull_status" -eq 0 ]] || return "$pull_status"
  ok "前端项目代码同步完成。"
}

detect_server() {
  if command -v nginx >/dev/null 2>&1; then USE_NGINX=true; else USE_NGINX=false; fi
}

ensure_env() {
  if [[ ! -f "$SCRIPT_DIR/.env.production" ]]; then
    cat > "$SCRIPT_DIR/.env.production" <<EOF
VITE_API_BASE_URL=http://$(hostname -I | awk '{print $1}'):8090/api
EOF
    info "已创建默认 .env.production。"
  fi
}

configure_nginx() {
  sudo mkdir -p "$DEPLOY_DIR"
  sudo tee "/etc/nginx/sites-available/$APP_NAME" >/dev/null <<EOF
server {
    listen $PORT;
    server_name _;
    root $DEPLOY_DIR;
    index index.html;
    location /api/ {
        proxy_pass $BACKEND_URL/api/;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
    location / { try_files \$uri \$uri/ /index.html; }
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;
}
EOF
  sudo ln -sf "/etc/nginx/sites-available/$APP_NAME" "/etc/nginx/sites-enabled/$APP_NAME"
  sudo nginx -t
}

build_and_deploy() {
  check_requirements
  detect_server
  ensure_env
  info "==> 安装前端依赖并构建"
  npm install --registry=https://registry.npmmirror.com
  npm run build
  [[ -d "$SCRIPT_DIR/dist" ]] || die "构建失败，未找到 dist。"
  sudo mkdir -p "$DEPLOY_DIR"
  sudo find "$DEPLOY_DIR" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  sudo cp -r "$SCRIPT_DIR/dist/." "$DEPLOY_DIR/"
  if [[ "$USE_NGINX" == true ]]; then
    configure_nginx
    sudo systemctl restart nginx
    ok "前端已通过 Nginx 部署：http://localhost:$PORT"
  else
    die "未检测到 Nginx。当前前端使用同源 /api 代理，必须先安装 Nginx 才能隐藏后台真实地址。"
  fi
}

start_service() {
  detect_server
  if [[ "$USE_NGINX" == true ]]; then sudo systemctl start nginx; else run_pm2 start "$APP_NAME"; fi
  ok "前端服务已启动。"
}

stop_service() {
  detect_server
  if [[ "$USE_NGINX" == true ]]; then sudo systemctl stop nginx; else run_pm2 stop "$APP_NAME"; fi
  ok "前端服务已停止。"
}

restart_service() {
  detect_server
  if [[ "$USE_NGINX" == true ]]; then sudo systemctl restart nginx; else run_pm2 restart "$APP_NAME"; fi
  ok "前端服务已重启。"
}

status_service() {
  detect_server
  if [[ "$USE_NGINX" == true ]]; then sudo systemctl status nginx --no-pager || true; else run_pm2 status "$APP_NAME"; fi
}

logs_service() {
  detect_server
  if [[ "$USE_NGINX" == true ]]; then sudo tail -f /var/log/nginx/access.log; else run_pm2 logs "$APP_NAME"; fi
}

clean_service() {
  warn "将停止前端服务并删除 $DEPLOY_DIR 中的已部署静态文件。"
  read -r -p "确认继续？输入 yes：" answer
  [[ "$answer" == "yes" ]] || { echo "已取消。"; return 0; }
  stop_service || true
  sudo find "$DEPLOY_DIR" -mindepth 1 -maxdepth 1 -exec rm -rf {} + 2>/dev/null || true
  ok "前端部署文件已清理。"
}

menu() {
  while true; do
    cat <<'EOF'

WhatsApp 前端服务部署
  1) 部署/构建并启动
  2) 启动（不重新构建）
  3) 停止并删除服务
  4) 重启
  5) 重新构建并启动
  6) 查看状态
  7) 查看日志
  8) 清理部署文件
  9) 拉取当前项目代码
  0) 退出
EOF
    read -r -p "请选择 [0-9]：" choice
    case "$choice" in
      1) build_and_deploy ;;
      2) start_service ;;
      3) stop_service ;;
      4) restart_service ;;
      5) build_and_deploy ;;
      6) status_service ;;
      7) logs_service ;;
      8) clean_service ;;
      9) sync_code ;;
      0) return 0 ;;
      *) warn "无效选项，请重新输入。" ;;
    esac
  done
}

check_requirements
case "${1:-menu}" in
  menu) menu ;;
  deploy|up|rebuild) build_and_deploy ;;
  start) start_service ;;
  stop|down) stop_service ;;
  restart) restart_service ;;
  status|ps) status_service ;;
  logs) logs_service ;;
  clean) clean_service ;;
  sync|pull|update) sync_code ;;
  help|-h|--help)
    cat <<'EOF'
用法：./deploy.sh [选项]

选项：
  deploy|up|rebuild  安装依赖、构建并启动前端
  start              启动服务
  stop|down          停止服务
  restart            重启服务
  status|ps          查看服务状态
  logs               查看服务日志
  clean              清理已部署静态文件
  sync|pull|update   拉取当前项目最新代码
  menu               进入交互式菜单（默认）
EOF
    ;;
  *) die "未知选项：$1。执行 ./deploy.sh --help 查看用法。" ;;
esac
