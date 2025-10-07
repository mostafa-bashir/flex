#!/bin/bash

# Start development servers for both backend and frontend

echo "🚀 Starting Reviews Dashboard Development Servers"
echo "================================================"

# Function to start backend
start_backend() {
    echo "📦 Starting Backend Server..."
    cd backend
    npm install
    npm run dev &
    BACKEND_PID=$!
    cd ..
}

# Function to start frontend
start_frontend() {
    echo "⚛️  Starting Frontend Server..."
    cd frontend
    npm install
    npm run dev &
    FRONTEND_PID=$!
    cd ..
}

# Start both servers
start_backend
sleep 3
start_frontend

echo ""
echo "✅ Development servers started!"
echo "📊 Backend API: http://localhost:3001"
echo "🌐 Frontend App: http://localhost:3000"
echo ""
echo "Press Ctrl+C to stop all servers"

# Wait for user to stop
wait
