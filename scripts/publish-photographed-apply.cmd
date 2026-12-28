@echo off
cd /d "%~dp0.."
echo APPLY - publish owner-approved photographed products; preserve live inventory and prices.
node --env-file=.env scripts/publish-photographed-catalog.mjs --apply --allow-distinct-photographed-skus
pause
