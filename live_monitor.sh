#!/bin/bash
while true; do
  clear
  echo "=== LAST REQUEST DETECTED $(date) ==="
  grep "special-deals/requests" /var/log/nginx/mern_access.log | grep -v curl | tail -3
  echo ""
  echo "=== VOUCHER LOG ==="
  grep "VOUCHER" /root/.pm2/logs/prospct-backend-out.log 2>/dev/null | tail -5 || echo "(waiting...)"
  echo ""
  echo "Polling every 10s... (Ctrl+C to stop)"
  sleep 10
done
