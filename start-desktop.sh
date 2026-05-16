#!/bin/bash

# start-desktop.sh - One-click script to run the desktop app locally

echo "🚀 Setting up Desktop Environment..."

# 1. Install Root Dependencies (if missing)
echo "📦 Installing Dependencies..."
npm install
cd frontend && npm install
cd ..

# 2. Build Frontend (Production Mode)
echo "🏗️  Building Frontend..."
cd frontend && npm run build
cd ..

# 3. Launch Electron (in Production Mode)
echo "🖥️  Launching Desktop App..."
# Force NODE_ENV=production to ensure we load the built files, not localhost
NODE_ENV=production npm start
