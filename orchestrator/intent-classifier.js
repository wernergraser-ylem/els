// ==================================================
// FILE: /var/www/whatiris/.els/intent-classifier.js
// ==================================================
// Intent Classification for User Input
// Determines: BRAINSTORMING, BUG, CODE, LEARN, QUESTION
// ==================================================

class IntentClassifier {
  constructor() {
    this.intentDefinitions = {
      BRAINSTORMING: {
        keywords: [
          "brainstorming", "ideation", "strategy", "how can we",
          "should we", "what if", "approach", "design",
          "architecture", "concept", "discuss", "think",
          "planning", "proposal", "suggestion", "idea",
          "explore", "consider", "alternative", "option"
        ],
        description: "User discussing strategy or concepts",
        responseMode: "STRATEGY",
        noCode: true
      },

      BUG: {
        keywords: [
          "bug", "error", "problem", "doesn't work", "broken",
          "issue", "failed", "exception", "crash", "bug in",
          "fix", "debug", "not working", "wrong", "incorrect",
          "fault", "defect", "malfunction", "failure"
        ],
        description: "User reporting error",
        responseMode: "DEBUG",
        noCode: false
      },

      CODE: {
        keywords: [
          "code", "implement", "build", "create", "function",
          "class", "script", "write", "generate", "make",
          "develop", "coding", "program", "application",
          "service", "module", "component", "method"
        ],
        description: "User asking for code",
        responseMode: "DEVELOPMENT",
        noCode: false
      },

      LEARN: {
        keywords: [
          "explain", "what is", "how does", "teach me",
          "understand", "tell me", "describe", "learn",
          "tutorial", "guide", "how works", "definition",
          "meaning", "concept", "theory", "principle",
          "erkläre", "erklär", "erklären", "zeig mir"
        ],
        description: "User wants to learn",
        responseMode: "TEACHING",
        noCode: true
      },

      QUESTION: {
        keywords: [
          "what was", "did we", "have you", "remind me",
          "last time", "remember", "previous", "status",
          "check", "how many", "where is", "find",
          "show me", "list", "get", "retrieve"
        ],
        description: "User asking about context",
        responseMode: "CONTEXT",
        noCode: false
      }
    };

    this.stopwords = [
      "und", "oder", "für", "um", "das", "der", "die",
      "ist", "sind", "sein", "haben", "hat", "ein", "eine",
      "the", "a", "an", "and", "or", "but", "in", "on", "at",
      "to", "of", "for", "with", "by", "from", "as", "this"
    ];
  }

  extractKeywords(userInput) {
    const text = userInput.toLowerCase();
    const words = text.split(/\s+/);

    const cleaned = words.map(word =>
      word.replace(/[^a-z0-9äöüß]/g, '')
    );

    const keywords = cleaned.filter(word =>
      word.length > 2 && !this.stopwords.includes(word)
    );

    return keywords;
  }

  scoreIntents(keywords) {
    const scores = {};

    Object.entries(this.intentDefinitions).forEach(([intentType, def]) => {
      let score = 0;
      let matchedKeywords = [];

      keywords.forEach(keyword => {
        def.keywords.forEach(defKeyword => {
          // Exact match
          if (keyword === defKeyword) {
            score += 2;
            if (!matchedKeywords.includes(keyword)) {
              matchedKeywords.push(keyword);
            }
          }
          // Partial match (keyword starts with or contains defKeyword)
          else if (defKeyword.includes(keyword) || keyword.includes(defKeyword)) {
            score += 1;
            if (!matchedKeywords.includes(keyword)) {
              matchedKeywords.push(keyword);
            }
          }
        });
      });

      scores[intentType] = {
        score: score,
        matchedKeywords: matchedKeywords
      };
    });

    return scores;
  }

