#!/usr/bin/env bash
set -e

echo "⬇  Pulling latest changes..."
git pull

echo "📦  Installing dependencies..."
npm install

echo "🚀  Starting dev server..."
npm run dev
