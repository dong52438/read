# Docker 部署到阿里云 ECS 完整指南

## 一、架构概览

```
┌─────────────────────────────────────────────────────────┐
│                    阿里云 ECS 服务器                       │
│                                                         │
│  ┌──────────┐    ┌──────────┐    ┌──────────────────┐   │
│  │ Frontend │    │ Backend  │    │   MySQL 8.0      │   │
│  │  Nginx   │───▶│ Node.js  │───▶│   Redis 7        │   │
│  │  :80     │    │  :3000   │    │   :3307 / :6379  │   │
│  └──────────┘    └──────────┘    └──────────────────┘   │
│       │               │                   │             │
│       └───────────────┴───────────────────┘             │
│                   Docker Network                        │
└─────────────────────────────────────────────────────────┘
         ▲
         │  HTTP/HTTPS
    ┌────┴────┐
    │  用户    │
    │ 浏览器   │
    └─────────┘
```

### 容器说明

| 容器 | 镜像 | 端口映射 | 说明 |
|------|------|----------|------|
| shuati-frontend | nginx:alpine | 80 → 80 | 前端静态文件 + API 反向代理 |
| shuati-backend | node:18-alpine | 3000 → 3000 | Express API 服务 |
| shuati-mysql | mysql:8.0 | 3307 → 3306 | MySQL 数据库 |
| shuati-redis | redis:7-alpine | 6379 → 6379 | Redis 缓存 |

---

## 二、阿里云 ECS 购买建议

### 推荐配置

| 项目 | 推荐值 | 说明 |
|------|--------|------|
| 实例规格 | ecs.c6.large 或 ecs.t6-c1m2.large | 2核4G 起步 |
| 操作系统 | Ubuntu 22.04 LTS / CentOS 7.9 | 推荐 Ubuntu |
| 系统盘 | 40GB SSD | 系统盘 |
| 数据盘 | 50GB SSD | 数据库存储 |
| 带宽 | 5Mbps | 按流量计费更划算 |
| 安全组 | 开放 22, 80, 443, 3000 | 必须开放的端口 |

### 安全组配置

在阿里云控制台 → ECS → 安全组 → 配置规则：

| 协议 | 端口 | 来源 | 说明 |
|------|------|------|------|
| TCP | 22 | 0.0.0.0/0 | SSH 远程登录 |
| TCP | 80 | 0.0.0.0/0 | HTTP 访问 |
| TCP | 443 | 0.0.0.0/0 | HTTPS 访问 |
| TCP | 3000 | 0.0.0.0/0 | 后端 API（可选） |
| TCP | 3307 | 你的IP/32 | MySQL 外部访问（仅调试用） |

> ⚠️ **安全提醒**：生产环境不要开放 3307 和 6379 端口，仅通过 Docker 内部网络访问。

---

## 三、服务器环境准备

### 1. SSH 登录服务器

```bash
ssh root@你的服务器公网IP
```

### 2. 安装 Docker

```bash
# Ubuntu
sudo apt update
sudo apt install -y ca-certificates curl gnupg lsb-release

# 添加 Docker 官方 GPG 密钥
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

# 设置仓库
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 安装 Docker
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# 验证
docker --version
docker compose version
```

### 3. 安装 Docker Compose（独立版本，兼容旧配置）

```bash
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
docker-compose --version
```

### 4. 配置 Docker 开机自启

```bash
sudo systemctl enable docker
sudo systemctl start docker
```

---

## 四、上传项目到服务器

### 方式1：Git 推荐（推荐）

```bash
# 在服务器上
cd /root
git clone https://你的仓库地址.git shuati
cd shuati
```

### 方式2：SCP 上传

```bash
# 在本地 Windows 终端执行
# 先打包项目（排除 node_modules）
tar -czf shuati-docker.tar.gz --exclude=node_modules --exclude=.git --exclude=flutter_app --exclude=logs .

# 上传到服务器
scp shuati-docker.tar.gz root@你的服务器IP:/root/

# 在服务器上解压
ssh root@你的服务器IP
mkdir -p /root/shuati && cd /root/shuati
tar -xzf /root/shuati-docker.tar.gz
```

### 方式3：宝塔面板上传

1. 宝塔面板 → 文件管理 → 上传项目文件
2. 解压到 `/root/shuati` 目录

---

## 五、配置修改

### 1. 修改 docker-compose.yml 中的密码

```bash
cd /root/shuati
nano docker-compose.yml
```

**务必修改以下默认密码**：
- `MYSQL_ROOT_PASSWORD` → 改为强密码
- `REDIS_PASSWORD` → 改为强密码
- `JWT_SECRET` → 改为随机字符串

```bash
# 生成随机 JWT 密钥
openssl rand -hex 32
```

