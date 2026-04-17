const { GoogleGenAI } = require("@google/genai")
const { zodToJsonSchema } = require("zod-to-json-schema")
const { assertGenAIEnv, genAIConfig } = require("./config")

function createGenAIClient() {
    assertGenAIEnv()
    return new GoogleGenAI({ apiKey: process.env.GOOGLE_GENAI_API_KEY })
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
}

async function generateJson({ model, prompt, zodSchema }) {
    const ai = createGenAIClient()
    const jsonSchema = zodToJsonSchema(zodSchema)

    let attempt = 0
    let lastErr = null

    while (attempt <= genAIConfig.maxRetries) {
        try {
            const response = await ai.models.generateContent({
                model,
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: jsonSchema,
                },
            })

            const text = response && response.text ? response.text : ""
            return JSON.parse(text)
        } catch (err) {
            lastErr = err
            attempt += 1
            if (attempt > genAIConfig.maxRetries) break
            // simple exponential backoff
            await sleep(300 * Math.pow(2, attempt - 1))
        }
    }

    const message = lastErr && lastErr.message ? lastErr.message : String(lastErr)
    throw new Error(`GenAI JSON generation failed after retries: ${message}`)
}

async function embedTexts({ texts, model, outputDimensionality }) {
    if (genAIConfig.embeddingProvider === "ollama") {
        try {
            return await embedTextsWithOllama({ texts })
        } catch (err) {
            if (!genAIConfig.embeddingFallbackToGemini) {
                throw err
            }
        }
    }

    return embedTextsWithGemini({ texts, model, outputDimensionality })
}

async function embedTextsWithGemini({ texts, model, outputDimensionality }) {
    const ai = createGenAIClient()
    const results = []

    // Keep request sizes reasonable to avoid API limits.
    const batchSize = 32
    for (let i = 0; i < texts.length; i += batchSize) {
        const batch = texts.slice(i, i + batchSize)
        const response = await ai.models.embedContent({
            model,
            contents: batch,
            config: {
                outputDimensionality,
            },
        })

        const embeddings = response && response.embeddings ? response.embeddings : []
        for (const e of embeddings) {
            if (!e || !e.values) {
                throw new Error("Embedding response missing values")
            }
            results.push(e.values)
        }
    }

    return results
}

async function embedTextsWithOllama({ texts }) {
    const results = []
    const url = `${genAIConfig.ollamaBaseUrl}/api/embeddings`

    for (const text of texts) {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: genAIConfig.ollamaEmbeddingModel,
                prompt: text,
            }),
        })

        if (!response.ok) {
            throw new Error(`Ollama embeddings failed with status ${response.status}`)
        }

        const data = await response.json()
        if (!data || !Array.isArray(data.embedding)) {
            throw new Error("Ollama embedding response missing embedding array")
        }
        results.push(data.embedding)
    }

    return results
}

/**
 * Generate structured JSON from multimodal contents (e.g. PDF bytes + text prompt).
 * Uses the same retry & schema-enforcement logic as generateJson, but accepts
 * a raw `contents` array that can include inlineData parts.
 */
async function generateJsonWithContents({ model, contents, zodSchema }) {
    const ai = createGenAIClient()
    const jsonSchema = zodToJsonSchema(zodSchema)

    let attempt = 0
    let lastErr = null

    while (attempt <= genAIConfig.maxRetries) {
        try {
            const response = await ai.models.generateContent({
                model,
                contents,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: jsonSchema,
                },
            })

            const text = response && response.text ? response.text : ""
            return JSON.parse(text)
        } catch (err) {
            lastErr = err
            attempt += 1
            if (attempt > genAIConfig.maxRetries) break
            await sleep(300 * Math.pow(2, attempt - 1))
        }
    }

    const message = lastErr && lastErr.message ? lastErr.message : String(lastErr)
    throw new Error(`GenAI multimodal JSON generation failed after retries: ${message}`)
}

module.exports = {
    generateJson,
    generateJsonWithContents,
    embedTexts,
}
