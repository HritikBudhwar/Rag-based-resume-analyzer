/**
 * Resume Extract Agent
 * ────────────────────
 * Extracts a structured candidate profile from resume text (or raw PDF).
 *
 * Pre-processing:
 *   • Text normalisation (whitespace, control chars)
 *   • Resume section detection (Education, Experience, Skills, etc.)
 *   • Keyword extraction via stop-word removal & frequency analysis
 *
 * AI Call:
 *   • Text-based: sends normalised resume text + self-description to Gemini
 *   • Multimodal: sends raw PDF bytes alongside the text prompt when pdf-parse
 *     couldn't extract meaningful text (e.g. scanned/image PDFs)
 *
 * Post-processing:
 *   • Schema validation via Zod
 *   • Merge programmatically detected sections/keywords into profile
 *   • Ensure minimum field completeness (skills, experience, highlights)
 */

const { genAIConfig } = require("../config")
const { loadPrompt, renderTemplate } = require("../promptLoader")
const { clampText } = require("../inputGuards")
const { generateJson, generateJsonWithContents } = require("../genaiClient")
const { resumeProfileSchema } = require("../schemas")
const { createAgentLogger } = require("../agentLogger")
const {
    normalizeText,
    extractKeywords,
    detectResumeSections,
} = require("../textPreprocessor")

const log = createAgentLogger("ResumeExtractAgent")

/**
 * Validate and enrich the AI-extracted profile with programmatic analysis.
 */
function postProcessProfile(profile, { detectedSections, extractedKeywords, normalizedResume }) {
    const enriched = { ...profile }

    // ── Merge programmatically extracted keywords into skills ─────────
    // If the AI missed skills that our keyword extractor found, add them.
    const aiSkillsLower = new Set((enriched.skills || []).map((s) => s.toLowerCase()))
    const keywordSkills = extractedKeywords
        .filter((k) => k.count >= 2)        // must appear at least twice
        .map((k) => k.word)
        .filter((w) => !aiSkillsLower.has(w))
        .filter((w) => w.length >= 2)
        .slice(0, 5)                         // add up to 5 extra keywords

    if (keywordSkills.length > 0) {
        enriched.skills = [...(enriched.skills || []), ...keywordSkills]
    }

    // ── Attach detected sections as metadata ─────────────────────────
    enriched._detectedSections = detectedSections
    enriched._keywordCount = extractedKeywords.length

    // ── Ensure highlights array is non-empty ─────────────────────────
    if (!enriched.highlights || enriched.highlights.length === 0) {
        enriched.highlights = ["Resume parsed successfully"]
    }

    // ── Ensure skills array is non-empty ─────────────────────────────
    if (!enriched.skills || enriched.skills.length === 0) {
        // Fallback: use top keywords as skills
        enriched.skills = extractedKeywords.slice(0, 5).map((k) => k.word)
    }

    // ── Deduplicate skills (case-insensitive) ────────────────────────
    const seen = new Set()
    enriched.skills = enriched.skills.filter((s) => {
        const lower = s.toLowerCase()
        if (seen.has(lower)) return false
        seen.add(lower)
        return true
    })

    return enriched
}

async function runResumeExtractAgent({ resume, selfDescription, resumePdfBuffer, resumePdfMimeType }) {
    const ctx = log.start({ resume, selfDescription })

    try {
        const safeSelf = clampText("selfDescription", selfDescription, genAIConfig.maxInputChars)

        // ── Step 1: Text normalisation ───────────────────────────────
        const normalizedResume = normalizeText(resume)
        log.info("Pre-processing complete", {
            originalLength: (resume || "").length,
            normalizedLength: normalizedResume.length,
        })

        // ── Step 2: Programmatic analysis (before AI call) ───────────
        const detectedSections = detectResumeSections(normalizedResume)
        const extractedKeywords = extractKeywords(normalizedResume, 30)

        log.info("Section detection & keyword extraction done", {
            detectedSections,
            topKeywords: extractedKeywords.slice(0, 10).map((k) => k.word),
        })

        // ── Step 3: AI call ──────────────────────────────────────────
        let json

        if (resumePdfBuffer && resumePdfBuffer.length > 0) {
            // Multimodal path – send raw PDF bytes to Gemini
            log.info("Using multimodal PDF extraction path", {
                pdfSizeBytes: resumePdfBuffer.length,
                mimeType: resumePdfMimeType || "application/pdf",
            })

            const template = loadPrompt("prompts/agentic/resumeExtractFromPdf.v1.txt")
            const prompt = renderTemplate(template, { selfDescription: safeSelf })

            const contents = [
                {
                    role: "user",
                    parts: [
                        { text: prompt },
                        {
                            inlineData: {
                                mimeType: resumePdfMimeType || "application/pdf",
                                data: Buffer.from(resumePdfBuffer).toString("base64"),
                            },
                        },
                    ],
                },
            ]

            json = await generateJsonWithContents({
                model: genAIConfig.model,
                contents,
                zodSchema: resumeProfileSchema,
            })
        } else {
            // Text-based path
            log.info("Using text-based extraction path")

            const template = loadPrompt("prompts/agentic/resumeExtract.v1.txt")
            const prompt = renderTemplate(template, {
                resume: clampText("resume", normalizedResume, genAIConfig.maxInputChars),
                selfDescription: safeSelf,
            })

            json = await generateJson({
                model: genAIConfig.model,
                prompt,
                zodSchema: resumeProfileSchema,
            })
        }

        // ── Step 4: Zod validation ───────────────────────────────────
        const validated = resumeProfileSchema.parse(json)

        // ── Step 5: Post-processing – enrich with programmatic data ──
        const enriched = postProcessProfile(validated, {
            detectedSections,
            extractedKeywords,
            normalizedResume,
        })

        log.end(ctx, {
            skillsCount: enriched.skills.length,
            experienceCount: (enriched.experience || []).length,
            highlightsCount: (enriched.highlights || []).length,
            sectionsDetected: detectedSections.length,
        })

        return enriched
    } catch (error) {
        log.fail(ctx, error)
        throw error
    }
}

module.exports = {
    runResumeExtractAgent,
}
