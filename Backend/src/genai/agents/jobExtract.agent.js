/**
 * Job Extract Agent
 * ─────────────────
 * Extracts a structured job profile from a raw job description.
 *
 * Pre-processing:
 *   • Text normalisation (whitespace, encoding artefacts)
 *   • Job section detection (Requirements, Responsibilities, etc.)
 *   • Keyword extraction via stop-word removal for skill identification
 *
 * AI Call:
 *   • Sends normalised job description with detected sections context to Gemini
 *
 * Post-processing:
 *   • Schema validation via Zod
 *   • Skill deduplication (case-insensitive)
 *   • Ensure minimum field completeness
 *   • Normalise skill casing for consistency
 */

const { genAIConfig } = require("../config")
const { loadPrompt, renderTemplate } = require("../promptLoader")
const { clampText } = require("../inputGuards")
const { generateJson } = require("../genaiClient")
const { jobProfileSchema } = require("../schemas")
const { createAgentLogger } = require("../agentLogger")
const {
    normalizeText,
    extractKeywords,
    detectJobSections,
} = require("../textPreprocessor")

const log = createAgentLogger("JobExtractAgent")

/**
 * Deduplicate and normalise a skills array (case-insensitive, trim).
 */
function deduplicateSkills(skills) {
    if (!Array.isArray(skills)) return []
    const seen = new Set()
    const result = []

    for (const skill of skills) {
        const trimmed = skill.trim()
        const lower = trimmed.toLowerCase()
        if (!lower || seen.has(lower)) continue
        seen.add(lower)
        result.push(trimmed)
    }

    return result
}

/**
 * Post-process the AI-extracted job profile for quality.
 */
function postProcessJobProfile(profile, { detectedSections, extractedKeywords }) {
    const enriched = { ...profile }

    // ── Deduplicate required and nice-to-have skills ─────────────────
    enriched.requiredSkills = deduplicateSkills(enriched.requiredSkills)
    enriched.niceToHaveSkills = deduplicateSkills(enriched.niceToHaveSkills || [])

    // ── Remove skills from nice-to-have that are already in required ─
    const requiredLower = new Set(enriched.requiredSkills.map((s) => s.toLowerCase()))
    enriched.niceToHaveSkills = enriched.niceToHaveSkills.filter(
        (s) => !requiredLower.has(s.toLowerCase())
    )

    // ── Ensure title is non-empty ────────────────────────────────────
    if (!enriched.title || !enriched.title.trim()) {
        // Fallback: use the most frequent keyword as a substitute
        enriched.title = extractedKeywords.length > 0
            ? extractedKeywords[0].word
            : "Unknown Position"
    }

    // ── Ensure at least one required skill ───────────────────────────
    if (enriched.requiredSkills.length === 0) {
        enriched.requiredSkills = extractedKeywords
            .slice(0, 5)
            .map((k) => k.word)
    }

    // ── Attach metadata ──────────────────────────────────────────────
    enriched._detectedJobSections = detectedSections
    enriched._keywordCount = extractedKeywords.length

    return enriched
}

async function runJobExtractAgent({ jobDescription }) {
    const ctx = log.start({ jobDescription })

    try {
        // ── Step 1: Text normalisation ───────────────────────────────
        const normalizedJob = normalizeText(jobDescription)
        log.info("Pre-processing complete", {
            originalLength: (jobDescription || "").length,
            normalizedLength: normalizedJob.length,
        })

        // ── Step 2: Programmatic analysis ────────────────────────────
        const detectedSections = detectJobSections(normalizedJob)
        const extractedKeywords = extractKeywords(normalizedJob, 25)

        log.info("Section detection & keyword extraction done", {
            detectedSections,
            topKeywords: extractedKeywords.slice(0, 8).map((k) => k.word),
        })

        // ── Step 3: AI call ──────────────────────────────────────────
        const template = loadPrompt("prompts/agentic/jobExtract.v1.txt")
        const prompt = renderTemplate(template, {
            jobDescription: clampText("jobDescription", normalizedJob, genAIConfig.maxInputChars),
        })

        const json = await generateJson({
            model: genAIConfig.model,
            prompt,
            zodSchema: jobProfileSchema,
        })

        // ── Step 4: Zod validation ───────────────────────────────────
        const validated = jobProfileSchema.parse(json)

        // ── Step 5: Post-processing ──────────────────────────────────
        const enriched = postProcessJobProfile(validated, {
            detectedSections,
            extractedKeywords,
        })

        log.end(ctx, {
            title: enriched.title,
            requiredSkillsCount: enriched.requiredSkills.length,
            niceToHaveSkillsCount: (enriched.niceToHaveSkills || []).length,
            responsibilitiesCount: (enriched.responsibilities || []).length,
            sectionsDetected: detectedSections.length,
        })

        return enriched
    } catch (error) {
        log.fail(ctx, error)
        throw error
    }
}

module.exports = {
    runJobExtractAgent,
}
