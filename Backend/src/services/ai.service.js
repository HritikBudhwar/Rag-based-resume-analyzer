const { runInterviewReportPipeline } = require("../genai/pipelines/interviewReport.pipeline")
const { runResumePdfPipeline } = require("../genai/pipelines/resumePdf.pipeline")

async function generateInterviewReport({ resume, selfDescription, jobDescription }) {
    return runInterviewReportPipeline({ resume, selfDescription, jobDescription })
}

async function generateResumePdf({ resume, selfDescription, jobDescription }) {
    return runResumePdfPipeline({ resume, selfDescription, jobDescription })
}

module.exports = { generateInterviewReport, generateResumePdf }