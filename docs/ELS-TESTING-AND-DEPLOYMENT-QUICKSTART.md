# 🚀 ELS DASHBOARD - TESTING & DEPLOYMENT QUICKSTART

**Status:** Ready to Test & Deploy
**Time Required:** ~45 minutes
**Difficulty:** Easy (Scripts automated!)

---

## 📋 PREREQUISITES

```bash
# Required:
✅ Node.js v18+ installed
✅ npm installed
✅ API running on port 3001
✅ PM2 installed (for production)
✅ Nginx installed (for production)
✅ SSL certificate (for production)

# Check:
node --version    # Should be v18+
npm --version     # Should be v8+
pm2 --version     # Should be v5+
nginx -v          # Should be v1.18+
```

---

## 🧪 PART 1: LOCAL TESTING (15 MIN)

### Step 1: Run Full Integration Test

```bash
cd /var/www/whatiris

# Run comprehensive test suite
./scripts/test-full-integration.sh
```

**Expected Output:**
```
════════════════════════════════════════════════════════════
🧪 FULL INTEGRATION TEST
════════════════════════════════════════════════════════════

[1/8] Testing React Build...
✅ React build exists

[2/8] Testing API Server...
✅ API running on port 3001

[3/8] Testing ML Orchestrator...
✅ Orchestrator file exists

[4/8] Testing Orchestration State...
✅ Orchestration state exists

[5/8] Testing Dashboard Metrics Endpoint...
✅ Metrics endpoint returns valid JSON

[6/8] Testing Orchestrate Endpoint...
✅ Orchestrate endpoint returns valid JSON

[7/8] Testing Port Availability...
✅ Port 3000 available for dashboard

[8/8] Testing Dashboard API Route...
✅ Dashboard route file exists

════════════════════════════════════════════════════════════
📊 TEST RESULTS SUMMARY
════════════════════════════════════════════════════════════

  ✅ React Build
  ✅ API Server
  ✅ ML Orchestrator
  ✅ Orchestration State
  ✅ Dashboard Metrics
  ✅ Orchestrate Endpoint
  ✅ Port 3000
  ✅ Dashboard Route

Statistics:
  Total Tests: 8
  Passed: 8
  Warnings: 0
  Failed: 0

✅ ALL TESTS PASSED! Ready for deployment.
```

### Step 2: Test API Connection

```bash
./scripts/test-api-connection.sh
```

**Expected Output:**
```
════════════════════════════════════════════════════════════
🌐 ELS DASHBOARD - API CONNECTION TEST
════════════════════════════════════════════════════════════

🔍 Checking if API is running...
✅ API responding on port 3001

🏥 Testing GET /api/learning/health...
✅ Health check OK
{
  "status": "ok",
  "service": "Error Learning System",
  "version": "1.0.0"
}

📊 Testing GET /api/learning/dashboard/metrics...
✅ Metrics endpoint OK
{
  "metrics": {...},
  "prediction": {...},
  "lastUpdate": "2025-11-16T20:00:00.000Z"
}

🔮 Testing POST /api/learning/orchestrate...
✅ Orchestrate endpoint OK
{
  "status": "success",
  "message": "Orchestrator triggered successfully",
  "timestamp": "2025-11-16T20:00:00.000Z"
}

✅ API connection tests complete!
```

### Step 3: Build & Test React Dashboard (Optional)

```bash
./scripts/test-els-dashboard.sh
```

This will:
1. Build React app (`npm run build`)
2. Verify build files exist
3. Start local preview server
4. Open in browser for manual testing

**Manual Testing Checklist:**

When the dashboard opens in your browser, verify:

```
Browser Tests:
  ☐ Dashboard loads (http://localhost:4173)
  ☐ Login page shows
  ☐ Login with: admin / password123
  ☐ Redirects to dashboard
  ☐ Metrics display correctly
  ☐ Predictions panel shows
  ☐ Click "Manual Trigger" button
  ☐ See new predictions after trigger
  ☐ Logout button works
  ☐ Responsive design (open DevTools, toggle mobile view)
  ☐ No console errors (F12 → Console tab)
```

