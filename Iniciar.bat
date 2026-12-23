@echo off
chcp 65001 >nul
title Fiesta
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo   Falta Node.js. Descargalo en https://nodejs.org, instalalo y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist "dist\juegos-para-fiestas\browser\index.html" (
  echo   Preparando la pagina por primera vez. Necesita internet...
  call npm install
  call npm run build
)
set ABRIR=1
node servidor\servidor.js
pause
