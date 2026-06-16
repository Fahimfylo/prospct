#!/bin/bash
# Poll for new requests to /admin/special-deals/requests
# Excludes curl test requests

LAST_LINE=$(wc -l < /var/log/nginx/mern_access.log)

while true; do
  CURRENT_LINE=$(wc -l < /var/log/nginx/mern_access.log)
  if [ "$CURRENT_LINE" -gt "$LAST_LINE" ]; then
    sed -n "$((LAST_LINE+1)),${CURRENT_LINE}p" /var/log/nginx/mern_access.log | while read line; do
      if echo "$line" | grep -q "special-deals/requests" && ! echo "$line" | grep -q "curl"; then
        echo ""
        echo "========================================"
        echo ">>> NEW EXTERNAL REQUEST CAPTURED <<<"
        echo "========================================"
        echo "$line"
        echo ""
        echo "=== NODE LOG (VOUCHER) ==="
        tail -5 /root/.pm2/logs/prospct-backend-out.log | grep -i voucher || echo "(no VOUCHER log yet - check /root/.pm2/logs/prospct-backend-out.log)"
        echo ""
      fi
    done
  fi
  LAST_LINE=$CURRENT_LINE
  sleep 5
done
