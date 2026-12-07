# WhatsApp 群控系统 - 前端

## 技术栈
- Vue 3
- Element Plus
- Pinia
- Vite
- Axios

## 快速开始

### 本地开发
```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 构建
npm run build

# 预览构建结果
npm run preview

```

### `/updates/` 静态目录

Docker Nginx 会将容器内的 `/usr/share/nginx/html/updates/` 映射为高优先级静态目录：

```text
/updates/<文件名>
```

宿主机文件应放在前端项目的 `updates/` 目录中，Docker Compose 会将其只读挂载到容器内的 `/usr/share/nginx/html/updates/`。访问 `/updates/` 会显示 UTF-8 文件目录列表；例如 `updates/version.json` 可通过 `/updates/version.json` 访问。该路径不会回退到前端 SPA 页面，Nginx 对不存在的文件返回 `404`，并设置为不缓存，适合放置前端版本更新检查所需的发布文件。
