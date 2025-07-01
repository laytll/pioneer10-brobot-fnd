#!/bin/bash

echo "🚀 Starting Pose Estimation App..."

# Check if Node.js is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm not found. Please install Node.js first."
    exit 1
fi

# Check if Python is installed
if ! command -v python &> /dev/null; then
    echo "❌ python not found. Please install Python first."
    exit 1
fi

# Install frontend dependencies if needed
if [ ! -d "frontend/node_modules" ]; then
    echo "📦 Installing frontend dependencies..."
    cd frontend && npm install && cd ..
fi

echo "🏗️  Starting Flask backend on port 5002..."
python app.py &
BACKEND_PID=$!

# Wait a moment for backend to start
sleep 3

echo "⚛️  Starting React frontend on port 3000..."
cd frontend && npm start &
FRONTEND_PID=$!

echo "✅ Both services started!"
echo "📱 Frontend: http://localhost:3000"
echo "🔧 Backend: http://localhost:5002"
echo ""
echo "Press Ctrl+C to stop both services..."

# Function to cleanup background processes
cleanup() {
    echo ""
    echo "🛑 Stopping services..."
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    exit 0
}

# Set trap to cleanup on script termination
trap cleanup INT TERM

# Wait for background processes
wait
