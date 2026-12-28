@echo off
cd /d "%~dp0.."
echo DRY RUN - no catalog writes. Includes owner-approved distinct photographed SKUs.
node --env-file=.env scripts/publish-photographed-catalog.mjs --allow-distinct-photographed-skus
pause