---

## 🔧 TROUBLESHOOTING TESTS

### Problem: "API not running"

```bash
# Check if API is running
pm2 list

# If not running, start it
cd /var/www/whatiris/apps/api-gateway
pm2 start src/server.js --name els-api

# Or run directly (for debugging)
node src/server.js
```

### Problem: "React build missing"

```bash
# Navigate to React project
cd /var/www/whatiris/els-dashboard-react

# Install dependencies (if needed)
npm install

# Build
npm run build

# Verify dist/ created
ls -lh dist/
```

### Problem: "Dashboard endpoints not available"

```bash
# API needs to be restarted to load new routes
pm2 restart els-api

# Or restart manually
pm2 delete els-api
pm2 start apps/api-gateway/src/server.js --name els-api

# Verify routes registered
curl http://localhost:3001/api/learning/health | jq .endpoints
```

### Problem: "Orchestration state missing"

```bash
# Run orchestrator once to create state
node /var/www/whatiris/.els/smart-orchestrator.js

# Verify state created
cat /var/www/whatiris/.els/.orchestration-state.json | jq .
```

---

## 🚀 PART 2: PRODUCTION DEPLOYMENT (30 MIN)

### Quick Deployment (If Everything Tests OK)

```bash
cd /var/www/whatiris

# 1. Build React app for production
cd els-dashboard-react
npm run build

# 2. Copy to web server directory
sudo mkdir -p /var/www/getvia.at/els/dashboard
sudo cp -r dist/* /var/www/getvia.at/els/dashboard/
sudo chown -R www-data:www-data /var/www/getvia.at/els/dashboard

# 3. Update Nginx config (see below)

# 4. Test and reload Nginx
sudo nginx -t
sudo systemctl reload nginx

# 5. Restart API (to load dashboard routes)
pm2 restart els-api

# 6. Verify deployment
curl -I https://getvia.at/els/dashboard/login
curl https://getvia.at/api/learning/dashboard/metrics
```

### Nginx Configuration

**File:** `/etc/nginx/sites-available/getvia.at`

Add these location blocks to your existing server configuration:

```nginx
server {
    listen 443 ssl http2;
    server_name getvia.at www.getvia.at;

    # ... existing SSL config ...

    # ELS Dashboard - Static Files
    location /els/dashboard {
        alias /var/www/getvia.at/els/dashboard;
        try_files $uri $uri/ /els/dashboard/index.html;

        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # ELS API - Node.js Backend
    location /api/learning/ {
        proxy_pass http://localhost:3001/api/learning/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Timeouts for orchestrator
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # ... rest of existing config ...
}
```

**Then reload:**

```bash
# Test config
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

---

## ✅ VERIFICATION CHECKLIST

### After Deployment, Verify:

```bash
# 1. Dashboard loads
curl -I https://getvia.at/els/dashboard/login
# Expected: 200 OK

# 2. API metrics endpoint
curl https://getvia.at/api/learning/dashboard/metrics
# Expected: JSON with metrics

# 3. Browser test
# Open: https://getvia.at/els/dashboard/login
# Login: admin / password123
# Verify: Dashboard loads, metrics show, manual trigger works

# 4. No errors in logs
sudo tail -f /var/log/nginx/error.log
pm2 logs els-api --lines 50

