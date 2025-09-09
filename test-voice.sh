#!/bin/bash

echo "🎤 Testing Jarvis-X Voice with espeak..."
echo ""

# Test espeak directly first
echo "1. Testing espeak directly:"
espeak "Hello, this is a direct espeak test" -s 140 -v en+f3 -p 50 -a 150 -g 5

echo ""
echo "2. Testing Jarvis-X voice system:"
echo ""

# Test voice status through Jarvis-X
timeout 15 bash -c '
echo "voice status" | npm start
' 2>/dev/null

echo ""
echo "3. Testing voice with different settings:"
echo ""

timeout 20 bash -c '
echo -e "voice speed 200\nvoice test Fast speech test\nexit" | npm start
' 2>/dev/null

echo ""
echo "🎉 Voice tests complete!"
