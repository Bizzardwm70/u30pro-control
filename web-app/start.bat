@echo off
chcp 65001 >nul
title ZTE U30Pro 控制中心
echo 正在启动 ZTE U30Pro 控制中心...
cd /d "%~dp0"
node server.js
pause
