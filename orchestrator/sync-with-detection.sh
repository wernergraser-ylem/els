#!/bin/bash
# Auto-Detection Sync Script

set -e
PROJECT_DIR="/var/www/whatiris"
ELS_DIR="${PROJECT_DIR}/.els"
MAC_CONTEXT_DIR="${HOME}/.els-context"
LOG_FILE="${ELS_DIR}/sync-$(date +%Y%m%d-%H%M%S).log"

echo "═══════════════════════════════════════════════════" | tee "${LOG_FILE}"
echo "🔄 SYNC WITH AUTO-DETECTION" | tee -a "${LOG_FILE}"
echo "═══════════════════════════════════════════════════" | tee -a "${LOG_FILE}"
echo "" | tee -a "${LOG_FILE}"

log() {
  TIMESTAMP=$(date +'%Y-%m-%d %H:%M:%S')
  echo "[$TIMESTAMP] $1" | tee -a "${LOG_FILE}"
}

# PHASE 1: DETECT
log "🔍 PHASE 1: Detecting project..."
cd "${PROJECT_DIR}"
node "${ELS_DIR}/detect-project.js" "${PROJECT_DIR}" >> "${LOG_FILE}" 2>&1 || true
log "✅ Detection complete"

# PHASE 2: LOAD CONTEXT
log ""
log "📂 PHASE 2: Loading context..."
node "${ELS_DIR}/load-context.js" >> "${LOG_FILE}" 2>&1
log "✅ Context loaded"

# PHASE 3: PUSH TO MAC
log ""
log "📤 PHASE 3: Pushing to Mac..."
mkdir -p "${MAC_CONTEXT_DIR}"

PUSH_COUNT=0
for file in ELS-ACTIVE-CONTEXT.md PHASE-*-COMPLETION-REPORT.md; do
  if ls "${PROJECT_DIR}"/$file 1> /dev/null 2>&1; then
    cp "${PROJECT_DIR}"/$file "${MAC_CONTEXT_DIR}/" 2>/dev/null && {
      log "  ✅ Pushed: $file"
      ((PUSH_COUNT++))
    } || true
  fi
done

[ -f "${ELS_DIR}/.metadata.json" ] && cp "${ELS_DIR}/.metadata.json" "${MAC_CONTEXT_DIR}/" 2>/dev/null

log "✅ Pushed ${PUSH_COUNT} files to Mac"

# PHASE 4: PULL FROM MAC
log ""
log "📥 PHASE 4: Pulling from Mac..."
PULL_COUNT=0
if [ -d "${MAC_CONTEXT_DIR}" ]; then
  for file in "${MAC_CONTEXT_DIR}"/*.md; do
    [ -f "${file}" ] && {
      cp "${file}" "${PROJECT_DIR}/" 2>/dev/null && {
        log "  ✅ Pulled: $(basename ${file})"
        ((PULL_COUNT++))
      } || true
    }
  done
  log "✅ Pulled ${PULL_COUNT} files from Mac"
fi

# PHASE 5: SYNC REPORT
cat > "${ELS_DIR}/.sync-report.json" << EOF
{
  "timestamp": "$(date -u +'%Y-%m-%dT%H:%M:%SZ')",
  "status": "COMPLETE",
  "filesProcessed": {
    "pushed": ${PUSH_COUNT},
    "pulled": ${PULL_COUNT}
  }
}
EOF

log ""
log "═══════════════════════════════════════════════════"
log "🟢 SYNC COMPLETE!"
log "   Pushed: ${PUSH_COUNT} | Pulled: ${PULL_COUNT}"
log "═══════════════════════════════════════════════════"
