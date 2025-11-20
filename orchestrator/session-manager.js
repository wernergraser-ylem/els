// ==================================================
// FILE: /var/www/whatiris/.els/session-manager.js
// ==================================================
// Session Management: Save, Load, Compare, Predict
// ==================================================

const fs = require('fs');
const path = require('path');

class SessionManager {
  constructor(sessionsDir = path.join(process.env.HOME || '/root', '.els-context', 'sessions')) {
    this.sessionsDir = sessionsDir;
    this.indexPath = path.join(this.sessionsDir, 'index.json');

    // Create directory if not exists
    if (!fs.existsSync(this.sessionsDir)) {
      fs.mkdirSync(this.sessionsDir, { recursive: true });
      console.log(`📁 Created sessions directory: ${this.sessionsDir}`);
    }
  }

  // ==================================================
  // SAVE SESSION
  // ==================================================

  saveSession(sessionData) {
    console.log('\n💾 Saving session...');

    try {
      const sessionId = sessionData.sessionId || `ses_${Date.now()}`;
      const filename = `${sessionId}.json`;
      const filepath = path.join(this.sessionsDir, filename);

      // Save session file
      fs.writeFileSync(filepath, JSON.stringify(sessionData, null, 2));
      console.log(`   ✅ Session saved: ${filename}`);

      // Update index
      this.updateIndex(sessionData);

      return { success: true, sessionId };
    } catch (err) {
      console.error(`   ❌ Error saving session: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  updateIndex(sessionData) {
    try {
      let index = [];

      if (fs.existsSync(this.indexPath)) {
        index = JSON.parse(fs.readFileSync(this.indexPath, 'utf-8'));
      }

      const indexEntry = {
        sessionId: sessionData.sessionId,
        timestamp: sessionData.timestamp,
        project: sessionData.project,
        feature: sessionData.feature,
        intent: sessionData.intent,
        duration: sessionData.duration,
        filesCount: sessionData.filesEdited?.length || 0,
        errorCount: sessionData.errorCount || 0,
        fixCount: sessionData.fixCount || 0
      };

      // Add to beginning (newest first)
      index.unshift(indexEntry);

      // Keep only last 50 sessions in index
      index = index.slice(0, 50);

      fs.writeFileSync(this.indexPath, JSON.stringify(index, null, 2));
      console.log(`   ✅ Index updated (${index.length} sessions)`);
    } catch (err) {
      console.error(`   ⚠️  Error updating index: ${err.message}`);
    }
  }

  // ==================================================
  // LOAD SESSIONS
  // ==================================================

  loadSessions(project, limit = 5) {
    console.log(`\n📂 Loading previous sessions for: ${project}`);

    try {
      if (!fs.existsSync(this.indexPath)) {
        console.log(`   ℹ️  No sessions found (first time?)`);
        return [];
      }

      const index = JSON.parse(fs.readFileSync(this.indexPath, 'utf-8'));

      // Filter by project
      const projectSessions = index.filter(s => s.project === project);

      // Take latest N
      const recentIndices = projectSessions.slice(0, limit);

      // Load full data
      const sessions = recentIndices.map(idx => {
        try {
          const filepath = path.join(this.sessionsDir, `${idx.sessionId}.json`);
          return JSON.parse(fs.readFileSync(filepath, 'utf-8'));
        } catch (err) {
          console.warn(`   ⚠️  Could not load session ${idx.sessionId}`);
          return null;
        }
      }).filter(s => s !== null);

      console.log(`   ✅ Loaded ${sessions.length} sessions`);
      return sessions;
    } catch (err) {
      console.error(`   ❌ Error loading sessions: ${err.message}`);
      return [];
    }
  }

  loadLastSession(project) {
    console.log(`\n📂 Loading last session for: ${project}`);

    const sessions = this.loadSessions(project, 1);
    return sessions.length > 0 ? sessions[0] : null;
  }

  // ==================================================
  // COMPARE SESSIONS
  // ==================================================

  compareSessions(lastSession, currentState) {
    console.log('\n🔍 Comparing with last session...');

    if (!lastSession) {
      console.log(`   ℹ️  No previous session to compare`);
      return { isNew: true, similarity: 0 };
    }

    // Feature match
    const featureMatch = lastSession.feature === currentState.feature;
    console.log(`   ${featureMatch ? '✅' : '❌'} Feature: ${lastSession.feature} vs ${currentState.feature}`);

    // Intent match
    const intentMatch = lastSession.intent === currentState.intent;
    console.log(`   ${intentMatch ? '✅' : '❌'} Intent: ${lastSession.intent} vs ${currentState.intent}`);

    // Files similarity
    const filesInCommon = (lastSession.filesEdited || []).filter(f =>
      (currentState.filesEdited || []).includes(f)
    );
    const filesSimilarity = filesInCommon.length /
      Math.max((lastSession.filesEdited || []).length, (currentState.filesEdited || []).length || 1);
    console.log(`   📄 Files: ${Math.round(filesSimilarity * 100)}% match`);

    // Overall similarity
    const weights = { feature: 0.4, intent: 0.2, files: 0.4 };
    const overall = (
      (featureMatch ? 1 : 0) * weights.feature +
      (intentMatch ? 1 : 0) * weights.intent +
      filesSimilarity * weights.files
    );

    const isNew = overall < 0.4;

    console.log(`   🎯 Overall Similarity: ${Math.round(overall * 100)}%`);
    console.log(`   ${isNew ? '🆕' : '🔄'} Status: ${isNew ? 'NEW work' : 'CONTINUING'}`);

    return {
      isNew,
      similarity: overall,
      matches: { featureMatch, intentMatch, filesSimilarity }
    };
  }

  // ==================================================
  // MAKE PREDICTIONS
  // ==================================================

  makePredictions(lastSession, similarity) {
    console.log('\n🔮 Making predictions...');

    const predictions = {
      likelyProblems: [],
      recommendedActions: [],
      confidence: similarity
    };

    if (similarity > 0.7) {
      console.log(`   🎯 High similarity (${Math.round(similarity * 100)}%) - Strong predictions!`);

      // Predict errors
      if (lastSession.errors && lastSession.errors.length > 0) {
        predictions.likelyProblems = lastSession.errors.slice(0, 3).map((err, idx) => ({
          rank: idx + 1,
          message: err.message,
          probability: similarity,
          suggestedFix: `Apply fix from last session (worked before!)`
        }));
        console.log(`   ⚠️  Likely errors: ${predictions.likelyProblems.length}`);
      }

      // Recommend actions
      if (lastSession.commandsRun && lastSession.commandsRun.length > 0) {
        predictions.recommendedActions.push(
          `1. Try: ${lastSession.commandsRun[0]} (worked last time)`
        );
      }

      if (lastSession.filesEdited && lastSession.filesEdited.length > 0) {
        predictions.recommendedActions.push(
          `2. Edit: ${lastSession.filesEdited.join(", ")}`
        );
      }

      predictions.recommendedActions.push(
        `3. Watch for: ${predictions.likelyProblems.map(p => p.message).join("; ")}`
      );

      console.log(`   💡 Recommendations: ${predictions.recommendedActions.length}`);
    } else if (similarity > 0.4) {
      console.log(`   ⚠️  Medium similarity (${Math.round(similarity * 100)}%) - General hints`);
      predictions.recommendedActions.push(
        "Partial similarity detected - some patterns might apply"
      );
    } else {
      console.log(`   ℹ️  Low similarity (${Math.round(similarity * 100)}%) - Likely new work`);
    }

    return predictions;
  }

  // ==================================================
  // FULL WORKFLOW
  // ==================================================

  async analyzeCurrentSession(project, currentState) {
    console.log('\n' + '═'.repeat(60));
    console.log('🔄 SESSION MANAGER - FULL ANALYSIS');
    console.log('═'.repeat(60));

    // Load previous sessions
    const previousSessions = this.loadSessions(project, 3);
    const lastSession = previousSessions.length > 0 ? previousSessions[0] : null;

    // Compare
    const comparison = this.compareSessions(lastSession, currentState);

    // Predict
    const predictions = this.makePredictions(lastSession, comparison.similarity);

    // Return full analysis
    return {
      lastSession,
      previousSessions,
      comparison,
      predictions
    };
  }
}

// ==================================================
// CLI EXECUTION
// ==================================================

if (require.main === module) {
  const manager = new SessionManager();

  // Example current state
  const currentState = {
    project: "ELS",
    feature: "ErrorController",
    intent: "CODE",
    filesEdited: [
      "src/controllers/ErrorController.js",
      "src/services/ErrorCaptureService.js"
    ]
  };

  // Create sample session to save
  const sampleSession = {
    sessionId: `ses_${Date.now()}`,
    timestamp: new Date().toISOString(),
    duration: 120,
    project: "ELS",
    feature: "ErrorController",
    intent: "CODE",
    filesEdited: [
      "src/controllers/ErrorController.js",
      "src/services/ErrorCaptureService.js"
    ],
    errorCount: 1,
    fixCount: 1,
    errors: [
      {
        message: "Cannot find module ErrorCaptureService",
        file: "ErrorController.js"
      }
    ],
    fixes: [
      { solution: "Added import from '../services/ErrorCaptureService'" }
    ],
    commandsRun: ["npm test", "npm run build"]
  };

  // Save session
  manager.saveSession(sampleSession);

  // Analyze current session
  manager.analyzeCurrentSession("ELS", currentState).then(analysis => {
    console.log('\n' + '═'.repeat(60));
    console.log('📊 ANALYSIS COMPLETE');
    console.log('═'.repeat(60));
    console.log(`\n✅ Status: Ready for next session!`);
  });
}

module.exports = { SessionManager };
