#!/bin/bash
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  GeoFence POS — AI Offer System"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Installing dependencies..."
pip install -r requirements.txt -q

echo ""
echo "Starting server at http://localhost:8000"
echo ""
cd backend && python main.py
