#!/bin/bash
sshpass -p 'nEwRoo7t' ssh -o StrictHostKeyChecking=no -o ConnectTimeout=10 root@109.199.103.178 '
echo "=== screen list ==="
screen -list
echo "=== node procs ==="
ps aux | grep populateCompanies | grep -v grep
echo "=== companies_cache ==="
mongosh "mongodb://ProspctAdmin:Prospct.io%40007@127.0.0.1:27017/prospct?authSource=admin" --quiet --eval "print(db.companies_cache.countDocuments())"
echo "=== mongo ops ==="
mongosh "mongodb://ProspctAdmin:Prospct.io%40007@127.0.0.1:27017/prospct?authSource=admin" --quiet --eval "db.currentOp().inprog.forEach(function(op){if(op.ns&&op.ns.includes(\"prospct\")&&op.op===\"command\")print(op.opid+\" \"+Math.floor(op.secs_running/60)+\"min\")})"
' 2>&1