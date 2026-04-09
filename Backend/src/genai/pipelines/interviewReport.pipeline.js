const { genAIConfig } = require("../config")
const { loadPrompt, renderTemplate } = require("../promptLoader")
const { clampText } = require("../inputGuards")
const { generateJson } = require("../genaiClient")
const { interviewReportSchema } = require("../schemas")
const { retrieveTopResumeExcerpts } = require("../rag/retrieveResumeExcerpts")

async function runInterviewReportPipeline({ resume, selfDescription, jobDescription }) {
    const template = loadPrompt(`prompts/interviewReport.${genAIConfig.promptVersion}.txt`)

    let resumeForPrompt = clampText("resume", resume, genAIConfig.maxInputChars)
    let ragMeta = {
        ragUsed: false,
        ragExcerptsCount: 0,
        ragResumeExcerpts: [],
    }
    if (genAIConfig.ragEnabled) {
        const retrieved = await retrieveTopResumeExcerpts({ resume, jobDescription })
        if (retrieved) {
            resumeForPrompt = clampText("resume_excerpts", retrieved.excerptText, genAIConfig.maxInputChars)
            ragMeta = {
                ragUsed: true,
                ragExcerptsCount: retrieved.excerpts.length,
                ragResumeExcerpts: retrieved.excerpts,
            }
        }
    }

    const prompt = renderTemplate(template, {
        resume: resumeForPrompt,
        selfDescription: clampText("selfDescription", selfDescription, genAIConfig.maxInputChars),
        jobDescription: clampText("jobDescription", jobDescription, genAIConfig.maxInputChars),
    })

    const json = await generateJson({
        model: genAIConfig.model,
        prompt,
        zodSchema: interviewReportSchema,
    })

    // Extra safety: validate the parsed JSON matches our expectations.
    const report = interviewReportSchema.parse(json)
    const meta = {
        genaiModel: genAIConfig.model,
        promptVersion: genAIConfig.promptVersion,
        ragEnabled: genAIConfig.ragEnabled,
        ragTopK: genAIConfig.ragTopK,
        ...ragMeta,
        ragEmbeddingModel: genAIConfig.embeddingModel,
        ragEmbeddingProvider: genAIConfig.embeddingProvider,
    }

    return { report, meta }
}

module.exports = {
    runInterviewReportPipeline,
}
