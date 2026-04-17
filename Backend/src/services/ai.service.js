const { runInterviewReportAgenticOrFallback } = require("../genai/interviewReport.agenticOrFallback")
const { runInterviewReportPipeline } = require("../genai/pipelines/interviewReport.pipeline")
const { runResumePdfPipeline } = require("../genai/pipelines/resumePdf.pipeline")

/**
 * Primary interview report generation function.
 * Uses the agentic multi-agent flow with automatic fallback to the
 * single-prompt pipeline if any agent fails.
 */
async function generateInterviewReport({ resume, selfDescription, jobDescription, resumePdfBuffer, resumePdfMimeType }) {
    return runInterviewReportAgenticOrFallback({
        resume,
        selfDescription,
        jobDescription,
        resumePdfBuffer,
        resumePdfMimeType,
    })
}

async function generateResumePdf({ resume, selfDescription, jobDescription }) {
    return runResumePdfPipeline({ resume, selfDescription, jobDescription })
}

module.exports = { generateInterviewReport, generateResumePdf }