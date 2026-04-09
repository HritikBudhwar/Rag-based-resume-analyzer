const { genAIConfig } = require("../config")
const { embedTexts } = require("../genaiClient")
const { chunkText } = require("./chunker")

function cosineSimilarity(a, b) {
    if (!a || !b || a.length !== b.length) return -1
    let dot = 0
    let normA = 0
    let normB = 0

    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i]
        normA += a[i] * a[i]
        normB += b[i] * b[i]
    }

    if (normA === 0 || normB === 0) return -1
    return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

function assembleExcerpts(excerpts) {
    return excerpts.map((x, idx) => `[Excerpt ${idx + 1}]\\n${x}`).join("\\n\\n---\\n\\n")
}

async function retrieveTopResumeExcerpts({ resume, jobDescription }) {
    if (!genAIConfig.ragEnabled) return null

    const resumeChunks = chunkText(resume, {
        chunkSize: genAIConfig.ragChunkSize,
        overlap: genAIConfig.ragChunkOverlap,
    })

    if (resumeChunks.length === 0) return null

    const safeChunks = resumeChunks.slice(0, genAIConfig.ragMaxChunks)

    const query = String(jobDescription || "").trim()
    if (!query) return null

    // Embed resume chunks + the query (job description). We only retrieve from resume;
    // the full job description can be passed (truncated) to keep the prompt grounded.
    const [queryEmbedding] = await embedTexts({
        texts: [query],
        model: genAIConfig.embeddingModel,
        outputDimensionality: genAIConfig.embeddingDim,
    })

    const chunkEmbeddings = await embedTexts({
        texts: safeChunks,
        model: genAIConfig.embeddingModel,
        outputDimensionality: genAIConfig.embeddingDim,
    })

    const scored = safeChunks.map((chunk, i) => ({
        chunk,
        score: cosineSimilarity(queryEmbedding, chunkEmbeddings[i]),
    }))

    scored.sort((a, b) => b.score - a.score)
    const top = scored.slice(0, genAIConfig.ragTopK).map((x) => x.chunk)

    // Hard cap the excerpt characters so prompt size stays safe.
    const assembledChunks = []
    let used = 0
    const max = genAIConfig.maxRagExcerptsChars
    for (const c of top) {
        if (used >= max) break
        const remaining = max - used
        const part = c.slice(0, remaining)
        assembledChunks.push(part)
        used += part.length
    }

    if (assembledChunks.length === 0) return null
    return {
        excerptText: assembleExcerpts(assembledChunks),
        excerpts: assembledChunks,
    }
}

module.exports = {
    retrieveTopResumeExcerpts,
}

