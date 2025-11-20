// ==================================================
// FILE: /var/www/whatiris/.els/similarity-matcher.js
// ==================================================
// Similarity Matcher: Finde ähnliche Fehler blitzschnell!
// ==================================================

const fs = require('fs');
const path = require('path');

class SimilarityMatcher {
  constructor() {
    this.storedErrors = [];  // In-Memory Speicher für Demo
    this.qdrantConnected = false;

    // Versuche Qdrant zu verbinden (optional)
    this.tryConnectQdrant();
  }

  // ==================================================
  // VERBINDUNG ZU QDRANT
  // ==================================================

  tryConnectQdrant() {
    console.log('\n📡 Versuche Qdrant zu verbinden...');

    try {
      // Würde hier echte Qdrant-Verbindung sein
      // Für jetzt: In-Memory Storage
      console.log('   ℹ️  Qdrant nicht verfügbar (In-Memory fallback)');
      this.qdrantConnected = false;
    } catch (err) {
      console.log(`   ℹ️  ${err.message}`);
      this.qdrantConnected = false;
    }
  }

  // ==================================================
  // FEHLER SPEICHERN
  // ==================================================

  storeErrorVector(errorId, errorVector, errorText, solution, category = 'UNKNOWN') {
    console.log(`\n💾 Speichere Fehler: "${errorText.substring(0, 40)}..."`);

    const errorEntry = {
      id: errorId,
      vector: errorVector,
      errorText: errorText,
      solution: solution,
      category: category,
      timestamp: new Date().toISOString()
    };

    this.storedErrors.push(errorEntry);
    console.log(`   ✅ Gespeichert (Total: ${this.storedErrors.length})`);

    return errorEntry;
  }

  // ==================================================
  // COSINE SIMILARITY BERECHNEN
  // ==================================================

  cosineSimilarity(vector1, vector2) {
    // Dot Product berechnen
    const dotProduct = vector1.reduce((sum, val, idx) =>
      sum + val * vector2[idx], 0
    );

    // Magnitudes (sollten 1.0 sein wenn normalisiert)
    const mag1 = Math.sqrt(
      vector1.reduce((sum, val) => sum + val * val, 0)
    );
    const mag2 = Math.sqrt(
      vector2.reduce((sum, val) => sum + val * val, 0)
    );

    if (mag1 === 0 || mag2 === 0) {
      return 0;
    }

    const similarity = dotProduct / (mag1 * mag2);
    return Math.max(0, Math.min(1, similarity));  // Clamp 0-1
  }

  // ==================================================
  // ÄHNLICHE FEHLER FINDEN
  // ==================================================

  findSimilarErrors(queryVector, topK = 5, minThreshold = 0.7) {
    console.log(`\n🔍 Suche ähnliche Fehler (Top ${topK})...`);

    if (this.storedErrors.length === 0) {
      console.log(`   ℹ️  Keine gespeicherten Fehler`);
      return [];
    }

    // Berechne Ähnlichkeit zu allen gespeicherten Fehlern
    const similarities = this.storedErrors.map(error => ({
      id: error.id,
      errorText: error.errorText,
      solution: error.solution,
      category: error.category,
      similarity: this.cosineSimilarity(queryVector, error.vector)
    }));

    // Sortiere nach Ähnlichkeit
    const sorted = similarities
      .filter(sim => sim.similarity >= minThreshold)  // Mindest-Schwelle
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);  // Top K

    console.log(`   ✅ Gefunden: ${sorted.length} Fehler`);
    sorted.forEach((match, idx) => {
      console.log(`      ${idx + 1}. ${match.errorText.substring(0, 45)}... (${Math.round(match.similarity * 100)}%)`);
    });

