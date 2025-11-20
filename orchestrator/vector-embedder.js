// ==================================================
// FILE: /var/www/whatiris/.els/vector-embedder.js
// ==================================================
// Vector Embedder: Convert errors to 300D vectors
// ==================================================

class VectorEmbedder {
  constructor(vectorSize = 300) {
    this.vectorSize = vectorSize;
    this.corpus = [];  // All known errors for IDF calculation
  }

  // ==================================================
  // TOKENIZE
  // ==================================================

  tokenize(text) {
    // Split into words, lowercase, remove special chars
    const tokens = text
      .toLowerCase()
      .split(/\s+/)
      .map(token => token.replace(/[^a-z0-9]/g, ''))
      .filter(token => token.length > 1);

    return tokens;
  }

  // ==================================================
  // CALCULATE TF (Term Frequency)
  // ==================================================

  calculateTF(token, tokens) {
    const count = tokens.filter(t => t === token).length;
    return count / Math.max(tokens.length, 1);
  }

  // ==================================================
  // CALCULATE IDF (Inverse Document Frequency)
  // ==================================================

  calculateIDF(token, corpus) {
    // How many documents contain this token?
    const docsWithToken = corpus.filter(doc =>
      this.tokenize(doc).includes(token)
    ).length;

    if (docsWithToken === 0) {
      return 0;  // Unknown token
    }

    // IDF = log(total docs / docs with token)
    const idf = Math.log(
      (corpus.length + 1) / (docsWithToken + 1)
    );

    return idf;
  }

  // ==================================================
  // CALCULATE TF-IDF VECTOR (Variable Length)
  // ==================================================

  calculateTFIDF(text, corpus = this.corpus) {
    const tokens = this.tokenize(text);
    const tfidfVector = {};

    tokens.forEach(token => {
      const tf = this.calculateTF(token, tokens);
      const idf = this.calculateIDF(token, corpus);
      const tfidf = tf * idf;

      tfidfVector[token] = tfidf;
    });

    return tfidfVector;
  }

  // ==================================================
  // HASH TOKEN TO 0-299 RANGE
  // ==================================================

  hashToken(token) {
    // Simple hash function
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      const char = token.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;  // Convert to 32-bit int
    }
    return Math.abs(hash) % this.vectorSize;
  }

  // ==================================================
  // EXPAND TO 300D VECTOR
  // ==================================================

  expandTo300D(tfidfVector) {
    // Initialize 300D vector with zeros
    const vector = new Array(this.vectorSize).fill(0);

    // For each token, add its TF-IDF score at hashed position
    Object.entries(tfidfVector).forEach(([token, tfidf]) => {
      const position = this.hashToken(token);
      vector[position] += tfidf;
    });

    return vector;
  }

  // ==================================================
  // NORMALIZE VECTOR (L2 NORM)
  // ==================================================

  normalizeVector(vector) {
    // Calculate magnitude
    const magnitude = Math.sqrt(
      vector.reduce((sum, val) => sum + val * val, 0)
    );

    if (magnitude === 0) {
      return vector;  // Prevent division by zero
    }

    // Divide each element by magnitude
    return vector.map(val => val / magnitude);
  }

  // ==================================================
  // FULL EMBEDDING PROCESS
  // ==================================================

  embedError(errorText, corpus = this.corpus) {
    console.log(`\n🧠 Embedding error: "${errorText.substring(0, 50)}..."`);

    // Step 1: TF-IDF
    const tfidfVector = this.calculateTFIDF(errorText, corpus);
    console.log(`   📊 TF-IDF: ${Object.keys(tfidfVector).length} tokens`);

    // Step 2: Expand to 300D
    const vector300D = this.expandTo300D(tfidfVector);
    console.log(`   ✅ Expanded to 300D`);

    // Step 3: Normalize
    const normalizedVector = this.normalizeVector(vector300D);
    console.log(`   ✅ Normalized (magnitude: 1.0)`);

    // Step 4: Create payload
    const embedding = {
      text: errorText,
      vector: normalizedVector,
      vectorSize: this.vectorSize,
      tokensCount: Object.keys(tfidfVector).length,
      magnitude: 1.0
    };

    console.log(`   ✅ Embedding complete!`);

    return embedding;
  }

  // ==================================================
  // BATCH EMBED ERRORS
  // ==================================================

  embedErrors(errorTexts) {
    console.log(`\n🧠 Batch embedding ${errorTexts.length} errors...`);

    // First, build corpus
    this.corpus = errorTexts;

    // Then embed each
    const embeddings = errorTexts.map((text, idx) => {
      process.stdout.write(`\r   [${idx + 1}/${errorTexts.length}] Processing...`);
      return this.embedError(text, this.corpus);
    });

    console.log(`\n   ✅ Batch complete: ${embeddings.length} embeddings`);

    return embeddings;
  }

  // ==================================================
  // COSINE SIMILARITY
  // ==================================================

  cosineSimilarity(vector1, vector2) {
    // Dot product
    const dotProduct = vector1.reduce((sum, val, idx) =>
      sum + val * vector2[idx], 0
    );

    // Magnitudes (should be 1.0 if normalized, but check)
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

    // Clamp to 0-1
    return Math.max(0, Math.min(1, similarity));
  }

  // ==================================================
  // FIND SIMILAR EMBEDDINGS
  // ==================================================

  findSimilar(queryEmbedding, allEmbeddings, topK = 5) {
    console.log(`\n🔍 Finding ${topK} similar embeddings...`);

    const similarities = allEmbeddings.map((embedding, idx) => ({
      index: idx,
      text: embedding.text,
      similarity: this.cosineSimilarity(
        queryEmbedding.vector,
        embedding.vector
      )
    }));

    // Sort by similarity
    const sorted = similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);

    console.log(`   ✅ Found ${sorted.length} matches:`);
    sorted.forEach((match, idx) => {
      console.log(`      ${idx + 1}. ${match.text.substring(0, 50)}... (${Math.round(match.similarity * 100)}%)`);
    });

    return sorted;
  }
}

// ==================================================
// CLI EXECUTION
// ==================================================

if (require.main === module) {
  const embedder = new VectorEmbedder(300);

  // Sample error corpus
  const errors = [
    "Column 'company' not found in table 'users'",
    "Cannot find module ErrorCaptureService",
    "Database connection timeout",
    "Column 'company_name' not found in table 'users'",
    "Import path not resolved: '../services/ErrorCaptureService'",
    "PostgreSQL connection pool exhausted",
    "Invalid route parameter in router configuration",
    "Missing required prop 'meta' in Vue component",
    "SQL syntax error near 'WHERE'",
    "Module not found: './ErrorCaptureService'"
  ];

  console.log('\n' + '═'.repeat(60));
  console.log('🧠 VECTOR EMBEDDER TEST');
  console.log('═'.repeat(60));

  // Embed all errors
  const embeddings = embedder.embedErrors(errors);

  // Test: Find similar to first error
  console.log('\n' + '═'.repeat(60));
  console.log('🔍 SIMILARITY TEST');
  console.log('═'.repeat(60));

  const queryError = "Column 'company' not found";
  console.log(`\nQuery: "${queryError}"`);

  const queryEmbedding = embedder.embedError(queryError, errors);
  const similar = embedder.findSimilar(queryEmbedding, embeddings, 5);

  console.log('\n' + '═'.repeat(60));
  console.log('✅ TEST COMPLETE');
  console.log('═'.repeat(60));
}

module.exports = { VectorEmbedder };
