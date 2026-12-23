@echo off
title Data Communication Lab
cd /d "%~dp0"

where python >nul 2>nul
if %errorlevel%==0 (
    python backend\app.py
    goto :end
)

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 backend\app.py
    goto :end
)

echo.
echo Python was not found on this computer.
echo Please install Python 3.10 or newer from https://www.python.org/downloads/
echo and tick "Add Python to PATH" during installation.
echo.

:end
pause
