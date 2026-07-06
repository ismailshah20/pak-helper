#!/bin/bash
echo "=== Starting dev server on port 4000 ==="
npx next dev --port 4000 &
SERVER_PID=$!

echo "Waiting 25 seconds for server to compile..."
for i in $(seq 1 25); do
  sleep 1
  HTTP=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 http://localhost:4000 2>/dev/null)
  if [ "$HTTP" != "000" ]; then
    echo "Server ready at second $i (HTTP $HTTP)"
    break
  fi
done

echo ""
echo "=== Testing chat API: NUST admission ==="
RESPONSE=$(curl -s --max-time 60 -X POST http://localhost:4000/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"NUST admission open hai?"}]}' 2>&1)

echo "Response: $RESPONSE"

echo ""
echo "=== Testing chat API: Job search ==="
RESPONSE2=$(curl -s --max-time 60 -X POST http://localhost:4000/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"Karachi mein software engineering jobs dhundo."}]}' 2>&1)

echo "Response2: $RESPONSE2"

echo ""
echo "=== Killing server ==="
kill $SERVER_PID 2>/dev/null
echo "Done"
