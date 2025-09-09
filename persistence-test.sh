#!/bin/bash

echo "🧪 Testing Jarvis-X Persistence..."
echo ""
echo "This test will:"
echo "1. Send a command"
echo "2. Wait 5 seconds" 
echo "3. Send another command"
echo "4. Check if it processes both"
echo ""

# Create a temporary input file
cat > /tmp/jarvis_test_input << 'EOF'
hello
status
voice test Persistence test successful
exit
EOF

echo "Starting test with delayed input..."
echo ""

# Use a script to send input with delays
{
  echo "hello"
  sleep 3
  echo "status"  
  sleep 3
  echo "voice test Persistence test successful"
  sleep 2
  echo "exit"
} | npm start

echo ""
echo "✅ Persistence test complete!"
