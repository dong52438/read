# 服务器部署完整指南

## 一、服务器环境准备（以 CentOS/Ubuntu 为例）

### 1. 安装 Node.js
```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# CentOS
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# 验证
node -v
npm -v
```

### 2. 安装 MySQL
```bash
# Ubuntu
sudo apt-get install -y mysql-server

# CentOS
sudo yum install -y mysql-server
sudo systemctl start mysqld

# 设置密码
sudo mysql
ALTER USER 'root'@'localhost' IDENTIFIED BY '你的密码';
FLUSH PRIVILEGES;
EXIT;
```

### 3. 安装 PM2（进程管理）
```bash
npm install -g pm2
```

### 4. 安装 Nginx（反向代理）
```bash
# Ubuntu
sudo apt-get install -y nginx

# CentOS
sudo yum install -y nginx
sudo systemctl start nginx
```

---

## 二、上传项目到服务器

### 方式1：使用 SCP（本地终端执行）
```bash
# 先导出数据库
mysqldump -h localhost -P 3307 -u root -p123456 --databases 刷题系统 > backup.sql

# 打包项目（排除不需要的文件）
tar -czf shuati.tar.gz --exclude=node_modules --exclude=.git --exclude=flutter_app  backend frontend package.json ecosystem.config.js deploy.bat start.bat

# 上传到服务器
scp backup.sql root@你的服务器IP:/root/
scp shuati.tar.gz root@你的服务器IP:/root/
```

### 方式2：使用宝塔面板
1. 宝塔面板 → 文件管理 → 上传 `backup.sql` 和项目文件
2. 宝塔面板 → 数据库 → 导入 `backup.sql`

---

## 三、服务器上部署

### 1. 导入数据库
```bash
# 创建数据库
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS \`刷题系统\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 导入数据
mysql -u root -p 刷题系统 < /root/backup.sql
```

### 2. 解压项目
```bash
cd /root
tar -xzf shuati.tar.gz
cd shuati
```

### 3. 安装依赖
```bash
cd backend
npm install
cd ../frontend
npm install
```

### 4. 修改配置

编辑 `backend/.env`：
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=你的数据库密码
DB_NAME=刷题系统
PORT=3000
JWT_SECRET=生成一个随机字符串
```

### 5. 构建前端
```bash
cd frontend
npm run build
```

构建完成后，`frontend/dist` 目录就是静态文件。

---

## 四、配置 Nginx 反向代理

创建 `/etc/nginx/conf.d/shuati.conf`：

```nginx
server {
    listen 80;
    server_name 你的域名或IP;

    # 前端静态文件
    root /root/shuati/frontend/dist;
    index index.html;

    # API 反向代理
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 上传文件访问
    location /uploads/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
    }

    # Vue Router 历史模式
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

```bash
# 检查配置并重启
nginx -t
systemctl restart nginx
```

---

## 五、启动后端服务

```bash
cd /root/shuati/backend

# 使用 PM2 启动
pm2 start app.js --name shuati-backend

# 设置开机自启
pm2 save
pm2 startup
```

---

## 六、配置 HTTPS（推荐）

```bash
# 安装 certbot
sudo apt-get install -y certbot python3-certbot-nginx

# 申请证书
sudo certbot --nginx -d 你的域名

# 自动续期
sudo certbot renew --dry-run
```

---

## 七、防火墙设置

```bash
# Ubuntu
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 3000/tcp  # 可选，调试用

# CentOS
sudo firewall-cmd --permanent --add-port=80/tcp
sudo firewall-cmd --permanent --add-port=443/tcp
sudo firewall-cmd --reload
```

---

## 八、Flutter APP 连接服务器

修改 `flutter_app/lib/services/api_config.dart`：

```dart
// 使用内网穿透模式
static const bool useTunnel = true;

// 改为你的服务器地址
static const String tunnelBaseUrl = 'https://你的域名';
```

然后重新构建 Flutter APP：
```bash
cd flutter_app
flutter build apk  # Android
flutter build ios  # iOS
```

---

## 九、常用维护命令

```bash
# 查看后端日志
pm2 logs shuati-backend

# 重启后端
pm2 restart shuati-backend

# 查看进程状态
pm2 status

# 数据库备份
mysqldump -u root -p 刷题系统 > backup_$(date +%Y%m%d).sql
```
