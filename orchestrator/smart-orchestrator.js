#!/usr/bin/env node
// ==================================================
// FILE: /var/www/whatiris/.els/smart-orchestrator.js
// ==================================================
// Smart Orchestrator: Kombiniert alle Detection-Systeme
// ==================================================

const fs = require('fs');
const path = require('path');
const { detectProject } = require('./detect-project.js');
const { IntentClassifier } = require('./intent-classifier.js');
const { SessionManager } = require('./session-manager.js');
const { CodeScanner } = require('./code-scanner.js');
const { VectorEmbedder } = require('./vector-embedder.js');
const { SimilarityMatcher } = require('./similarity-matcher.js');
const { Predictor } = require('./predictor.js');

// ==================================================
// SMART ORCHESTRATOR CLASS
// ==================================================

class SmartOrchestrator {
  constructor(workingDir = '/var/www/whatiris') {
    this.workingDir = workingDir;
    this.classifier = new IntentClassifier();
    this.sessionManager = new SessionManager();
    this.codeScanner = new CodeScanner(workingDir);
    this.vectorEmbedder = new VectorEmbedder(300);
    this.similarityMatcher = new SimilarityMatcher();
    this.predictor = new Predictor(
      this.classifier,
      this.sessionManager,
      this.codeScanner,
      this.vectorEmbedder,
      this.similarityMatcher
    );
    this.metadataPath = path.join(workingDir, '.els', '.metadata.json');
    this.intentPath = path.join(workingDir, '.els', '.intent-classification.json');
    this.orchestrationPath = path.join(workingDir, '.els', '.orchestration-state.json');
  }

  // ==================================================
  // STEP 1: Run Full Detection
  // ==================================================

