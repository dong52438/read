FROM node:18-alpine

WORKDIR /app

# 安装依赖（利用缓存层）
COPY package.json ./
RUN npm install --production

# 复制源代码
COPY . .

# 创建上传目录
RUN mkdir -p uploads/avatars uploads/reference

# 暴露端口
EXPOSE 3000

# 健康检查
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/modules || exit 1

CMD ["node", "app.js"]