    return sorted;
  }

  // ==================================================
  // CONFIDENCE SCORING
  // ==================================================

  scoreConfidence(similarity, sessionContext = {}) {
    console.log(`\n📊 Confidence Scoring...`);

    let confidence = similarity;
    let boosts = [];

    // Boost 1: Gleiche Feature wie letzte Session?
    if (sessionContext.lastFeature && sessionContext.currentFeature) {
      if (sessionContext.lastFeature === sessionContext.currentFeature) {
        confidence = Math.min(1.0, confidence * 1.2);
        boosts.push('Feature match: +20%');
      }
    }

    // Boost 2: Ähnlicher Intent?
    if (sessionContext.lastIntent && sessionContext.currentIntent) {
      if (sessionContext.lastIntent === sessionContext.currentIntent) {
        confidence = Math.min(1.0, confidence * 1.15);
        boosts.push('Intent match: +15%');
      }
    }

    // Kategorisiere Confidence Level
    let level;
    if (confidence >= 0.85) {
      level = 'SEHR_HOCH';
    } else if (confidence >= 0.70) {
      level = 'HOCH';
    } else if (confidence >= 0.50) {
      level = 'MITTEL';
    } else {
      level = 'NIEDRIG';
    }

    console.log(`   Basis-Ähnlichkeit: ${Math.round(similarity * 100)}%`);
    boosts.forEach(boost => console.log(`   ${boost}`));
    console.log(`   Final Confidence: ${Math.round(confidence * 100)}% (${level})`);

    return { level, confidence, boosts };
  }

  // ==================================================
  // EMPFEHLUNGEN GENERIEREN
  // ==================================================

  generateRecommendations(similarErrors, confidenceScore) {
    console.log(`\n💡 Generiere Empfehlungen...`);

    const recommendations = [];

    if (similarErrors.length === 0) {
      console.log(`   ℹ️  Keine ähnlichen Fehler gefunden`);
      return recommendations;
    }

    // Top Match Empfehlung
    const topMatch = similarErrors[0];
    if (topMatch.similarity >= 0.85) {
      recommendations.push({
        type: 'EXACT_MATCH',
        priority: 'KRITISCH',
        message: `🎯 SEHR ÄHNLICHER FEHLER GEFUNDEN!`,
        details: `"${topMatch.errorText}"`,
        suggestedFix: topMatch.solution,
        confidence: topMatch.similarity
      });
    }

    // Pattern Empfehlung
    if (similarErrors.length >= 2) {
      recommendations.push({
        type: 'PATTERN',
        priority: 'HOCH',
        message: `📊 ${similarErrors.length} ähnliche Fehler in Geschichte`,
        details: `Pattern erkannt: "${topMatch.category}"`,
        suggestion: 'Vorsicht mit ähnlichen Operationen',
        confidence: confidenceScore.confidence
      });
    }

    // Präventions Empfehlung
    recommendations.push({
      type: 'PREVENTION',
      priority: 'MITTEL',
      message: '🛡️ Präventions-Tipp',
      suggestion: 'Verwende ähnliche Lösungen als letzte Male',
      details: 'Lernen aus Geschichte verhindert Wiederholungen'
    });

    console.log(`   ✅ ${recommendations.length} Empfehlungen erstellt`);

    return recommendations;
  }

  // ==================================================
  // VOLLSTÄNDIGER MATCHER PROZESS
  // ==================================================

  async matchAndRecommend(queryVector, queryError, sessionContext = {}) {
    console.log('\n' + '═'.repeat(60));
    console.log('🔍 SIMILARITY MATCHER - VOLLE ANALYSE');
    console.log('═'.repeat(60));

    console.log(`\n📍 Neuer Fehler: "${queryError.substring(0, 50)}..."`);

    // Schritt 1: Finde ähnliche
    const similar = this.findSimilarErrors(queryVector, 5, 0.5);

    // Schritt 2: Score Confidence
    const confidence = this.scoreConfidence(
      similar.length > 0 ? similar[0].similarity : 0,
      sessionContext
    );

    // Schritt 3: Generiere Empfehlungen
    const recommendations = this.generateRecommendations(similar, confidence);

    // Schritt 4: Report
    this.generateReport(similar, confidence, recommendations);

    return {
      similarErrors: similar,
      confidence: confidence,
      recommendations: recommendations
    };
  }

  // ==================================================
  // REPORT GENERIEREN
  // ==================================================

  generateReport(similar, confidence, recommendations) {
    console.log('\n' + '═'.repeat(60));
    console.log('📊 MATCHER REPORT');
    console.log('═'.repeat(60));

    console.log('\n🎯 ÄHNLICHE FEHLER:');
    if (similar.length === 0) {
      console.log('   ℹ️  Keine ähnlichen Fehler gefunden');
    } else {
      similar.forEach((err, idx) => {
        console.log(`   ${idx + 1}. ${err.errorText.substring(0, 45)}...`);
        console.log(`      Ähnlichkeit: ${Math.round(err.similarity * 100)}%`);
        if (err.solution) {
          console.log(`      Lösung: ${err.solution.substring(0, 40)}...`);
        }
      });
    }

    console.log('\n📈 CONFIDENCE:');
    console.log(`   Level: ${confidence.level}`);
    console.log(`   Score: ${Math.round(confidence.confidence * 100)}%`);
    if (confidence.boosts.length > 0) {
      console.log(`   Boosts:`);
      confidence.boosts.forEach(boost => console.log(`     • ${boost}`));
    }

    console.log('\n💡 EMPFEHLUNGEN:');
    recommendations.forEach((rec, idx) => {
      console.log(`   ${idx + 1}. [${rec.priority}] ${rec.message}`);
      console.log(`      ${rec.details || rec.suggestion}`);
    });

    console.log('\n' + '═'.repeat(60));
  }
}

// ==================================================
// CLI TEST
// ==================================================

if (require.main === module) {
  const matcher = new SimilarityMatcher();

  // Test-Fehler speichern
  const errors = [
    {
      text: "Column 'company' not found in table 'users'",
      vector: [0.21, 0.24, 0.04, 0.19, ...Array(296).fill(0)],
      solution: "Verwende 'company_name' statt 'company'"
    },
    {
      text: "Column 'user_name' not found in table 'users'",
      vector: [0.20, 0.23, 0.04, 0.19, ...Array(296).fill(0)],
      solution: "Verwende 'full_name' statt 'user_name'"
    },
    {
      text: "Cannot find module ErrorCaptureService",
      vector: [0.15, 0.18, 0.12, 0.14, ...Array(296).fill(0)],
      solution: "Füge import hinzu: ../services/ErrorCaptureService"
    }
  ];

  console.log('\n' + '═'.repeat(60));
  console.log('🧪 SIMILARITY MATCHER - TESTS');
  console.log('═'.repeat(60));

  // Speichere Fehler
  errors.forEach((err, idx) => {
    matcher.storeErrorVector(
      idx + 1,
      err.vector,
      err.text,
      err.solution,
      'DATABASE'
    );
  });

  // Test 1: Ähnlicher Fehler
  console.log('\n\n📌 TEST 1: Ähnlicher Fehler');
  const queryVector1 = [0.20, 0.24, 0.04, 0.19, ...Array(296).fill(0)];
  matcher.matchAndRecommend(
    queryVector1,
    "Column 'email' not found"
  );

  // Test 2: Mit Session Context
  console.log('\n\n📌 TEST 2: Mit Session Context');
  matcher.matchAndRecommend(
    queryVector1,
    "Column 'email' not found",
    {
      lastFeature: 'UserModel',
      currentFeature: 'UserModel',
      lastIntent: 'CODE',
      currentIntent: 'CODE'
    }
  );
}

module.exports = { SimilarityMatcher };
