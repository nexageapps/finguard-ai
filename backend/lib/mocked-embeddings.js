/**
 * Mocked Embeddings Service for Local Development
 * Provides deterministic embeddings based on text hashing
 */
module.exports = class MockedEmbeddings {
  constructor() {
    this.dimension = 1536; // OpenAI ada-002 dimension
    this.model = 'mocked-embeddings-local';
  }

  /**
   * Generate mock embedding vector from text
   * Uses simple hash-based approach for deterministic results
   */
  async getEmbedding(text) {
    if (!text || typeof text !== 'string') {
      throw new Error('Invalid input text for embedding generation');
    }

    // Simple deterministic hash-based embedding
    const embedding = new Array(this.dimension).fill(0);
    const textLower = text.toLowerCase();
    
    // Distribute hash values across embedding dimensions
    for (let i = 0; i < textLower.length; i++) {
      const charCode = textLower.charCodeAt(i);
      const index = (charCode * (i + 1)) % this.dimension;
      embedding[index] += (charCode / 1000) - 0.05;
    }
    
    // Normalize to unit vector (cosine similarity compatible)
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    const normalized = embedding.map(val => magnitude > 0 ? val / magnitude : 0);
    
    return {
      embedding: normalized,
      model: this.model,
      dimensions: this.dimension
    };
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  cosineSimilarity(vecA, vecB) {
    if (vecA.length !== vecB.length) {
      throw new Error('Vectors must have same dimensions');
    }
    
    let dotProduct = 0;
    let magA = 0;
    let magB = 0;
    
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      magA += vecA[i] * vecA[i];
      magB += vecB[i] * vecB[i];
    }
    
    return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
  }
};