### 2. 导入已有数据库（如果有）

如果有本地数据库需要迁移：

```bash
# 在本地先导出
mysqldump -h localhost -P 3307 -u root -p123456 刷题系统 > backup.sql

# 上传到服务器
scp backup.sql root@你的服务器IP:/root/shuati/

# 启动容器后导入（见下一步）
```

---

## 六、构建和启动

### 1. 首次部署

```bash
cd /root/shuati

# 构建所有镜像并启动
docker compose up -d --build

# 查看启动状态
docker compose ps

# 查看日志
docker compose logs -f
```

### 2. 导入数据库（如果有备份）

```bash
# 等待 MySQL 容器健康检查通过
docker compose ps  # 确认 mysql 状态为 healthy

# 将备份文件复制到 MySQL 容器
docker cp backup.sql shuati-mysql:/tmp/backup.sql

# 导入数据库
docker exec -i shuati-mysql mysql -u root -p'Shuati@2026!Secure' 刷题系统 < backup.sql

# 或者进入容器内导入
docker exec -it shuati-mysql bash
mysql -u root -p'Shuati@2026!Secure' 刷题系统 < /tmp/backup.sql
```

### 3. 验证服务

```bash
# 检查所有容器状态
docker compose ps

# 测试后端 API
curl http://localhost:3000/api/modules

# 测试前端
curl -I http://localhost:80

# 测试完整链路
curl http://localhost/api/modules
```

### 4. 访问网站

在浏览器中输入：`http://你的服务器公网IP`

---

## 七、常用运维命令

### 容器管理

```bash
# 启动所有服务
docker compose up -d

# 停止所有服务
docker compose down

# 重启所有服务
docker compose restart

# 重启单个服务
docker compose restart backend

# 查看运行状态
docker compose ps

# 查看日志
docker compose logs -f              # 所有服务
docker compose logs -f backend      # 后端日志
docker compose logs -f mysql        # 数据库日志

# 进入容器调试
docker exec -it shuati-backend sh
docker exec -it shuati-mysql mysql -u root -p
```

### 更新代码

```bash
cd /root/shuati

# 拉取最新代码
git pull

# 重新构建并部署（仅更新有变化的容器）
docker compose up -d --build

# 如果只有前端改动，只重建前端
docker compose up -d --build frontend
```

### 数据备份

```bash
# 备份 MySQL
docker exec shuati-mysql mysqldump -u root -p'Shuati@2026!Secure' 刷题系统 > backup_$(date +%Y%m%d).sql

# 备份上传文件
docker cp shuati-backend:/app/uploads ./uploads_backup_$(date +%Y%m%d)

# 备份 Redis
docker exec shuati-redis redis-cli -a 'ShuatiRedis@2026!' BGSAVE
docker cp shuati-redis:/data/dump.rdb ./redis_backup_$(date +%Y%m%d).rdb
```

### 数据恢复

```bash
# 恢复 MySQL
docker exec -i shuati-mysql mysql -u root -p'Shuati@2026!Secure' 刷题系统 < backup_20260527.sql

# 恢复上传文件
docker cp ./uploads_backup shuati-backend:/app/uploads
```

---

## 八、配置 HTTPS（可选但强烈推荐）

### 方式1：Let's Encrypt 免费证书（推荐）

#### 1. 准备域名

将域名 DNS 解析到阿里云 ECS 公网 IP。

#### 2. 修改 nginx.conf

在服务器上编辑 `frontend/nginx.conf`：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name your-domain.com;

    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;

    # ... 其余配置保持不变 ...
}
```

#### 3. 申请证书

```bash
# 安装 certbot
sudo apt install -y certbot

# 申请证书（先停止 nginx）
docker compose stop frontend
sudo certbot certonly --standalone -d your-domain.com

# 复制证书
sudo mkdir -p /root/shuati/ssl
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem /root/shuati/ssl/cert.pem
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem /root/shuati/ssl/key.pem
```

#### 4. 修改 docker-compose.yml 挂载证书

```yaml
frontend:
  # ...
  volumes:
    - ./ssl/cert.pem:/etc/nginx/ssl/cert.pem:ro
    - ./ssl/key.pem:/etc/nginx/ssl/key.pem:ro
  ports:
    - "80:80"
    - "443:443"
```

#### 5. 重启服务

```bash
docker compose up -d --build frontend
```

#### 6. 设置证书自动续期

```bash
# 添加定时任务
crontab -e

