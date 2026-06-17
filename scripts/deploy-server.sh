#!/bin/bash
# =============================================
# 刷题系统 - 阿里云服务器一键部署脚本
# 使用方法: chmod +x deploy-server.sh && sudo ./deploy-server.sh
# =============================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}"
echo "========================================="
echo "   刷题系统 - 阿里云 Docker 部署脚本"
echo "========================================="
echo -e "${NC}"

# ========== 步骤1: 检查并安装 Docker ==========
echo -e "${YELLOW}[步骤 1/6] 检查 Docker 环境...${NC}"

if command -v docker &> /dev/null; then
    echo -e "${GREEN}[OK] Docker 已安装: $(docker --version)${NC}"
else
    echo -e "${YELLOW}[安装] 正在安装 Docker...${NC}"
    curl -fsSL https://get.docker.com | sh
    echo -e "${GREEN}[OK] Docker 安装完成${NC}"
fi

# 检查 Docker Compose
if docker compose version &> /dev/null; then
    echo -e "${GREEN}[OK] Docker Compose 已安装: $(docker compose version)${NC}"
else
    echo -e "${YELLOW}[安装] 正在安装 Docker Compose 插件...${NC}"
    apt-get update && apt-get install -y docker-compose-plugin
    echo -e "${GREEN}[OK] Docker Compose 安装完成${NC}"
fi

# 启动 Docker 并设置开机自启
systemctl enable docker
systemctl start docker
echo -e "${GREEN}[OK] Docker 服务已启动并设置开机自启${NC}"

# ========== 步骤2: 配置防火墙 ==========
echo ""
echo -e "${YELLOW}[步骤 2/6] 配置防火墙...${NC}"

# 检查是否有 ufw
if command -v ufw &> /dev/null; then
    ufw allow 22/tcp   # SSH
    ufw allow 80/tcp   # HTTP
    ufw allow 443/tcp  # HTTPS
    ufw --force enable
    echo -e "${GREEN}[OK] 防火墙已配置（开放 22, 80, 443 端口）${NC}"
else
    echo -e "${YELLOW}[跳过] 未检测到 ufw，请在阿里云安全组中开放 22, 80, 443 端口${NC}"
fi

# ========== 步骤3: 检查项目文件 ==========
echo ""
echo -e "${YELLOW}[步骤 3/6] 检查项目文件...${NC}"

PROJECT_DIR="/root/shuati"

if [ ! -f "$PROJECT_DIR/docker-compose.yml" ]; then
    echo -e "${RED}[错误] 未找到项目文件！${NC}"
    echo "请先将项目文件上传到 $PROJECT_DIR 目录"
    echo ""
    echo "上传方法（在本地 Windows 终端执行）:"
    echo "  scp shuati-deploy.tar.gz root@服务器IP:/root/"
    echo ""
    echo "然后在服务器上执行:"
    echo "  mkdir -p /root/shuati && cd /root/shuati"
    echo "  tar -xzf /root/shuati-deploy.tar.gz"
    echo "  ./deploy-server.sh"
    exit 1
fi

cd "$PROJECT_DIR"
echo -e "${GREEN}[OK] 项目文件已就绪: $PROJECT_DIR${NC}"

# ========== 步骤4: 停止旧容器（如果有） ==========
echo ""
echo -e "${YELLOW}[步骤 4/6] 清理旧容器...${NC}"

if docker compose ps -q 2>/dev/null | grep -q .; then
    docker compose down -v
    echo -e "${GREEN}[OK] 旧容器已停止${NC}"
else
    echo -e "${GREEN}[OK] 无旧容器需要清理${NC}"
fi

# ========== 步骤5: 构建并启动服务 ==========
echo ""
echo -e "${YELLOW}[步骤 5/6] 构建 Docker 镜像并启动服务...${NC}"
echo -e "${YELLOW}（首次构建约需 3-5 分钟，请耐心等待）${NC}"
echo ""

docker compose build --no-cache

