@echo off
REM Dev pipeline (alloy -> larvae -> rojo). Requires Node on PATH.
node "%~dp0dev-pipeline.js" %*
