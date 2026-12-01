@echo off
REM Run on Windows with Python 3.10+ installed.
pip install -r requirements.txt || exit /b 1
pyinstaller --noconfirm --onefile --windowed --name SSPS --add-data "static;static" desktop.py
pyinstaller --noconfirm --onefile --name SSPS-Server --add-data "static;static" app.py
echo Done. Executables are in the dist folder.
