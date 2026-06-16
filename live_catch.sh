#!/bin/bash
LINECOUNT=$(wc -l < /var/log/nginx/mern_access.log)
while true; do
  NEWCOUNT=$(wc -l < /var/log/nginx/mern_access.log)
  if [ "$NEWCOUNT" -gt "$LINECOUNT" ]; then
    sed -n "$((LINECOUNT+1)),${NEWCOUNT}p" /var/log/nginx/mern_access.log | while read line; do
      if echo "$line" | grep -q "special-deals/requests" && ! echo "$line" | grep -q "curl"; then
        echo ""
        echo "========================================"
        echo ">>> REQUEST DETECTED <<<"
        echo "========================================"
        echo "$line"
        # Get the full voucher log
        echo ""
        echo "=== REQUEST BODY (Node log) ==="
        grep "VOUCHER" /root/.pm2/logs/prospct-backend-out.log | tail -5
        echo ""
        echo "=== FULL RESPONSE ==="
        # Check for the response status in PM2 logs after the request
        echo "Done at $(date)"
      fi
    done
  fi
  LINECOUNT=$NEWCOUNT
  sleep 2
done
