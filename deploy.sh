#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
ENV_FILE="$SCRIPT_DIR/.env"
if [[ -f "$SCRIPT_DIR/.env.production" ]]; then
  ENV_FILE="$SCRIPT_DIR/.env.production"
fi
COMPOSE=(docker compose --env-file "$ENV_FILE" -f docker-compose.yml)
IMAGE_REPO="frontend-frontend"
# 后台和前端各保留 9 个 before-* 备份，加上 2 个 latest，共 20 个业务镜像。
KEEP_BACKUPS=9

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ENV_FILE"
  set +a
fi

info() { printf '\033[36m%s\033[0m\n' "$*"; }
ok() { printf '\033[32m%s\033[0m\n' "$*"; }
warn() { printf '\033[33m%s\033[0m\n' "$*" >&2; }
die() { printf '\033[31m错误：%s\033[0m\n' "$*" >&2; exit 1; }

check_requirements() {
  command -v git >/dev/null 2>&1 || die "未找到 Git。"
  command -v docker >/dev/null 2>&1 || die "未找到 Docker，请先启动 Docker。"
  docker compose version >/dev/null 2>&1 || die "未找到 Docker Compose 插件。"
}

ensure_network() {
  local network="${DOCKER_NETWORK_NAME:-whatsapp-local}"
  if ! docker network inspect "$network" >/dev/null 2>&1; then
    info "==> 创建 Docker 网络：$network"
    docker network create "$network" >/dev/null
  fi
}

sync_code() {
  info "==> 拉取前端项目最新代码"
  local backup_dir pull_status file
  backup_dir="$(mktemp -d)"
  for file in .env .env.production; do
    if [[ -f "$SCRIPT_DIR/$file" ]]; then cp "$SCRIPT_DIR/$file" "$backup_dir/$(basename "$file")"; fi
  done
  git -C "$SCRIPT_DIR" checkout -- .env .env.production 2>/dev/null || true
  if git -C "$SCRIPT_DIR" pull --ff-only; then pull_status=0; else pull_status=$?; fi
  for file in .env .env.production; do
    if [[ -f "$backup_dir/$file" ]]; then cp "$backup_dir/$file" "$SCRIPT_DIR/$file"; fi
  done
  rm -rf "$backup_dir"
  [[ "$pull_status" -eq 0 ]] || return "$pull_status"
  ok "前端项目代码同步完成。"
}

backup_current_image() {
  local current_tag="${IMAGE_REPO}:latest" repoTags backup_tag
  if ! docker image inspect "$current_tag" >/dev/null 2>&1; then
    warn "未找到当前镜像 ${current_tag}，跳过部署前备份。"
    return 0
  fi
  repoTags="$(docker image inspect -f '{{range .RepoTags}}{{println .}}{{end}}' "$current_tag")"
  if grep -q "^${IMAGE_REPO}:before-" <<<"$repoTags"; then
    info "当前镜像已有备份标签，跳过备份。"
    return 0
  fi
  backup_tag="before-$(date +%Y%m%d-%H%M%S)"
  docker tag "$current_tag" "${IMAGE_REPO}:${backup_tag}"
  ok "已备份当前镜像：${IMAGE_REPO}:${backup_tag}"
}

prune_old_images() {
  local index=0 line tag
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    index=$((index + 1))
    if (( index <= KEEP_BACKUPS )); then
      continue
    fi
    tag="${line#*$'\t'}"
    if docker rmi "$tag" >/dev/null 2>&1; then
      info "已清理旧备份镜像：$tag"
    else
      warn "旧备份镜像清理失败（可能仍被容器占用）：$tag"
    fi
  done < <(docker images --format '{{.CreatedAt}}\t{{.Repository}}:{{.Tag}}' --filter "reference=${IMAGE_REPO}:before-*" | sort -r)
  ok "镜像备份清理完成，${IMAGE_REPO} 保留最近 ${KEEP_BACKUPS} 个 before-* 镜像。"
}

deploy() {
  info "==> 备份当前前端镜像"
  backup_current_image
  info "==> 构建并启动前端 Docker Nginx"
  ensure_network
  export VITE_BUILD_ID="$(date +%s)"
  "${COMPOSE[@]}" up -d --build
  prune_old_images
  ok "前端容器已启动：http://localhost:${FRONTEND_PORT:-80}"
  "${COMPOSE[@]}" ps
}

rebuild() {
  info "==> 备份当前前端镜像"
  backup_current_image
  info "==> 重新构建并强制重建前端容器"
  ensure_network
  export VITE_BUILD_ID="$(date +%s)"
  "${COMPOSE[@]}" up -d --build --force-recreate
  prune_old_images
  ok "前端容器已重新构建并启动：http://localhost:${FRONTEND_PORT:-80}"
  "${COMPOSE[@]}" ps
}

logs() {
  "${COMPOSE[@]}" logs -f --tail=200 frontend
}

clean() {
  warn "将停止并删除前端容器，数据卷不会受到影响。"
  read -r -p "确认继续？输入 yes：" answer
  [[ "$answer" == "yes" ]] || { echo "已取消。"; return 0; }
  "${COMPOSE[@]}" down --remove-orphans
  ok "前端容器已清理。"
}

menu() {
  while true; do
    cat <<'EOF'

WhatsApp 前端 Docker 部署
  1) 部署/构建并启动
  2) 启动（不重新构建）
  3) 停止并删除容器
  4) 重启
  5) 重新构建并启动
  6) 查看状态
  7) 查看日志
  8) 清理容器和网络
  9) 拉取当前项目代码
  0) 退出
EOF
    read -r -p "请选择 [0-9]：" choice
    case "$choice" in
      1) deploy ;;
      2) ensure_network; "${COMPOSE[@]}" up -d ;;
      3) "${COMPOSE[@]}" down ;;
      4) "${COMPOSE[@]}" restart ;;
      5) rebuild ;;
      6) "${COMPOSE[@]}" ps ;;
      7) logs ;;
      8) clean ;;
      9) sync_code ;;
      0) return 0 ;;
      *) warn "无效选项，请重新输入。" ;;
    esac
  done
}

check_requirements
case "${1:-menu}" in
  menu) menu ;;
  deploy|up) deploy ;;
  start) ensure_network; "${COMPOSE[@]}" up -d ;;
  stop|down) "${COMPOSE[@]}" down ;;
  restart) "${COMPOSE[@]}" restart ;;
  rebuild) rebuild ;;
  prune) prune_old_images ;;
  status|ps) "${COMPOSE[@]}" ps ;;
  logs) logs ;;
  clean) clean ;;
  sync|pull|update) sync_code ;;
  help|-h|--help)
    cat <<'EOF'
用法：./deploy.sh [选项]

选项：
  deploy|up          备份当前镜像，构建并启动前端 Docker Nginx
  start              启动容器，不重新构建
  stop|down          停止并删除容器
  restart            重启容器
  rebuild            备份当前镜像，重新构建并强制重建容器
  status|ps          查看容器状态
  logs               查看前端容器日志
  clean              清理容器和网络
  sync|pull|update   拉取当前项目最新代码并保留环境文件
  prune              清理旧备份镜像，保留最近 9 个 before-* 镜像
  menu               进入交互式菜单（默认）
EOF
    ;;
  *) die "未知选项：$1。执行 ./deploy.sh --help 查看用法。" ;;
esac
