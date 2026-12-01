@echo off
setlocal
if "%PGHOST%"=="" set "PGHOST=127.0.0.1"
if "%PGPORT%"=="" set "PGPORT=5432"
if "%BEAUTY_PG_ADMIN%"=="" set "BEAUTY_PG_ADMIN=postgres"
if defined BEAUTY_PSQL goto run
if exist "D:\Poster\bin\psql.exe" set "BEAUTY_PSQL=D:\Poster\bin\psql.exe"
if defined BEAUTY_PSQL goto run
for %%V in (18 17 16 15) do if not defined BEAUTY_PSQL if exist "%ProgramFiles%\PostgreSQL\%%V\bin\psql.exe" set "BEAUTY_PSQL=%ProgramFiles%\PostgreSQL\%%V\bin\psql.exe"
if not defined BEAUTY_PSQL set "BEAUTY_PSQL=psql.exe"
:run
"%BEAUTY_PSQL%" -X -W -U "%BEAUTY_PG_ADMIN%" -d postgres -f "%~dp0postgres\000_create_database.psql"
set "result=%ERRORLEVEL%"
echo.
if "%result%"=="0" echo Next: open start-postgres.cmd.
if not "%result%"=="0" echo Setup did not finish. Check the messages above.
pause
exit /b %result%
