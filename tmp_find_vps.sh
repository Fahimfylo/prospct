#!/bin/bash
sshpass -p 'nEwRoo7t' ssh -o StrictHostKeyChecking=no root@109.199.103.178 'cd /var/PROSPCT && screen -dmS companies-build node server/scripts/populateCompaniesCache.js && echo "Screen session started"'
