@echo off
chcp 65001 >nul
title 三端互联刷题系统 - 启动脚本
echo ========================================
echo   三端互联刷题系统 - 一键启动
echo ========================================
echo.

:: 检查Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [错误] 未检测到Node.js，请先安装Node.js
    pause
    exit /b 1
)

echo [1/4] 初始化数据库...
echo 请输入MySQL root密码（无密码直接回车）:
set /p MYSQL_PWD=
if "%MYSQL_PWD%"=="" (
    mysql -u root < backend\init.sql 2>nul
) else (
    mysql -u root -p%MYSQL_PWD% < backend\init.sql 2>nul
)
if %errorlevel% equ 0 (
    echo [成功] 数据库初始化完成
) else (
    echo [提示] 数据库可能已存在，继续启动...
)
echo.

echo [2/4] 安装后端依赖...
cd backend
if not exist node_modules (
    call npm install
) else (
    echo [跳过] 后端依赖已安装
)
cd ..
echo.

echo [3/4] 安装前端依赖...
cd frontend
if not exist node_modules (
    call npm install
) else (
    echo [跳过] 前端依赖已安装
)
cd ..
echo.

echo [4/4] 启动服务...
echo.

:: 启动后端
echo [启动] 后端服务 (端口: 3000)...
start "刷题系统-后端" cmd /k "cd backend && node app.js"

:: 等待2秒让后端启动
timeout /t 2 /nobreak >nul

:: 启动前端
echo [启动] 前端服务 (端口: 5173)...
start "刷题系统-前端" cmd /k "cd frontend && npm run dev"

echo.
echo ========================================
echo   系统启动完成！
echo ========================================
echo.
echo   后端API:  http://localhost:3000
echo   前端页面: http://localhost:5173
echo.
echo   关闭此窗口不影响服务运行
echo   要停止服务请关闭对应的命令行窗口
echo ========================================
echo.
pause
