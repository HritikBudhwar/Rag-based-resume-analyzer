const puppeteer = require("puppeteer")
const { genAIConfig } = require("../config")
const { loadPrompt, renderTemplate } = require("../promptLoader")
const { clampText } = require("../inputGuards")
const { generateJson } = require("../genaiClient")
const { resumePdfSchema } = require("../schemas")

async function generatePdfFromHtml(htmlContent) {
    const browser = await puppeteer.launch({
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
    })
    const page = await browser.newPage()
    await page.setContent(htmlContent, { waitUntil: "networkidle0" })

    const pdfBuffer = await page.pdf({
        format: "A4",
        margin: {
            top: "20mm",
            bottom: "20mm",
            left: "15mm",
            right: "15mm",
        },
        printBackground: true,
    })

    await browser.close()
    return pdfBuffer
}

async function runResumePdfPipeline({ resume, selfDescription, jobDescription }) {
    const template = loadPrompt(`prompts/resumeHtml.${genAIConfig.promptVersion}.txt`)
    const prompt = renderTemplate(template, {
        resume: clampText("resume", resume, genAIConfig.maxInputChars),
        selfDescription: clampText("selfDescription", selfDescription, genAIConfig.maxInputChars),
        jobDescription: clampText("jobDescription", jobDescription, genAIConfig.maxInputChars),
    })

    const json = await generateJson({
        model: genAIConfig.model,
        prompt,
        zodSchema: resumePdfSchema,
    })

    const parsed = resumePdfSchema.parse(json)
    return generatePdfFromHtml(parsed.html)
}

module.exports = {
    runResumePdfPipeline,
}
