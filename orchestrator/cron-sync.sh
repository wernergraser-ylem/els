#!/bin/bash
cd /var/www/whatiris

# Run Smart Orchestrator (combines detect + intent + context + sync)
node /var/www/whatiris/.els/smart-orchestrator.js >> /var/www/whatiris/.els/cron-sync.log 2>&1

# Run sync script after orchestrator
/var/www/whatiris/.els/sync-with-detection.sh >> /var/www/whatiris/.els/cron-sync.log 2>&1