  calculateConfidence(scores) {
    const ranked = Object.entries(scores)
      .sort(([, a], [, b]) => b.score - a.score);

    const topScore = ranked[0][1].score;
    const secondScore = ranked[1]?.[1].score || 0;
    const difference = topScore - secondScore;

    if (topScore === 0) {
      return 0;
    } else if (difference > topScore * 0.5) {
      return 0.95;
    } else if (difference > topScore * 0.2) {
      return 0.85;
    } else if (difference > 0) {
      return 0.70;
    } else {
      return 0.50;
    }
  }

  classify(userInput) {
    console.log(`\n🧠 Classifying: "${userInput.substring(0, 60)}${userInput.length > 60 ? '...' : ''}"`);
    console.log("─".repeat(50));

    // Step 1: Extract keywords
    const keywords = this.extractKeywords(userInput);
    console.log(`📝 Keywords: ${keywords.slice(0, 10).join(", ")}${keywords.length > 10 ? '...' : ''}`);

    // Step 2: Score intents
    const scores = this.scoreIntents(keywords);

    // Step 3: Find top intent
    const ranked = Object.entries(scores)
      .sort(([, a], [, b]) => b.score - a.score);

    const topIntentType = ranked[0][0];
    const topIntentScore = ranked[0][1].score;

    console.log(`📊 Scores: ${ranked.map(([type, data]) =>
      `${type}:${data.score}`
    ).join(", ")}`);

    // Step 4: Calculate confidence
    const confidence = this.calculateConfidence(scores);

    console.log(`🎯 Result: ${topIntentType} (${Math.round(confidence * 100)}%)`);

    // Step 5: Build result
    const result = {
      type: topIntentType,
      confidence: confidence,
      score: topIntentScore,
      keywords: keywords,
      matchedKeywords: ranked[0][1].matchedKeywords,
      responseMode: this.intentDefinitions[topIntentType].responseMode,
      noCode: this.intentDefinitions[topIntentType].noCode,
      description: this.intentDefinitions[topIntentType].description,
      timestamp: new Date().toISOString(),
      allScores: scores
    };

    console.log("\n✅ Classification Complete");
    console.log(`   Type: ${result.type}`);
    console.log(`   Confidence: ${Math.round(result.confidence * 100)}%`);
    console.log(`   Mode: ${result.responseMode}`);
    console.log(`   No Code: ${result.noCode ? 'Yes' : 'No'}`);

    return result;
  }

  classifyAndSave(userInput, savePath = null) {
    const result = this.classify(userInput);

    if (savePath) {
      const fs = require('fs');
      fs.writeFileSync(savePath, JSON.stringify(result, null, 2));
      console.log(`\n💾 Result saved to: ${savePath}`);
    }

    return result;
  }
}

// ==================================================
// USAGE EXAMPLE & CLI
// ==================================================

if (require.main === module) {
  const classifier = new IntentClassifier();

  // Check if user provided input
  const userInput = process.argv.slice(2).join(' ');

  if (userInput) {
    // Classify single input
    const result = classifier.classifyAndSave(
      userInput,
      '/var/www/whatiris/.els/.intent-classification.json'
    );

    console.log('\n' + '═'.repeat(50));
    console.log('📋 CLASSIFICATION RESULT');
    console.log('═'.repeat(50));
    console.log(JSON.stringify(result, null, 2));

  } else {
    // Run test examples
    console.log('🧪 Running Test Examples...\n');
    console.log('═'.repeat(50));

    const examples = [
      "Brainstorming: Wie können wir Gamification verbessern?",
      "Bug: ErrorController zeigt alles als HIGH_CONFIDENCE",
      "Erkläre mir TF-IDF und Cosine Similarity",
      "Code für Error Pattern Detector",
      "Was war das Ergebnis von letzte Session?",
      "Implement a new feature for streak tracking",
      "How does the auto-detection system work?",
      "Did we complete Phase 5 gamification?"
    ];

    examples.forEach((example, index) => {
      console.log(`\n📝 EXAMPLE ${index + 1}:`);
      classifier.classify(example);
      console.log("\n" + "═".repeat(50));
    });

    console.log('\n✅ All examples classified!');
    console.log('\n💡 Usage: node intent-classifier.js "Your text here"');
  }
}

module.exports = { IntentClassifier };