# 5. Monitor performance
pm2 monit
```

---

## 📊 PRODUCTION TESTING CHECKLIST

```
Infrastructure:
  ☐ Nginx running (systemctl status nginx)
  ☐ API running (pm2 list)
  ☐ SSL certificate valid (curl -I https://getvia.at)
  ☐ Ports accessible (3001 internally, 443 externally)

Deployment:
  ☐ React build copied to /var/www/getvia.at/els/dashboard/
  ☐ Permissions correct (www-data:www-data)
  ☐ Nginx config updated
  ☐ Nginx reloaded (no errors)
  ☐ API restarted (pm2 restart els-api)

Functionality:
  ☐ https://getvia.at/els/dashboard/login → Loads
  ☐ Login works (admin / password123)
  ☐ Dashboard displays metrics
  ☐ Predictions panel shows
  ☐ Manual Trigger button works
  ☐ Auto-refresh working (30s)
  ☐ Logout works

Performance:
  ☐ Page load < 2 seconds
  ☐ No console errors
  ☐ No 404s in network tab
  ☐ API responses < 500ms
  ☐ Manual trigger < 5 seconds

Security:
  ☐ HTTPS working
  ☐ No mixed content warnings
  ☐ API key authentication working
  ☐ No sensitive data in console
  ☐ CSP headers configured (optional)

Mobile:
  ☐ Responsive design works
  ☐ Touch interactions work
  ☐ All features accessible
```

---

## 🔄 ROLLBACK PROCEDURE

If something goes wrong:

```bash
# 1. Stop serving new version
sudo rm -rf /var/www/getvia.at/els/dashboard/*

# 2. Restore from backup (if you made one)
sudo cp -r /var/backups/els-dashboard-backup-* /var/www/getvia.at/els/dashboard/

# 3. Reload Nginx
sudo systemctl reload nginx

# 4. Restart API
pm2 restart els-api

# 5. Verify
curl -I https://getvia.at/els/dashboard/login
```

---

## 📈 MONITORING & MAINTENANCE

### Daily Checks

```bash
# Check API status
pm2 status

# Check API logs
pm2 logs els-api --lines 20

# Check Nginx logs
sudo tail -20 /var/log/nginx/access.log | grep "/els/dashboard"

# Check disk space
df -h /var/www/getvia.at

# Check memory usage
free -h
```

### Weekly Checks

```bash
# Update dependencies
cd /var/www/whatiris/els-dashboard-react
npm outdated
npm update

# Rebuild if needed
npm run build

# Rotate logs
pm2 flush

# Check SSL certificate expiry
sudo certbot certificates
```

### Monthly Checks

```bash
# System updates
sudo apt update && sudo apt upgrade

# PM2 updates
npm update -g pm2
pm2 update

# Backup orchestration state
cp /var/www/whatiris/.els/.orchestration-state.json \
   /var/backups/orchestration-state-$(date +%Y%m%d).json

# Review analytics
curl https://getvia.at/api/learning/dashboard/metrics | jq .
```

---

## 🎯 QUICK REFERENCE

### Essential Commands

```bash
# Start API
pm2 start /var/www/whatiris/apps/api-gateway/src/server.js --name els-api

# Restart API
pm2 restart els-api

# View API logs
pm2 logs els-api

# Build React
cd /var/www/whatiris/els-dashboard-react && npm run build

# Test locally
npm run preview

# Deploy
sudo cp -r dist/* /var/www/getvia.at/els/dashboard/

# Reload Nginx
sudo systemctl reload nginx

# Test production
curl https://getvia.at/els/dashboard/login
```

### Useful URLs

```
Local Development:
  http://localhost:4173/login (React preview)
  http://localhost:3001/api/learning/health (API health)

Production:
  https://getvia.at/els/dashboard/login (Dashboard)
  https://getvia.at/api/learning/dashboard/metrics (API)
  https://getvia.at/api/learning/health (Health check)
```

---

## 🎉 SUCCESS!

If all tests pass and deployment succeeds:

```
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🎉 ELS DASHBOARD DEPLOYED SUCCESSFULLY! 🎉             ║
║                                                           ║
║   ✅ Tests: PASSED                                       ║
║   ✅ Build: COMPLETE                                     ║
║   ✅ Deployment: LIVE                                    ║
║   ✅ API: RUNNING                                        ║
║   ✅ Nginx: CONFIGURED                                   ║
║                                                           ║
║   Access: https://getvia.at/els/dashboard                ║
║   Login: admin / password123                             ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
```

---

**Created:** 2025-11-16
**Status:** Production-Ready
**Scripts:** `/var/www/whatiris/scripts/test-*.sh`
**Documentation:** Complete

*Generated by Claude Code - ELS Testing & Deployment Quickstart v1.0*
