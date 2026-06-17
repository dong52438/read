@echo off
chcp 65001 >nul
echo ========================================
echo   刷题系统 - 打包部署文件
echo ========================================
echo.

REM 检查是否安装了 tar 或 7z
where tar >nul 2>nul
if %errorlevel% equ 0 (
    echo [1/3] 正在打包项目文件...
    tar -czf shuati-deploy.tar.gz ^
        --exclude=node_modules ^
        --exclude=.git ^
        --exclude=flutter_app ^
        --exclude=logs ^
        --exclude="*.log" ^
        --exclude="*.txt" ^
        --exclude=性能测试 ^
        --exclude=mcp-server ^
        --exclude=plans ^
        --exclude=".vscode" ^
        --exclude=".env.production" ^
        docker-compose.yml ^
        .dockerignore ^
        backend ^
        frontend ^
        term ^
        trem
    
    if %errorlevel% neq 0 (
        echo [错误] 打包失败
        pause
        exit /b 1
    )
) else (
    echo [提示] 未找到 tar 命令，尝试使用 PowerShell...
    powershell -Command "Compress-Archive -Path 'backend','frontend','term','trem','docker-compose.yml','.dockerignore' -DestinationPath 'shuati-deploy.zip' -Force"
    
    if %errorlevel% neq 0 (
        echo [错误] 打包失败
        pause
        exit /b 1
    )
    echo [提示] 已打包为 shuati-deploy.zip（需要在服务器上用 unzip 解压）
)

echo.
echo [2/3] 打包完成！
echo.

echo [3/3] 上传说明：
echo.
echo ========================================
echo   上传到阿里云服务器的命令：
echo ========================================
echo.
echo   方法1 - 使用 SCP（推荐）:
echo   scp shuati-deploy.tar.gz root@你的服务器IP:/root/
echo.
echo   方法2 - 使用 WinSCP / FileZilla 图形化上传:
echo   将 shuati-deploy.tar.gz 上传到服务器 /root/ 目录
echo.
echo ========================================
echo   上传后在服务器上执行的命令：
echo ========================================
echo.
echo   mkdir -p /root/shuati
echo   cd /root/shuati
echo   tar -xzf /root/shuati-deploy.tar.gz
echo   chmod +x deploy-server.sh
echo   sudo ./deploy-server.sh
echo.
pause
