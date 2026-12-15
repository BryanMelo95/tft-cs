@echo off
chcp 65001 >nul
setlocal
rem Importa uma demo de CS2 para o replay 2D do site e publica.
rem Uso: arraste o arquivo .dem em cima deste arquivo.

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

echo Demo: %~nx1
echo.
set /p "ADV=Adversario (ex.: Artigo 288): "
set /p "DATA=Data do jogo AAAA-MM-DD (Enter = data do arquivo): "
set /p "CAMP=Campeonato (ex.: Gold Cup Season 9; Enter = nenhum): "
set /p "TIME=Time acompanhado (Enter = TFT, reconhecido pelo elenco): "
set "LADO="
if not "%TIME%"=="" set /p "LADO=Esse time comecou de CT ou TR? "

set "ARGS=--adversario "%ADV%""
if not "%DATA%"=="" set "ARGS=%ARGS% --data %DATA%"
if not "%CAMP%"=="" set "ARGS=%ARGS% --campeonato "%CAMP%""
if not "%TIME%"=="" set "ARGS=%ARGS% --time "%TIME%""
if not "%LADO%"=="" set "ARGS=%ARGS% --lado-inicial %LADO%"

echo.
"%PY%" -I ferramentas\importar_demo.py "%~1" %ARGS%
if errorlevel 1 (
  echo.
  echo A importacao falhou. Nada foi publicado.
  pause
  exit /b 1
)

echo.
echo Publicando no site...
git add data/demos ferramentas/steamids.json
git commit -m "Demo: %ADV% (%~nx1)" >nul
git push
if errorlevel 1 (
  echo Nao consegui publicar. Os arquivos ficaram na pasta data\demos.
) else (
  echo Publicado. Em cerca de um minuto aparece em Demos no site.
)
pause
