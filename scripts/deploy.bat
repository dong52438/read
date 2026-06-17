@echo off
chcp 65001 >nul
echo ========================================
echo   三端互联刷题系统 - 一键部署脚本
echo ========================================
echo.

REM 检查 Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js
    pause
    exit /b 1
)

REM 检查 PM2
where pm2 >nul 2>nul
if %errorlevel% neq 0 (
    echo [提示] 未检测到 PM2，正在安装...
    npm install -g pm2
    if %errorlevel% neq 0 (
        echo [错误] PM2 安装失败，请手动执行: npm install -g pm2
        pause
        exit /b 1
    )
    echo [成功] PM2 安装完成！
    echo.
)

REM 创建日志目录
if not exist logs mkdir logs

echo [1/4] 安装后端依赖...
cd backend && npm install --production && cd ..
if %errorlevel% neq 0 (
    echo [错误] 后端依赖安装失败
    pause
    exit /b 1
)
echo [成功] 后端依赖安装完成
echo.

echo [2/4] 构建前端项目...
cd frontend && npm install && npm run build && cd ..
if %errorlevel% neq 0 (
    echo [错误] 前端构建失败
    pause
    exit /b 1
)
echo [成功] 前端构建完成
echo.

echo [3/4] 执行数据库迁移...
cd backend && node run-user-isolation-migrate.js && cd ..
if %errorlevel% neq 0 (
    echo [警告] 数据库迁移可能已执行过，继续...
)
echo.

echo [4/4] 使用 PM2 启动服务...
pm2 delete shuati-system 2>nul
pm2 start ecosystem.config.js
if %errorlevel% neq 0 (
    echo [错误] PM2 启动失败
    pause
    exit /b 1
)

pm2 save

echo.
echo ========================================
echo   部署完成！
echo ========================================
echo.
echo   服务地址: http://localhost:3000
echo   管理后台: http://localhost:3000/admin
echo   管理员账号: 13800000000 / admin123
echo.
echo   PM2 常用命令:
echo     pm2 list          - 查看服务状态
echo     pm2 logs          - 查看日志
echo     pm2 restart all   - 重启服务
echo     pm2 stop all      - 停止服务
echo.
echo   开机自启（可选）:
echo     pm2 startup
echo     pm2 save
echo.
pause
