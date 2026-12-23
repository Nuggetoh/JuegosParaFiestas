@echo off
chcp 65001 >nul
title Fiesta con Cloudflare
cd /d "%~dp0"
docker info >nul 2>nul
if errorlevel 1 (
  echo   Abre Docker Desktop, espera a que diga que esta funcionando y vuelve a abrir este archivo.
  pause
  exit /b 1
)
echo   Preparando la fiesta. La primera vez tarda unos minutos...
docker compose up --build -d
if errorlevel 1 (
  echo   No se pudo iniciar. Revisa el mensaje de arriba.
  pause
  exit /b 1
)
timeout /t 3 /nobreak >nul
start "" http://localhost:4321
echo.
echo   La fiesta esta abierta. El enlace aparece en la pagina.
echo   Deja el computador encendido. Presiona una tecla para TERMINAR la fiesta.
pause >nul
docker compose down
