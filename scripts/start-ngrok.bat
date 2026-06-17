@echo off
chcp 65001 >nul
echo ========================================
echo   三端互联刷题系统 - 内网穿透启动脚本
echo   使用 localtunnel（免费、无需注册）
echo ========================================
echo.

REM 检查 lt 是否安装
where lt >nul 2>nul
if %errorlevel% neq 0 (
    echo [提示] 未检测到 localtunnel，正在安装...
    npm install -g localtunnel
    if %errorlevel% neq 0 (
        echo [错误] 安装失败，请手动执行: npm install -g localtunnel
        pause
        exit /b 1
    )
    echo [成功] localtunnel 安装完成！
    echo.
)

echo [1/3] 启动后端服务（端口 3000）...
start "Backend Server" cmd /k "cd backend && node app.js"
timeout /t 3 /nobreak >nul

echo [2/3] 启动前端开发服务器（端口 5173）...
start "Frontend Server" cmd /k "cd frontend && npm run dev"
timeout /t 3 /nobreak >nul

echo [3/3] 启动内网穿透隧道...
echo.
echo ========================================
echo   重要提示：
echo   1. 隧道会显示一个公网地址（如 https://xxx.loca.lt）
echo   2. 请复制该地址，用于配置前端和 APP
echo   3. 首次访问可能需要点击页面上的确认按钮
echo   4. 按 Ctrl+C 可关闭隧道
echo ========================================
echo.
echo --- 后端 API 隧道（端口 3000）---
start "API Tunnel" cmd /k "lt --port 3000"
timeout /t 2 /nobreak >nul

echo --- 前端页面隧道（端口 5173）---
start "Frontend Tunnel" cmd /k "lt --port 5173"

echo.
echo 所有服务已启动！
echo 请查看各窗口获取公网地址。
echo.
echo 使用说明：
echo   1. API 隧道地址用于配置 APP 连接后端
echo   2. 前端隧道地址用于在其他设备浏览器访问
echo   3. 详细说明请查看 内网穿透使用指南.md
echo.
pause
