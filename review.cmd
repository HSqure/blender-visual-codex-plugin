@echo off
"%~dp0.venv\Scripts\python.exe" "%~dp0viewer.py"
if errorlevel 1 pause