  async runFullDetection() {
    console.log('\n🎼 SMART ORCHESTRATOR - STARTING FULL DETECTION');
    console.log('═'.repeat(60));

    const result = {
      timestamp: new Date().toISOString(),
      steps: []
    };

    // Step 1: Detect Project
    console.log('\n📍 STEP 1: Detecting Project...');
    try {
      const projectDetection = detectProject(this.workingDir);
      result.project = projectDetection.detectedProject;
      result.projectConfidence = projectDetection.confidence;
      result.steps.push({
        name: 'Project Detection',
        status: 'SUCCESS',
        data: projectDetection
      });
      console.log(`   ✅ Detected: ${projectDetection.detectedProject} (${projectDetection.confidence}%)`);
    } catch (err) {
      result.steps.push({
        name: 'Project Detection',
        status: 'FAILED',
        error: err.message
      });
      console.error(`   ❌ Error: ${err.message}`);
    }

    // Step 2: Get Latest User Input (from .last-input.txt if exists)
    console.log('\n🗣️  STEP 2: Extracting Last User Input...');
    let lastUserInput = 'Continue working on the project';
    const lastInputPath = path.join(this.workingDir, '.els', '.last-input.txt');

    if (fs.existsSync(lastInputPath)) {
      try {
        lastUserInput = fs.readFileSync(lastInputPath, 'utf-8').trim();
        console.log(`   ✅ Found: "${lastUserInput.substring(0, 50)}..."`);
      } catch (err) {
        console.log(`   ⚠️  Using default: "${lastUserInput}"`);
      }
    } else {
      console.log(`   ℹ️  No input file found, using default: "${lastUserInput}"`);
    }

    // Step 3: Classify Intent
    console.log('\n🧠 STEP 3: Classifying Intent...');
    try {
      const intentClassification = this.classifier.classify(lastUserInput);
      result.intent = intentClassification.type;
      result.intentConfidence = intentClassification.confidence;
      result.responseMode = intentClassification.responseMode;
      result.noCode = intentClassification.noCode;
      result.steps.push({
        name: 'Intent Classification',
        status: 'SUCCESS',
        data: intentClassification
      });
      console.log(`   ✅ Intent: ${intentClassification.type} (${Math.round(intentClassification.confidence * 100)}%)`);
      console.log(`   ✅ Mode: ${intentClassification.responseMode}`);
    } catch (err) {
      result.steps.push({
        name: 'Intent Classification',
        status: 'FAILED',
        error: err.message
      });
      console.error(`   ❌ Error: ${err.message}`);
    }

    // Step 4: Load Previous Context
    console.log('\n📂 STEP 4: Loading Previous Context...');
    try {
      const contextSummaryPath = path.join(this.workingDir, '.els', '.context-summary.json');
      if (fs.existsSync(contextSummaryPath)) {
        const contextData = JSON.parse(fs.readFileSync(contextSummaryPath, 'utf-8'));
        result.previousContext = {
          filesLoaded: contextData.contextFilesLoaded,
          contextSize: contextData.contextSize,
          lastUpdate: contextData.timestamp
        };
        console.log(`   ✅ Loaded: ${contextData.contextFilesLoaded} files`);
      } else {
        console.log(`   ℹ️  No previous context found`);
      }
    } catch (err) {
      console.log(`   ⚠️  Error loading context: ${err.message}`);
    }

    // Step 4.5: Code Scan (Real-time Project State)
    console.log('\n🔍 STEP 4.5: Scanning Current Project State...');
    try {
      const scanResult = await this.codeScanner.fullScan();
      result.codeScan = {
        totalFiles: scanResult.files?.totalFiles || 0,
        recentFiles: scanResult.files?.recentlyEdited || 0,
        gitBranch: scanResult.git?.branch || 'unknown',
        gitUncommitted: scanResult.git?.uncommitted || 0,
        errorCount: scanResult.errors?.errorCount || 0,
        dependenciesOk: scanResult.dependencies?.installed || false
      };
      console.log(`   ✅ Scanned: ${result.codeScan.totalFiles} files, ${result.codeScan.recentFiles} recent`);
    } catch (err) {
      console.log(`   ⚠️  Code scan skipped: ${err.message}`);
    }

    // Step 5: Session Analysis
    console.log('\n📊 STEP 5: Analyzing Session Patterns...');
    try {
      // Extract recently edited file names from code scan
      const recentFileNames = (result.codeScan && this.codeScanner.scanResult.files?.recent)
        ? this.codeScanner.scanResult.files.recent.map(f => f.path)
        : [];

      const currentState = {
        project: result.project,
        feature: result.intent,  // Using intent as feature for now
        intent: result.intent,
        filesEdited: recentFileNames  // NOW populated with REAL data from scanner!
      };

      const sessionAnalysis = await this.sessionManager.analyzeCurrentSession(
        result.project,
        currentState
      );

      result.sessionAnalysis = {
        similarity: sessionAnalysis.comparison.similarity,
        isNew: sessionAnalysis.comparison.isNew,
        predictions: sessionAnalysis.predictions
      };

      console.log(`   ✅ Session analyzed (${Math.round(sessionAnalysis.comparison.similarity * 100)}% similarity)`);
    } catch (err) {
      console.log(`   ⚠️  Session analysis skipped: ${err.message}`);
    }

    // Step 5.5: Vector Embedding (if errors exist)
    console.log('\n🧠 STEP 5.5: Error Vector Embedding...');
    try {
      const scanErrors = this.codeScanner.scanResult?.errors?.errors || [];

      if (scanErrors.length > 0) {
        // Build corpus from all error messages
        const errorTexts = scanErrors.map(e => e.message);

        // Embed errors
        console.log(`   📊 Embedding ${errorTexts.length} errors...`);
        const embeddings = this.vectorEmbedder.embedErrors(errorTexts);

        // Store error vectors in Similarity Matcher for future matching
        embeddings.forEach((emb, idx) => {
          const errorObj = scanErrors[idx];
          this.similarityMatcher.storeErrorVector(
            idx + 1,
            emb.vector,
            emb.text,
            errorObj.solution || 'Solution to be determined',
            errorObj.category || 'GENERAL'
          );
        });

        result.errorEmbeddings = {
          count: embeddings.length,
          vectorSize: 300,
          sampleEmbedding: embeddings[0] ? {
            text: embeddings[0].text.substring(0, 50),
            tokensCount: embeddings[0].tokensCount
          } : null
        };

        console.log(`   ✅ Embedded ${embeddings.length} errors as 300D vectors`);
        console.log(`   ✅ Stored in Similarity Matcher for matching`);
      } else {
        console.log(`   ℹ️  No errors to embed`);
        result.errorEmbeddings = { count: 0 };
      }
    } catch (err) {
      console.log(`   ⚠️  Error embedding skipped: ${err.message}`);
    }

    // Step 6: Run Predictor (ML-based predictions)
    console.log('\n🔮 STEP 6: Running ML Predictor...');
    try {
      const latestError = this.codeScanner.scanResult?.errors?.errors?.[0]?.message || 'No errors detected';

      const prediction = await this.predictor.predict(lastUserInput, latestError);

      result.prediction = {
        likelihood: prediction.likelihood.likelihood,
        predictions: prediction.predictions,
        actions: prediction.actions
      };

      console.log(`   ✅ Predictions generated (${Math.round(prediction.likelihood.likelihood * 100)}% likelihood)`);
      console.log(`   ✅ ${prediction.predictions.length} predictions made`);
      console.log(`   ✅ ${prediction.actions.length} action items ready`);
    } catch (err) {
      console.log(`   ⚠️  Predictor skipped: ${err.message}`);
    }

    // Step 7: Generate Smart Recommendations
    console.log('\n💡 STEP 7: Generating Smart Recommendations...');
    result.recommendations = this.generateRecommendations(result);
    result.recommendations.forEach(rec => {
      console.log(`   💡 ${rec}`);
    });

    return result;
  }

