#!/bin/bash

echo "🧪 Testing Jarvis-X Features..."
echo ""

# Test 1: Basic conversation
echo "Test 1: Basic conversation and terminal persistence"
echo -e "hello\nwhat is 2+2\nstatus\nexit" | timeout 15 npm start
echo ""

# Test 2: File operations
echo "Test 2: File operations" 
echo -e "create file test123.txt with Hello from test\nlist files\nread file test123.txt\nexit" | timeout 15 npm start
echo ""

# Test 3: Voice toggle
echo "Test 3: Voice functionality"
echo -e "voice\nhello world\nvoice\nexit" | timeout 15 npm start
echo ""

# Verify created files
echo "📁 Checking created files:"
echo "Files in workspace:"
ls -la workspace/
echo ""

if [ -f "workspace/test123.txt" ]; then
    echo "✅ File creation test passed"
    echo "Content: $(cat workspace/test123.txt)"
else
    echo "❌ File creation test failed"
fi

echo ""
echo "🎉 Feature tests complete!"
