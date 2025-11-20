// ==================================================
// FILE: /var/www/whatiris/.els/detect-project.js
// ==================================================

const fs = require('fs');
const path = require('path');

// ==================================================
// SCHRITT 1: Projekt-Definitionen
// ==================================================

const PROJECT_DEFINITIONS = {
  ELS: {
    name: "Error Learning System",
    keywords: [
      "leaderboard", "gamification", "streak", "achievement",
      "error", "pattern", "checkpoint", "qdrant", "embedding",
      "prevention", "error_audit", "analytics", "similarity",
      "confidence", "ErrorController", "GamificationService",
      "PatternMLService", "AutoFixService", "EmbeddingService"
    ],
    api_endpoints: [
      "/api/learning/errors",
      "/api/learning/checkpoints",
      "/api/learning/analytics",
      "/api/learning/gamification"
    ],
    database: "error_audit",
    context_files: [
      "ELS-ACTIVE-CONTEXT.md",
      "PHASE-5-COMPLETION-REPORT.md",
      "FINAL-SUMMARY.txt"
    ]
  },

  VIA: {
    name: "WhatsApp Automation System",
    keywords: [
      "whatsapp", "messaging", "chatbot", "webhook",
      "twilio", "campaign", "broadcast", "conversation"
    ],
    api_endpoints: [
      "/api/whatsapp/",
      "/api/messaging/",
      "/api/campaigns/"
    ],
    database: "whatiris",
    context_files: [
      "VIA-PROJECT-STATUS.md",
      "VIA-ROADMAP.md"
    ]
  },

  Shopware: {
    name: "Shopware 6.7",
    keywords: [
      "shopware", "plugin", "extension", "storefront"
    ],
    context_files: [
      "SHOPWARE-PROJECT-CONTEXT.md"
    ]
  },

  Contao: {
    name: "Contao 5.3",
    keywords: [
      "contao", "cms", "dca", "module"
    ],
    context_files: [
      "CONTAO-PROJECT-CONTEXT.md"
    ]
  }
};

// ==================================================
// SCHRITT 2: Keyword Extractor
// ==================================================

function extractKeywords(dir) {
  const keywords = new Set();

  try {
    const files = fs.readdirSync(dir, { recursive: true }).slice(0, 100);

    files.forEach(file => {
      const filename = file.toLowerCase();
      const parts = filename.split(/[-_.\/]/);

      parts.forEach(part => {
        if (part.length > 3 && !isCommonWord(part)) {
          keywords.add(part);
        }
      });
    });
  } catch (err) {
    console.warn(`⚠️  Could not scan directory: ${err.message}`);
  }

  return Array.from(keywords);
}

function isCommonWord(word) {
  const common = [
    'the', 'and', 'for', 'that', 'this', 'with', 'from',
    'have', 'your', 'will', 'not', 'but', 'can', 'are',
    'app', 'src', 'lib', 'test', 'spec', 'node', 'json'
  ];
  return common.includes(word);
}

// ==================================================
// SCHRITT 3: Project Scorer
// ==================================================

function scoreProject(extractedKeywords, projectDef) {
  let score = 0;
  let matchedKeywords = [];

  projectDef.keywords.forEach(keyword => {
    if (extractedKeywords.includes(keyword.toLowerCase())) {
      score += 1;
      matchedKeywords.push(keyword);
    }
  });

  return {
    score: score,
    matchedKeywords: matchedKeywords,
    percentage: Math.round((score / projectDef.keywords.length) * 100)
  };
}

// ==================================================
// SCHRITT 4: Confidence Calculator
// ==================================================

function calculateConfidence(scores) {
  const results = Object.entries(scores)
    .map(([project, data]) => ({
      project,
      score: data.score
    }))
    .sort((a, b) => b.score - a.score);

  if (results.length < 2) return 100;

  const topScore = results[0].score;
  const secondScore = results[1].score;

  if (topScore === 0) return 0;

  const difference = ((topScore - secondScore) / topScore) * 100;
  return Math.min(Math.round(difference), 100);
}

// ==================================================
// SCHRITT 5: Main Detection Function
// ==================================================

function detectProject(workingDir = '/var/www/whatiris') {
  console.log(`\n🔍 DETECTING PROJECT in: ${workingDir}`);
  console.log('─'.repeat(50));

  // Step 1: Extract keywords
  console.log('📝 Step 1: Extracting keywords...');
  const dirKeywords = extractKeywords(workingDir);
  console.log(`   Found ${dirKeywords.length} keywords`);
  console.log(`   Sample: ${dirKeywords.slice(0, 5).join(', ')}`);

  // Step 2: Score all projects
  console.log('\n📊 Step 2: Scoring projects...');
  const scores = {};

  Object.entries(PROJECT_DEFINITIONS).forEach(([projectName, projectDef]) => {
    scores[projectName] = scoreProject(dirKeywords, projectDef);
    console.log(`   ${projectName}: ${scores[projectName].score} points (${scores[projectName].percentage}%)`);
  });

  // Step 3: Calculate confidence
  console.log('\n🎯 Step 3: Calculating confidence...');
  const confidence = calculateConfidence(scores);
  console.log(`   Confidence: ${confidence}%`);

  // Step 4: Get top match
  const topMatch = Object.entries(scores)
    .sort(([, a], [, b]) => b.score - a.score)[0];

  const detectedProject = topMatch[0];

  console.log(`\n✅ DETECTED: ${detectedProject} (confidence: ${confidence}%)`);

  // Step 5: Return result
  return {
    timestamp: new Date().toISOString(),
    detectedProject: detectedProject,
    confidence: confidence,
    score: topMatch[1].score,
    matchedKeywords: topMatch[1].matchedKeywords,
    allScores: scores,
    status: confidence >= 70 ? 'HIGH_CONFIDENCE' : 'MEDIUM_CONFIDENCE'
  };
}

// ==================================================
// SCHRITT 6: Exportieren & CLI
// ==================================================

if (require.main === module) {
  const workingDir = process.argv[2] || '/var/www/whatiris';
  const result = detectProject(workingDir);

  console.log('\n' + '═'.repeat(50));
  console.log('📋 DETECTION RESULT');
  console.log('═'.repeat(50));
  console.log(JSON.stringify(result, null, 2));

  // Save to metadata file
  const metadataPath = require('path').join(workingDir, '.els', '.metadata.json');
  require('fs').writeFileSync(metadataPath, JSON.stringify(result, null, 2));
  console.log(`\n✅ Metadata saved to: ${metadataPath}`);

  process.exit(result.confidence >= 70 ? 0 : 1);
}

module.exports = { detectProject, PROJECT_DEFINITIONS };
