@echo off
cd /d "%~dp0"
echo Dang khoi dong WhatNote tai http://127.0.0.1:3000/ ...
echo Nhan Ctrl+C de dung server.
echo.
start "" http://127.0.0.1:3000/
node legacy\server.js
pause
