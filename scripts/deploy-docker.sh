#!/bin/bash
# =============================================
# 刷题系统 Docker 一键部署脚本
# 使用方法: chmod +x deploy-docker.sh && ./deploy-docker.sh
# =============================================

set -e

echo "========================================="
echo "   刷题系统 Docker 部署脚本"
echo "========================================="
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查 Docker 是否安装
check_docker() {
    if ! command -v docker &> /dev/null; then
        echo -e "${RED}[错误] Docker 未安装${NC}"
        echo "请先安装 Docker: https://docs.docker.com/engine/install/"
        exit 1
    fi
    
    if ! docker compose version &> /dev/null; then
        echo -e "${RED}[错误] Docker Compose 未安装${NC}"
        echo "请先安装 Docker Compose"
        exit 1
    fi
    
    echo -e "${GREEN}[OK] Docker 和 Docker Compose 已安装${NC}"
}

# 检查配置文件
check_config() {
    if [ ! -f "docker-compose.yml" ]; then
        echo -e "${RED}[错误] docker-compose.yml 不存在${NC}"
        echo "请确保在项目根目录运行此脚本"
        exit 1
    fi
    echo -e "${GREEN}[OK] 配置文件检查通过${NC}"
}

# 构建并启动服务
deploy() {
    echo ""
    echo -e "${YELLOW}[步骤1] 构建 Docker 镜像...${NC}"
    docker compose build --no-cache
    
    echo ""
    echo -e "${YELLOW}[步骤2] 启动所有服务...${NC}"
    docker compose up -d
    
    echo ""
    echo -e "${YELLOW}[步骤3] 等待服务就绪...${NC}"
    
    # 等待 MySQL 健康检查通过
    echo "等待 MySQL 启动..."
    timeout=60
    while [ $timeout -gt 0 ]; do
        if docker compose ps mysql | grep -q "healthy"; then
            echo -e "${GREEN}[OK] MySQL 已就绪${NC}"
            break
        fi
        sleep 2
        timeout=$((timeout - 2))
        echo -n "."
    done
    
    if [ $timeout -le 0 ]; then
        echo -e "${RED}[警告] MySQL 启动超时，请检查日志${NC}"
    fi
    
    # 等待 Redis 健康检查通过
    echo "等待 Redis 启动..."
    timeout=30
    while [ $timeout -gt 0 ]; do
        if docker compose ps redis | grep -q "healthy"; then
            echo -e "${GREEN}[OK] Redis 已就绪${NC}"
            break
        fi
        sleep 2
        timeout=$((timeout - 2))
        echo -n "."
    done
    
    if [ $timeout -le 0 ]; then
        echo -e "${RED}[警告] Redis 启动超时，请检查日志${NC}"
    fi
}

# 验证部署
verify() {
    echo ""
    echo -e "${YELLOW}[步骤4] 验证服务...${NC}"
    
    # 检查容器状态
    echo ""
    echo "📦 容器状态:"
    docker compose ps
    
    echo ""
    
    # 测试后端 API
    echo -n "🔌 后端 API: "
    if curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/modules | grep -q "200"; then
        echo -e "${GREEN}正常${NC}"
    else
        echo -e "${YELLOW}等待中...${NC}"
    fi
    
    # 测试前端
    echo -n "🌐 前端页面: "
    if curl -s -o /dev/null -w "%{http_code}" http://localhost:80 | grep -q "200"; then
        echo -e "${GREEN}正常${NC}"
    else
        echo -e "${YELLOW}等待中...${NC}"
    fi
}

# 显示完成信息
show_info() {
    echo ""
    echo "========================================="
    echo -e "${GREEN}   部署完成！${NC}"
    echo "========================================="
    echo ""
    echo "📋 访问地址:"
    echo "   前端: http://$(hostname -I | awk '{print $1}')"
    echo "   后端: http://$(hostname -I | awk '{print $1}'):3000"
    echo ""
    echo "📋 常用命令:"
    echo "   查看日志: docker compose logs -f"
    echo "   停止服务: docker compose down"
    echo "   重启服务: docker compose restart"
    echo "   查看状态: docker compose ps"
    echo ""
    echo "📋 数据库备份:"
    echo "   docker exec shuati-mysql mysqldump -u root -p'Shuati@2026!Secure' 刷题系统 > backup.sql"
    echo ""
}

# 主流程
main() {
    check_docker
    check_config
    deploy
    verify
    show_info
}

# 运行
main
