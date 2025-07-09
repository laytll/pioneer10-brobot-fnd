#!/bin/bash
# filepath: /Users/liamlayton/pythonYoloTest/stop.sh

echo "🛑 Stopping Pose Estimation App..."

# Stop React development server (port 3000)
echo "Stopping React frontend..."
lsof -ti:3000 | xargs kill -TERM 2>/dev/null
if [ $? -eq 0 ]; then
    echo "✅ React frontend stopped"
else
    echo "ℹ️  React frontend not running"
fi

# Stop Flask backend (port 5001)
echo "Stopping Flask backend..."
lsof -ti:5001 | xargs kill -TERM 2>/dev/null
if [ $? -eq 0 ]; then
    echo "✅ Flask backend stopped"
else
    echo "ℹ️  Flask backend not running"
fi

# Alternative port 5003 (if used)
lsof -ti:5002 | xargs kill -TERM 2>/dev/null

echo "🏁 All services stopped gracefully"