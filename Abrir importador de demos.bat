@echo off
chcp 65001 >nul
title Importador de demos do TFT
cd /d "%~dp0"
set "PY=D:\Desenvolvimento\cs2coach\.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Nao encontrei o Python do cs2coach em %PY%.
  pause
  exit /b 1
)
"%PY%" ferramentas\servidor_demos.py
pause
