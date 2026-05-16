# ============================================
# 全栈 Dockerfile — Node.js 后端 + Node.js 前端
# docker build -t app . && docker run -p 80:80 app
# ============================================

# Stage 1: 构建前端
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY frontend/package*.json ./
RUN npm config set registry https://registry.npmmirror.com && npm install
COPY frontend/ .
RUN npm run build

# Stage 2: 最终镜像（后端 + Nginx）
FROM node:20-alpine
WORKDIR /app

# 安装 nginx 和 supervisor
RUN apk add --no-cache nginx supervisor

# 设置后端
COPY backend/package*.json ./
RUN npm config set registry https://registry.npmmirror.com && npm install
COPY backend/ .

# 拷贝前端构建产物
COPY --from=frontend-builder /app/dist /usr/share/nginx/html

# Nginx 配置：前端静态文件 + 反向代理后端 API
RUN printf 'server {\n\
    listen 80;\n\
    server_name localhost;\n\
\n\
    location / {\n\
        root /usr/share/nginx/html;\n\
        index index.html;\n\
        try_files \$uri \$uri/ /index.html;\n\
    }\n\
\n\
    location /api/ {\n\
        proxy_pass http://127.0.0.1:8000;\n\
        proxy_set_header Host \$host;\n\
        proxy_set_header X-Real-IP \$remote_addr;\n\
    }\n\
}\n' > /etc/nginx/http.d/default.conf

# Supervisor 配置：管理 nginx + 后端
RUN printf '[supervisord]\nnodaemon=true\n\n[program:nginx]\ncommand=nginx -g "daemon off;"\nautorestart=true\n\n[program:backend]\ncommand=node main.js\ndirectory=/app\nautorestart=true\n' > /etc/supervisord.conf

EXPOSE 80
CMD ["supervisord", "-c", "/etc/supervisord.conf"]
