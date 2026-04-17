const { runInterviewReportPipeline } = require("./pipelines/interviewReport.pipeline")
const { runResumeExtractAgent } = require("./agents/resumeExtract.agent")
const { runJobExtractAgent } = require("./agents/jobExtract.agent")
const { runMatchAgent } = require("./agents/match.agent")
const { runQuestionsAgent } = require("./agents/questions.agent")
const { runPreparationPlanAgent } = require("./agents/preparationPlan.agent")
const { runReportComposerAgent } = require("./agents/reportComposer.agent")
const { runRepairInterviewReportAgent } = require("./agents/repairInterviewReport.agent")
const { genAIConfig } = require("./config")

/**
 * Strip internal metadata fields (prefixed with _) from a report object
 * so they don't get saved to MongoDB and cause validation errors.
 */
function stripInternalFields(obj) {
    if (!obj || typeof obj !== "object") return obj
    const cleaned = {}
    for (const [key, value] of Object.entries(obj)) {
        if (!key.startsWith("_")) {
            cleaned[key] = value
        }
    }
    return cleaned
}

/**
 * Standalone orchestrator (not wired yet):
 * - Tries the agentic flow first
 * - Falls back to the existing interview report pipeline on any failure
 */
async function runInterviewReportAgenticOrFallback({
    resume,
    selfDescription,
    jobDescription,
    resumePdfBuffer,
    resumePdfMimeType,
}) {
    try {
        const resumeProfile = await runResumeExtractAgent({
            resume,
            selfDescription,
            resumePdfBuffer,
            resumePdfMimeType,
        })

        const jobProfile = await runJobExtractAgent({ jobDescription })
        const matchResult = await runMatchAgent({ resumeProfile, jobProfile })
        const questions = await runQuestionsAgent({ jobProfile, matchResult, resumeProfile })
        const preparationPlanResult = await runPreparationPlanAgent({ jobProfile, matchResult })

        let report = runReportComposerAgent({
            jobProfile,
            matchResult,
            questions,
            preparationPlanResult,
        })

        // Optional repair pass to keep output consistent with report schema.
        report = await runRepairInterviewReportAgent({
            report,
            issues: [ "Validate structure and patch any missing/invalid fields." ],
        })

        // Strip internal _ fields before returning
        const cleanReport = stripInternalFields(report)

        return {
            report: cleanReport,
            meta: {
                flow: "agentic",
                fallbackUsed: false,
                genaiModel: genAIConfig.model,
                promptVersion: genAIConfig.promptVersion,
                ragEnabled: false,
                ragTopK: 0,
                ragExcerptsCount: 0,
                ragResumeExcerpts: [],
                ragEmbeddingModel: genAIConfig.embeddingModel,
                ragEmbeddingProvider: genAIConfig.embeddingProvider,
            },
        }
    } catch (agenticError) {
        const fallback = await runInterviewReportPipeline({
            resume,
            selfDescription,
            jobDescription,
        })

        return {
            ...fallback,
            meta: {
                ...fallback.meta,
                flow: "pipeline_fallback",
                fallbackUsed: true,
                agenticError: agenticError && agenticError.message ? agenticError.message : String(agenticError),
            },
        }
    }
}

module.exports = {
    runInterviewReportAgenticOrFallback,
}
