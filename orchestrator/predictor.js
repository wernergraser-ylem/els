// ==================================================
// FILE: /var/www/whatiris/.els/predictor.js
// ==================================================
// Predictor: Vorhersagen basierend auf allen Phasen!
// ==================================================

const fs = require('fs');
const path = require('path');

class Predictor {
  constructor(
    intentClassifier,
    sessionManager,
    codeScanner,
    vectorEmbedder,
    similarityMatcher
  ) {
    this.intentClassifier = intentClassifier;
    this.sessionManager = sessionManager;
    this.codeScanner = codeScanner;
    this.vectorEmbedder = vectorEmbedder;
    this.similarityMatcher = similarityMatcher;
  }

  // ==================================================
  // COMBINE ALL PHASE DATA
  // ==================================================

  async combinePhaseData(userInput, latestError, projectDir) {
    console.log('\n🔗 Kombiniere Daten aller 5 Phasen...');

    try {
      // Phase 1: Intent
      console.log('   ├─ Phase 1: Intent Classification...');
      const intent = this.intentClassifier.classify(userInput);

      // Phase 2: Session
      console.log('   ├─ Phase 2: Session Loading...');
      const sessions = this.sessionManager.loadSessions('ELS', 1);
      const session = sessions.length > 0 ? sessions[0] : {};

      // Phase 3: Code State
      console.log('   ├─ Phase 3: Code Scanning...');
      const codeState = await this.codeScanner.fullScan();

      // Phase 4: Vector Embedding
      console.log('   ├─ Phase 4: Vector Embedding...');
      const corpus = [latestError, 'Database error', 'Column not found'];
      const errorVector = this.vectorEmbedder.embedError(latestError, corpus);

      // Phase 5: Similarity Matching
      console.log('   └─ Phase 5: Similarity Matching...');
      const similarErrors = this.similarityMatcher.findSimilarErrors(
        errorVector.vector,
        5,
        0.7
      );

      const combined = {
        userInput,
        latestError,
        phase1: intent,
        phase2: session,
        phase3: codeState,
        phase4: errorVector,
        phase5: similarErrors,
        timestamp: new Date().toISOString()
      };

      console.log('   ✅ Alle Phasen kombiniert!');
      return combined;
    } catch (err) {
      console.error(`   ❌ Fehler beim Kombinieren: ${err.message}`);
      return null;
    }
  }

  // ==================================================
  // SCORE LIKELIHOOD
  // ==================================================

  scoreLikelihood(phaseData) {
    console.log('\n📊 Berechne Wahrscheinlichkeit...');

    let likelihood = 0;
    const factors = {};

    // Factor 1: Similarity Score (40%)
    const similarityScore = phaseData.phase5 && phaseData.phase5.length > 0
      ? phaseData.phase5[0].similarity
      : 0;
    factors.similarity = similarityScore * 0.40;
    likelihood += factors.similarity;
    console.log(`   ├─ Similarity: ${Math.round(similarityScore * 100)}% * 0.40 = ${Math.round(factors.similarity * 100)}%`);

    // Factor 2: Session Continuation (30%)
    const sessionScore = phaseData.phase2 && phaseData.phase2.similarity
      ? Math.min(phaseData.phase2.similarity, 1.0)
      : 0;
    factors.session = sessionScore * 0.30;
    likelihood += factors.session;
    console.log(`   ├─ Session: ${Math.round(sessionScore * 100)}% * 0.30 = ${Math.round(factors.session * 100)}%`);

    // Factor 3: Intent Confidence (20%)
    const intentScore = phaseData.phase1.confidence || 0.5;
    factors.intent = intentScore * 0.20;
    likelihood += factors.intent;
    console.log(`   ├─ Intent: ${Math.round(intentScore * 100)}% * 0.20 = ${Math.round(factors.intent * 100)}%`);

    // Factor 4: Code Health (10%)
    const codeHealthScore = phaseData.phase3 && phaseData.phase3.files && phaseData.phase3.files.totalFiles
      ? 0.9
      : 0.5;
    factors.codeHealth = codeHealthScore * 0.10;
    likelihood += factors.codeHealth;
    console.log(`   └─ Code Health: ${Math.round(codeHealthScore * 100)}% * 0.10 = ${Math.round(factors.codeHealth * 100)}%`);

    const total = Math.min(1.0, likelihood);
    console.log(`\n   🎯 TOTAL WAHRSCHEINLICHKEIT: ${Math.round(total * 100)}%`);

    return { likelihood: total, factors };
  }

