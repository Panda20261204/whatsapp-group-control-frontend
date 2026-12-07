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

对应文件需要放在前端镜像的 `/usr/share/nginx/html/updates/` 目录中。该路径不会回退到前端 SPA 页面，文件不存在时返回 `404`，并设置为不缓存，适合放置前端版本更新检查所需的发布文件。
