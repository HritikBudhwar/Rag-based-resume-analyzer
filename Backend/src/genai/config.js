function assertGenAIEnv() {
    const missing = []

    // Generation currently uses Gemini in this project.
    if (!process.env.GOOGLE_GENAI_API_KEY) {
        missing.push("GOOGLE_GENAI_API_KEY")
    }

    if (missing.length > 0) {
        throw new Error(`Missing required GenAI env vars: ${missing.join(", ")}`)
    }
}

const genAIConfig = {
    model: process.env.GENAI_MODEL || "gemini-2.5-flash",
    maxRetries: Number(process.env.GENAI_MAX_RETRIES || 2),
    promptVersion: "v2",
    ragEnabled: String(process.env.GENAI_RAG_ENABLED || "false").toLowerCase() === "true",
    ragTopK: Number(process.env.GENAI_RAG_TOP_K || 6),
    ragChunkSize: Number(process.env.GENAI_RAG_CHUNK_SIZE || 900),
    ragChunkOverlap: Number(process.env.GENAI_RAG_CHUNK_OVERLAP || 150),
    ragMaxChunks: Number(process.env.GENAI_RAG_MAX_CHUNKS || 60),
    embeddingProvider: process.env.GENAI_EMBEDDING_PROVIDER || "gemini",
    embeddingModel: process.env.GENAI_EMBEDDING_MODEL || "models/embedding-001",
    embeddingDim: Number(process.env.GENAI_EMBEDDING_DIM || 768),
    embeddingFallbackToGemini: String(process.env.GENAI_EMBEDDING_FALLBACK_TO_GEMINI || "false").toLowerCase() === "true",
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434",
    ollamaEmbeddingModel: process.env.OLLAMA_EMBEDDING_MODEL || "nomic-embed-text",
    maxRagExcerptsChars: Number(process.env.GENAI_RAG_MAX_EXCERPTS_CHARS || 9000),
    // Large resume/job-description inputs can explode token use.
    // We cap size defensively and keep this configurable.
    maxInputChars: Number(process.env.GENAI_MAX_INPUT_CHARS || 15000),
}

module.exports = {
    assertGenAIEnv,
    genAIConfig,
}