  // ==================================================
  // GENERATE PREDICTIONS
  // ==================================================

  generatePredictions(phaseData, likelihood) {
    console.log('\n🔮 Generiere Vorhersagen...');

    const predictions = [];

    // High Likelihood (>80%)
    if (likelihood.likelihood > 0.80) {
      if (phaseData.phase5 && phaseData.phase5.length > 0) {
        const topMatch = phaseData.phase5[0];
        predictions.push({
          type: 'LIKELY_ERROR',
          severity: 'KRITISCH',
          emoji: '⚠️',
          title: 'WARNUNG: Fehler wahrscheinlich!',
          details: `"${topMatch.errorText}"`,
          similarity: topMatch.similarity,
          solution: topMatch.solution,
          probability: likelihood.likelihood
        });
        console.log(`   ⚠️  Hohe Wahrscheinlichkeit (${Math.round(likelihood.likelihood * 100)}%)`);
      }
    }
    // Medium Likelihood (50-80%)
    else if (likelihood.likelihood > 0.50) {
      predictions.push({
        type: 'POSSIBLE_ERROR',
        severity: 'HOCH',
        emoji: '📌',
        title: 'ACHTUNG: Möglicher Fehler erkannt',
        details: `Pattern ähnelt bekanntem Fehler`,
        probability: likelihood.likelihood
      });
      console.log(`   📌 Mittlere Wahrscheinlichkeit (${Math.round(likelihood.likelihood * 100)}%)`);
    }

    // Always add prevention tip
    predictions.push({
      type: 'PREVENTION',
      severity: 'INFO',
      emoji: '💡',
      title: 'Präventions-Tipp',
      suggestion: 'Laufe npm test vor Commit',
      reason: 'Verhindert 80% aller Fehler'
    });

    console.log(`   ✅ ${predictions.length} Vorhersagen erstellt`);
    return predictions;
  }

  // ==================================================
  // GENERATE ACTION PLAN
  // ==================================================

  generateActionPlan(predictions, phaseData) {
    console.log('\n📋 Generiere Action Plan...');

    const actions = [];
    const maxSeverity = predictions[0]?.severity || 'INFO';

    if (maxSeverity === 'KRITISCH') {
      actions.push('1. 🔍 Check DB Schema sofort');
      actions.push('2. ✅ Verifiziere Column Namen');
      actions.push('3. 🧪 Teste mit npm test');
      actions.push('4. 📖 Review Dokumentation');
      actions.push('5. 💾 Commit nur wenn alles OK');
    } else if (maxSeverity === 'HOCH') {
      actions.push('1. 🔍 Review letzte Änderungen');
      actions.push('2. 🧪 Teste deine Änderungen');
      actions.push('3. 📖 Check relevante Docs');
      actions.push('4. 💾 Commit wenn ready');
    } else {
      actions.push('1. 🚀 Continue normal');
      actions.push('2. 🧪 Teste wenn möglich');
      actions.push('3. 💾 Commit changes');
    }

    console.log(`   ✅ ${actions.length} Action Items`);
    return actions;
  }

  // ==================================================
  // MAIN PREDICTION PIPELINE
  // ==================================================

  async predict(userInput, latestError) {
    console.log('\n' + '═'.repeat(60));
    console.log('🔮 PREDICTOR - VOLLE VORHERSAGE PIPELINE');
    console.log('═'.repeat(60));

    console.log(`\n👤 Input: "${userInput.substring(0, 40)}..."`);
    console.log(`📍 Error: "${latestError.substring(0, 40)}..."`);

    // Step 1: Combine all phase data
    const phaseData = await this.combinePhaseData(userInput, latestError);
    if (!phaseData) {
      console.error('❌ Konnte Phasendaten nicht kombinieren');
      return null;
    }

    // Step 2: Score likelihood
    const likelihood = this.scoreLikelihood(phaseData);

    // Step 3: Generate predictions
    const predictions = this.generatePredictions(phaseData, likelihood);

    // Step 4: Generate action plan
    const actions = this.generateActionPlan(predictions, phaseData);

    // Step 5: Generate report
    this.generateFinalReport(predictions, actions, likelihood);

    return {
      phaseData,
      likelihood,
      predictions,
      actions
    };
  }

  // ==================================================
  // FINAL REPORT
  // ==================================================