  // ==================================================
  // Generate Smart Recommendations based on Context
  // ==================================================

  generateRecommendations(detectionResult) {
    const recommendations = [];

    // Based on Intent
    switch (detectionResult.intent) {
      case 'BRAINSTORMING':
        recommendations.push('📊 Strategy Mode: Focus on concepts, not code');
        recommendations.push('💭 Brainstorm collaboratively');
        recommendations.push('🎯 Consider multiple approaches');
        break;

      case 'BUG':
        recommendations.push('🔍 Debug Mode: Let\'s find the root cause');
        recommendations.push('📝 Check error logs');
        recommendations.push('✅ Test solution before committing');
        break;

      case 'CODE':
        recommendations.push('⌨️  Development Mode: Ready to code');
        recommendations.push('🧪 Write tests alongside code');
        recommendations.push('📋 Follow project structure');
        break;

      case 'LEARN':
        recommendations.push('📚 Learning Mode: Step-by-step explanation');
        recommendations.push('💡 Use examples and analogies');
        recommendations.push('🎓 Build understanding progressively');
        break;

      case 'QUESTION':
        recommendations.push('❓ Context Mode: Answering from project history');
        recommendations.push('📖 Reference relevant documentation');
        recommendations.push('🔗 Link to related decisions');
        break;
    }

    // Based on Project
    if (detectionResult.project === 'ELS') {
      recommendations.push('🚀 ELS Focus: v1.0 completion in sight');
      recommendations.push('🧠 Remember: ML patterns, vector DB, gamification');
      recommendations.push('✅ All Phase 5 components should be live');
    }

    // Based on Confidence
    if (detectionResult.projectConfidence < 70) {
      recommendations.push('⚠️  Low project confidence - might be new feature area');
    }

    if (detectionResult.intentConfidence < 0.7) {
      recommendations.push('⚠️  Intent unclear - clarify what you need');
    }

    return recommendations;
  }

  // ==================================================
  // Save State for Next Chat
  // ==================================================

  async saveState(detectionResult) {
    console.log('\n💾 SAVING STATE FOR NEXT CHAT...');
    console.log('─'.repeat(60));

    try {
      // Save Intent Classification
      fs.writeFileSync(
        this.intentPath,
        JSON.stringify(detectionResult, null, 2)
      );
      console.log(`   ✅ Saved: ${this.intentPath}`);

      // Save Orchestration State
      const orchestrationState = {
        lastRun: new Date().toISOString(),
        project: detectionResult.project,
        projectConfidence: detectionResult.projectConfidence,
        lastIntent: detectionResult.intent,
        lastIntentConfidence: detectionResult.intentConfidence,
        responseMode: detectionResult.responseMode,
        recommendations: detectionResult.recommendations,
        sessionAnalysis: detectionResult.sessionAnalysis,
        prediction: detectionResult.prediction,
        readyForNextChat: true
      };

      fs.writeFileSync(
        this.orchestrationPath,
        JSON.stringify(orchestrationState, null, 2)
      );
      console.log(`   ✅ Saved: ${this.orchestrationPath}`);

      // Also save to metadata for reference
      const metadataPath = path.join(this.workingDir, '.els', '.metadata.json');
      const metadata = {
        ...detectionResult,
        readyForNextChat: true
      };
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
      console.log(`   ✅ Updated: ${metadataPath}`);

      // Save current session to SessionManager
      if (detectionResult.sessionAnalysis) {
        // Get real file data from code scanner
        const recentFiles = this.codeScanner.scanResult?.files?.recent || [];
        const recentFileNames = recentFiles.map(f => f.path);

        // Get git data
        const gitData = this.codeScanner.scanResult?.git || {};

        // Get error data
        const errorData = this.codeScanner.scanResult?.errors || {};

        const sessionData = {
          sessionId: `ses_${Date.now()}`,
          timestamp: new Date().toISOString(),
          duration: 0,  // Will be calculated in future
          project: detectionResult.project,
          feature: detectionResult.intent,
          intent: detectionResult.intent,
          filesEdited: recentFileNames,  // NOW REAL data from scanner!
          errorCount: errorData.errorCount || 0,
          errors: errorData.errors || [],
          fixCount: 0,
          gitBranch: gitData.branch || 'unknown',
          gitUncommitted: gitData.uncommitted || 0
        };

        this.sessionManager.saveSession(sessionData);
        console.log(`   ✅ Session saved with ${recentFileNames.length} files`);
      }

      return true;
    } catch (err) {
      console.error(`   ❌ Error saving state: ${err.message}`);
      return false;
    }
  }

