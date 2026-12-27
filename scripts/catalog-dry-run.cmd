@echo off
cd /d "%~dp0.."
echo READ-ONLY Sri Fragrance catalog dry run
node --env-file=.env scripts/import-product-catalog.mjs
echo.
echo Exit code: %errorlevel%
pause