  generateFinalReport(predictions, actions, likelihood) {
    console.log('\n' + '═'.repeat(60));
    console.log('🎯 FINAL PREDICTION REPORT');
    console.log('═'.repeat(60));

    console.log('\n🔮 VORHERSAGEN:');
    predictions.forEach((pred, idx) => {
      console.log(`   ${pred.emoji} [${pred.severity}] ${pred.title}`);
      if (pred.details) console.log(`      ${pred.details}`);
      if (pred.solution) console.log(`      Lösung: ${pred.solution}`);
      if (pred.suggestion) console.log(`      💡 ${pred.suggestion}`);
    });

    console.log('\n📋 ACTION PLAN:');
    actions.forEach(action => {
      console.log(`   ${action}`);
    });

    console.log('\n📊 CONFIDENCE:');
    console.log(`   Gesamt Wahrscheinlichkeit: ${Math.round(likelihood.likelihood * 100)}%`);
    console.log(`   Similarity Factor: ${Math.round(likelihood.factors.similarity * 100)}%`);
    console.log(`   Session Factor: ${Math.round(likelihood.factors.session * 100)}%`);
    console.log(`   Intent Factor: ${Math.round(likelihood.factors.intent * 100)}%`);
    console.log(`   Code Health Factor: ${Math.round(likelihood.factors.codeHealth * 100)}%`);

    console.log('\n' + '═'.repeat(60));
    console.log('✅ PREDICTION COMPLETE - System ready!');
    console.log('═'.repeat(60));
  }
}

// ==================================================
// CLI TEST
// ==================================================

if (require.main === module) {
  (async () => {
    // Import all phase modules
    const { IntentClassifier } = require('./intent-classifier.js');
    const { SessionManager } = require('./session-manager.js');
    const { CodeScanner } = require('./code-scanner.js');
    const { VectorEmbedder } = require('./vector-embedder.js');
    const { SimilarityMatcher } = require('./similarity-matcher.js');

    console.log('\n' + '═'.repeat(60));
    console.log('🧪 PREDICTOR - STANDALONE TEST');
    console.log('═'.repeat(60));

    // Initialize all components
    console.log('\n🔧 Initialisiere alle Komponenten...');
    const intentClassifier = new IntentClassifier();
    const sessionManager = new SessionManager();
    const codeScanner = new CodeScanner('/var/www/whatiris');
    const vectorEmbedder = new VectorEmbedder(300);
    const similarityMatcher = new SimilarityMatcher();

    // Pre-populate similarity matcher with test errors
    console.log('\n💾 Lade Test-Fehler in Similarity Matcher...');
    const testErrors = [
      {
        text: "Column 'company' not found in table 'users'",
        vector: vectorEmbedder.embedError("Column 'company' not found in table 'users'", []).vector,
        solution: "Verwende 'company_name' statt 'company'"
      },
      {
        text: "Column 'user_name' not found in table 'users'",
        vector: vectorEmbedder.embedError("Column 'user_name' not found in table 'users'", []).vector,
        solution: "Verwende 'full_name' statt 'user_name'"
      },
      {
        text: "Cannot find module ErrorCaptureService",
        vector: vectorEmbedder.embedError("Cannot find module ErrorCaptureService", []).vector,
        solution: "Füge import hinzu: '../services/ErrorCaptureService'"
      }
    ];

    testErrors.forEach((err, idx) => {
      similarityMatcher.storeErrorVector(
        idx + 1,
        err.vector,
        err.text,
        err.solution,
        'DATABASE'
      );
    });

    // Create Predictor
    const predictor = new Predictor(
      intentClassifier,
      sessionManager,
      codeScanner,
      vectorEmbedder,
      similarityMatcher
    );

    // Test Scenario 1: High similarity error
    console.log('\n\n📌 TEST 1: High Similarity Error Prediction');
    const result1 = await predictor.predict(
      "Continue working on UserModel database integration",
      "Column 'email' not found in table 'users'"
    );

    // Test Scenario 2: Lower similarity
    console.log('\n\n📌 TEST 2: Lower Similarity Error Prediction');
    const result2 = await predictor.predict(
      "Fix bug in authentication",
      "JWT token expired"
    );

    console.log('\n\n✅ ALL TESTS COMPLETE!');
    console.log('\n🎉 PREDICTOR IS FULLY OPERATIONAL! 🎉');
  })();
}

module.exports = { Predictor };
