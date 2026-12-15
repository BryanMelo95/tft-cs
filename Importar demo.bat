@echo off
chcp 65001 >nul
setlocal
rem Importa uma demo de CS2 para o replay 2D do site e publica.
rem Uso: arraste o arquivo .dem em cima deste arquivo. Times, adversario, data e campeonato
rem sao descobertos sozinhos.

cd /d "%~dp0"
set "PY=D:\Desenvolvimento\cs2coach\.venv\Scripts\python.exe"

if "%~1"=="" (
  echo Arraste o arquivo .dem em cima de "Importar demo.bat".
  pause
  exit /b 1
)
if not exist "%PY%" (
  echo Nao encontrei o Python do cs2coach em %PY%.
  pause
  exit /b 1
)

"%PY%" -I ferramentas\importar_demo.py "%~1"
if errorlevel 1 (
  echo.
  echo A importacao falhou. Nada foi publicado.
  pause
  exit /b 1
)

echo.
echo Publicando no site...
git add public/data/demos ferramentas/steamids.json
git commit -m "Demo: %~nx1" -- public/data/demos ferramentas/steamids.json >nul
git push
if errorlevel 1 (
  echo Nao consegui publicar. Os arquivos ficaram na pasta data\demos.
) else (
  echo Publicado. Em cerca de um minuto aparece em Demos no site.
)
pause