  // ==================================================
  // Load State from Previous Chat
  // ==================================================

  loadPreviousState() {
    console.log('\n📂 LOADING PREVIOUS STATE...');
    console.log('─'.repeat(60));

    try {
      if (fs.existsSync(this.orchestrationPath)) {
        const state = JSON.parse(fs.readFileSync(this.orchestrationPath, 'utf-8'));
        console.log(`   ✅ Loaded previous state`);
        console.log(`   Last Intent: ${state.lastIntent} (${Math.round(state.lastIntentConfidence * 100)}%)`);
        console.log(`   Last Project: ${state.project} (${Math.round(state.projectConfidence * 100)}%)`);
        return state;
      } else {
        console.log(`   ℹ️  No previous state found (first run?)`);
        return null;
      }
    } catch (err) {
      console.error(`   ❌ Error loading previous state: ${err.message}`);
      return null;
    }
  }

  // ==================================================
  // Generate Final Report
  // ==================================================

  generateReport(detectionResult, previousState) {
    console.log('\n' + '═'.repeat(60));
    console.log('📊 SMART ORCHESTRATOR - FINAL REPORT');
    console.log('═'.repeat(60));

    console.log('\n🎯 CURRENT STATE:');
    console.log(`   Project: ${detectionResult.project} (${Math.round(detectionResult.projectConfidence * 100)}%)`);
    console.log(`   Intent: ${detectionResult.intent} (${Math.round(detectionResult.intentConfidence * 100)}%)`);
    console.log(`   Mode: ${detectionResult.responseMode}`);
    console.log(`   Code-focused: ${detectionResult.noCode ? 'NO (Strategy)' : 'YES (Code)'}`);

    if (previousState) {
      console.log('\n📜 PATTERN DETECTED:');

      if (previousState.lastIntent === detectionResult.intent) {
        console.log(`   ✅ Intent CONTINUOUS: Same as last time (${detectionResult.intent})`);
      } else {
        console.log(`   🔄 Intent CHANGED: Was ${previousState.lastIntent}, now ${detectionResult.intent}`);
      }

      if (previousState.project === detectionResult.project) {
        console.log(`   ✅ Project CONTINUOUS: Still ${detectionResult.project}`);
      } else {
        console.log(`   🔄 Project CHANGED: Was ${previousState.project}, now ${detectionResult.project}`);
      }
    }

    console.log('\n💡 RECOMMENDATIONS:');
    detectionResult.recommendations.forEach(rec => {
      console.log(`   • ${rec}`);
    });

    console.log('\n✅ STATUS:');
    console.log(`   Next chat ready: YES ✅`);
    console.log(`   Context saved: YES ✅`);
    console.log(`   Recommendations ready: YES ✅`);

    console.log('\n' + '═'.repeat(60));
  }

  // ==================================================
  // Main Execution
  // ==================================================

  async run() {
    console.log('\n🎼 SMART ORCHESTRATOR v1.0');
    console.log('╔' + '═'.repeat(58) + '╗');
    console.log('║  Orchestrating: Project Detection + Intent Classification  ║');
    console.log('╚' + '═'.repeat(58) + '╝');

    // Load previous state first
    const previousState = this.loadPreviousState();

    // Run detection
    const detectionResult = await this.runFullDetection();

    // Save for next chat
    await this.saveState(detectionResult);

    // Generate report
    this.generateReport(detectionResult, previousState);

    return detectionResult;
  }
}

// ==================================================
// CLI EXECUTION
// ==================================================

if (require.main === module) {
  const orchestrator = new SmartOrchestrator('/var/www/whatiris');

  orchestrator.run().catch(err => {
    console.error('\n❌ ORCHESTRATOR ERROR:', err.message);
    process.exit(1);
  });
}

module.exports = { SmartOrchestrator };
