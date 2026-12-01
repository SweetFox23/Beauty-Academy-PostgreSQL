@echo off
setlocal
pushd "%~dp0"
if exist "node_modules\pg\package.json" goto launch
call npm.cmd ci
if errorlevel 1 goto finish
:launch
call npm.cmd run start:postgres
:finish
set "result=%ERRORLEVEL%"
popd
echo.
if not "%result%"=="0" echo The website could not start. Check the messages above.
pause
exit /b %result%