# 添加以下行（每月1号凌晨2点续期）
0 2 1 * * certbot renew --quiet && cp /etc/letsencrypt/live/your-domain.com/fullchain.pem /root/shuati/ssl/cert.pem && cp /etc/letsencrypt/live/your-domain.com/privkey.pem /root/shuati/ssl/key.pem && cd /root/shuati && docker compose restart frontend
```

---

## 九、性能优化

### 1. MySQL 优化

在 `docker-compose.yml` 的 mysql command 中添加：

```yaml
command:
  - --character-set-server=utf8mb4
  - --collation-server=utf8mb4_unicode_ci
  - --default-authentication-plugin=mysql_native_password
  - --innodb-buffer-pool-size=256M
  - --max-connections=200
  - --query-cache-type=1
  - --query-cache-size=64M
```

### 2. Redis 内存限制

```yaml
redis:
  command: redis-server --requirepass ShuatiRedis@2026! --maxmemory 128mb --maxmemory-policy allkeys-lru
```

### 3. Node.js 内存限制

在 backend 的 Dockerfile 中修改 CMD：

```dockerfile
CMD ["node", "--max-old-space-size=512", "app.js"]
```

---

## 十、故障排查

### 常见问题

#### 1. MySQL 容器启动失败

```bash
# 查看日志
docker compose logs mysql

# 常见原因：字符集问题、端口冲突、内存不足
# 解决：删除数据卷重建
docker compose down -v
docker compose up -d --build
```

#### 2. 后端连接数据库失败

```bash
# 检查 MySQL 是否健康
docker compose ps

# 测试网络连通性
docker exec shuati-backend ping mysql

# 检查环境变量
docker exec shuati-backend env | grep DB_
```

#### 3. 前端无法访问后端 API

```bash
# 检查 nginx 配置
docker exec shuati-frontend nginx -t

# 重启 nginx
docker compose restart frontend

# 检查后端是否正常
docker exec shuati-frontend wget -qO- http://backend:3000/api/modules
```

#### 4. 磁盘空间不足

```bash
# 查看 Docker 磁盘使用
docker system df

# 清理无用镜像和缓存
docker system prune -a

# 清理构建缓存
docker builder prune -a
```

#### 5. 端口被占用

```bash
# 查看端口占用
sudo lsof -i :80
sudo lsof -i :3307

# 杀掉占用进程
sudo kill -9 PID
```

---

## 十一、监控脚本

创建健康检查脚本 `/root/shuati/healthcheck.sh`：

```bash
#!/bin/bash
# 健康检查脚本

echo "=== 刷题系统健康检查 ==="
echo ""

# 检查容器状态
echo "📦 容器状态："
docker compose -f /root/shuati/docker-compose.yml ps

echo ""

# 检查后端 API
echo "🔌 后端 API："
curl -s -o /dev/null -w "HTTP %{http_code} - 耗时 %{time_total}s" http://localhost:3000/api/modules
echo ""

# 检查前端
echo "🌐 前端页面："
curl -s -o /dev/null -w "HTTP %{http_code} - 耗时 %{time_total}s" http://localhost:80
echo ""

# 检查磁盘使用
echo "💾 磁盘使用："
df -h / | tail -1

# 检查内存使用
echo "🧠 内存使用："
free -h | grep Mem

echo ""
echo "=== 检查完成 ==="
```

设置定时运行：

```bash
chmod +x /root/shuati/healthcheck.sh

# 添加定时任务（每5分钟检查一次）
crontab -e
*/5 * * * * /root/shuati/healthcheck.sh >> /root/shuati/logs/healthcheck.log 2>&1
```

---

## 十二、项目文件结构

部署后的项目目录结构：

```
/root/shuati/
├── docker-compose.yml          # Docker 编排配置
├── .dockerignore               # Docker 忽略文件
├── backend/
│   ├── Dockerfile              # 后端镜像构建
│   ├── .env.production         # 生产环境变量（备用）
│   ├── app.js                  # 入口文件
│   ├── package.json
│   └── ...                     # 后端源码
├── frontend/
│   ├── Dockerfile              # 前端镜像构建
│   ├── nginx.conf              # Nginx 配置
│   ├── package.json
│   └── ...                     # 前端源码
├── ssl/                        # HTTPS 证书（可选）
│   ├── cert.pem
│   └── key.pem
└── logs/                       # 日志目录
```

---

## 快速部署清单

- [ ] 购买阿里云 ECS（2核4G）
- [ ] 配置安全组（开放 22, 80, 443 端口）
- [ ] SSH 登录服务器
- [ ] 安装 Docker 和 Docker Compose
- [ ] 上传项目代码到服务器
- [ ] 修改 `docker-compose.yml` 中的密码
- [ ] 运行 `docker compose up -d --build`
- [ ] 导入数据库备份（如有）
- [ ] 验证服务正常访问
- [ ] 配置域名和 HTTPS（可选）
- [ ] 设置数据库定时备份
