#!/bin/bash
# FinGuard AI - Stop All Services

echo "Stopping FinGuard AI services..."

# Stop backend
echo "🔧 Stopping FastAPI backend..."
pkill -f 'uvicorn backend.main' && echo "   ✅ Backend stopped" || echo "   ⚠️  Backend not running"

# Stop frontend
echo "🎨 Stopping SAP UI5 frontend..."
pkill -f 'python3 -m http.server 3000' && echo "   ✅ Frontend stopped" || echo "   ⚠️  Frontend not running"

# Stop database
echo "🗄️  Stopping PostgreSQL..."
docker compose down && echo "   ✅ Database stopped" || echo "   ⚠️  Database not running"

echo ""
echo "✅ All services stopped"