echo ""
echo -e "${YELLOW}正在启动所有服务...${NC}"
docker compose up -d

# ========== 步骤6: 等待服务就绪并验证 ==========
echo ""
echo -e "${YELLOW}[步骤 6/6] 等待服务就绪...${NC}"

# 等待 MySQL 健康检查
echo -n "等待 MySQL 启动 "
TIMEOUT=90
while [ $TIMEOUT -gt 0 ]; do
    if docker compose ps mysql 2>/dev/null | grep -q "healthy"; then
        echo ""
        echo -e "${GREEN}[OK] MySQL 已就绪${NC}"
        break
    fi
    sleep 2
    TIMEOUT=$((TIMEOUT - 2))
    echo -n "."
done

if [ $TIMEOUT -le 0 ]; then
    echo ""
    echo -e "${RED}[警告] MySQL 启动超时，请检查日志: docker compose logs mysql${NC}"
fi

# 等待 Redis 健康检查
echo -n "等待 Redis 启动 "
TIMEOUT=30
while [ $TIMEOUT -gt 0 ]; do
    if docker compose ps redis 2>/dev/null | grep -q "healthy"; then
        echo ""
        echo -e "${GREEN}[OK] Redis 已就绪${NC}"
        break
    fi
    sleep 2
    TIMEOUT=$((TIMEOUT - 2))
    echo -n "."
done

if [ $TIMEOUT -le 0 ]; then
    echo ""
    echo -e "${RED}[警告] Redis 启动超时，请检查日志: docker compose logs redis${NC}"
fi

# 等待后端启动
echo -n "等待后端服务启动 "
TIMEOUT=30
while [ $TIMEOUT -gt 0 ]; do
    if curl -s http://localhost:3000/api/modules > /dev/null 2>&1; then
        echo ""
        echo -e "${GREEN}[OK] 后端服务已就绪${NC}"
        break
    fi
    sleep 2
    TIMEOUT=$((TIMEOUT - 2))
    echo -n "."
done

if [ $TIMEOUT -le 0 ]; then
    echo ""
    echo -e "${RED}[警告] 后端服务启动超时，请检查日志: docker compose logs backend${NC}"
fi

# 验证前端
if curl -s -o /dev/null -w "%{http_code}" http://localhost:80 | grep -q "200"; then
    echo -e "${GREEN}[OK] 前端服务已就绪${NC}"
else
    echo -e "${YELLOW}[提示] 前端可能还在初始化中...${NC}"
fi

# ========== 部署完成 ==========
echo ""
echo -e "${BLUE}=========================================${NC}"
echo -e "${GREEN}   🎉 部署完成！${NC}"
echo -e "${BLUE}=========================================${NC}"
echo ""

# 获取公网 IP
PUBLIC_IP=$(curl -s --connect-timeout 5 http://whatismyip.akamai.com 2>/dev/null || curl -s --connect-timeout 5 https://api.ipify.org 2>/dev/null || echo "你的服务器IP")

echo -e "  📱 网站地址:  ${GREEN}http://${PUBLIC_IP}${NC}"
echo -e "  🔧 后端 API:  ${GREEN}http://${PUBLIC_IP}:3000/api${NC}"
echo -e "  👤 管理员:    ${GREEN}13800000000 / admin123${NC}"
echo ""
echo -e "  ${YELLOW}⚠️  请及时修改管理员密码！${NC}"
echo ""
echo -e "  📋 常用命令:"
echo -e "    docker compose ps           - 查看服务状态"
echo -e "    docker compose logs -f      - 查看实时日志"
echo -e "    docker compose restart      - 重启所有服务"
echo -e "    docker compose down         - 停止所有服务"
echo -e "    docker compose up -d        - 启动所有服务"
echo ""
echo -e "  💾 数据备份:"
echo -e "    docker exec shuati-mysql mysqldump -u root -p'Shuati@2026!Secure' 刷题系统 > backup.sql"
echo ""

# 显示容器状态
echo -e "${YELLOW}当前容器状态:${NC}"
docker compose ps
