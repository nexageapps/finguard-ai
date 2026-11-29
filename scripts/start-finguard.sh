#!/bin/bash
# FinGuard AI - Complete Startup Script
# Starts database, backend API, and SAP UI5 frontend

set -e

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║          Starting FinGuard AI - Full Stack                   ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Check prerequisites
command -v docker >/dev/null 2>&1 || { echo "❌ Error: docker is required but not installed."; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo "❌ Error: python3 is required but not installed."; exit 1; }

# 1. Start PostgreSQL
echo "1️⃣  Starting PostgreSQL database..."
docker compose up -d db
echo "   Waiting for database to be ready..."
sleep 15

# Check database is running
if docker compose ps | grep -q "db.*Up.*healthy"; then
    echo "   ✅ Database running"
else
    echo "   ⚠️  Database starting (may take a moment)"
fi

# 2. Load sample data
echo ""
echo "2️⃣  Loading sample invoice data..."
if cat infra/postgres/sample_data.sql | docker compose exec -T db psql -U finguard -d finguard > /dev/null 2>&1; then
    echo "   ✅ Sample data loaded (5 cases, 12 signals)"
else
    echo "   ⚠️  Sample data may already exist"
fi

# 3. Setup Python environment
echo ""
echo "3️⃣  Setting up Python environment..."
if [ ! -d ".venv" ]; then
    echo "   Creating virtual environment..."
    python3 -m venv .venv
fi

source .venv/bin/activate

# Install dependencies quietly
echo "   Installing dependencies..."
pip install -q -e ".[dev,agents,db]"
echo "   ✅ Dependencies installed"

# 4. Start backend
echo ""
echo "4️⃣  Starting FastAPI backend..."
# Kill existing backend if running
pkill -f 'uvicorn backend.main' 2>/dev/null || true

nohup uvicorn backend.main:app --host 0.0.0.0 --port 8000 > backend.log 2>&1 &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

# Wait for backend to start
sleep 3

if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    echo "   ✅ Backend running on port 8000"
else
    echo "   ⚠️  Backend starting (may take a moment)"
fi

# 5. Start frontend
echo ""
echo "5️⃣  Starting SAP UI5 frontend..."
# Kill existing frontend if running
pkill -f 'python3 -m http.server 3000' 2>/dev/null || true

cd frontend/webapp
nohup python3 -m http.server 3000 > ../../frontend.log 2>&1 &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"
cd ../..

sleep 2
echo "   ✅ Frontend running on port 3000"

# Summary
echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║          ✅ FinGuard AI is now running!                      ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "🎨 SAP UI5 Frontend:    http://localhost:3000"
echo "🔧 FastAPI Backend:     http://localhost:8000"
echo "📚 API Documentation:   http://localhost:8000/docs"
echo "🗄️  PostgreSQL:          localhost:5432"
echo ""
echo "📊 Sample Data:"
echo "   • 5 Fraud Cases (high/medium/low risk)"
echo "   • 12 Fraud Signals"
echo "   • 3 Intelligence Sources"
echo ""
echo "📋 Logs:"
echo "   • Backend:  tail -f backend.log"
echo "   • Frontend: tail -f frontend.log"
echo "   • Database: docker compose logs -f db"
echo ""
echo "🛑 Stop all services:"
echo "   ./stop-finguard.sh"
echo "   or manually:"
echo "   docker compose down"
echo "   kill $BACKEND_PID $FRONTEND_PID"
echo ""
echo "🚀 Open UI: http://localhost:3000"
echo ""
