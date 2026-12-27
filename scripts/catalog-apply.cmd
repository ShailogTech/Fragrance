@echo off
cd /d "%~dp0.."
echo APPLY Sri Fragrance verified photo repairs and hidden product drafts
echo This writes to the configured store database after a catalog-only backup.
echo Existing price and stock remain unchanged. New drafts remain hidden.
node --env-file=.env scripts/import-product-catalog.mjs --apply
echo.
echo Exit code: %errorlevel%
pause
