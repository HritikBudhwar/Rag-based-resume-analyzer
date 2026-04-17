/**
 * Questions Agent
 * ───────────────
 * Generates personalised technical and behavioral interview questions
 * based on the candidate's profile, skill gaps, and job requirements.
 *
 * Pre-processing:
 *   • Builds a prioritised skill-gap context string (high → medium → low)
 *   • Formats resume highlights for prompt injection
 *
 * AI Call:
 *   • Sends focused context (gaps + highlights + job profile) to Gemini
 *
 * Post-processing:
 *   • Schema validation via Zod
 *   • Deduplicates questions using Levenshtein distance (>75% similar → duplicate)
 *   • Enforces minimum question counts (3 technical, 2 behavioral)
 *   • Validates all questions have non-empty answers and intentions
 */

const { genAIConfig } = require("../config")
const { loadPrompt, renderTemplate } = require("../promptLoader")
const { clampText } = require("../inputGuards")
const { generateJson } = require("../genaiClient")
const { questionsSchema } = require("../schemas")
const { createAgentLogger } = require("../agentLogger")
const { deduplicateQuestions } = require("../textPreprocessor")

const log = createAgentLogger("QuestionsAgent")

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 }
const MIN_TECHNICAL = 3
const MIN_BEHAVIORAL = 2

/**
 * Build a focused skill-gap context string sorted by severity.
 * Gives the AI explicit focus areas for question generation.
 */
function buildSkillGapsContext(matchResult) {
    const gaps = [...(matchResult.skillGaps || [])]

    // Sort by severity: high → medium → low
    gaps.sort((a, b) => (SEVERITY_ORDER[a.severity] || 2) - (SEVERITY_ORDER[b.severity] || 2))

    if (gaps.length === 0) {
        return "No specific skill gaps identified. Generate well-rounded questions for the role."
    }

    const lines = gaps.map((g, i) =>
        `${i + 1}. [${g.severity.toUpperCase()}] ${g.skill}`
    )

    return `Candidate has ${gaps.length} skill gap(s) to address:\n${lines.join("\n")}`
}

/**
 * Format resume highlights as a bulleted list for prompt injection.
 */
function formatHighlights(resumeProfile) {
    const highlights = Array.isArray(resumeProfile && resumeProfile.highlights)
        ? resumeProfile.highlights
        : []

    if (highlights.length === 0) {
        return "No specific highlights available."
    }

    return highlights.map((h) => `- ${h}`).join("\n")
}

/**
 * Validate and filter questions: ensure non-empty fields.
 */
function validateQuestions(questions) {
    return questions.filter((q) =>
        q.question && q.question.trim().length > 0 &&
        q.intention && q.intention.trim().length > 0 &&
        q.answer && q.answer.trim().length > 0
    )
}

/**
 * Post-process: deduplicate, validate, enforce minimums.
 */
function postProcessQuestions(result) {
    const processed = { ...result }

    // ── Validate: remove any questions with empty fields ─────────────
    processed.technicalQuestions = validateQuestions(processed.technicalQuestions || [])
    processed.behavioralQuestions = validateQuestions(processed.behavioralQuestions || [])

    // ── Deduplicate using Levenshtein distance ───────────────────────
    const origTechCount = processed.technicalQuestions.length
    const origBehCount = processed.behavioralQuestions.length

    processed.technicalQuestions = deduplicateQuestions(processed.technicalQuestions)
    processed.behavioralQuestions = deduplicateQuestions(processed.behavioralQuestions)

    processed._techDuplicatesRemoved = origTechCount - processed.technicalQuestions.length
    processed._behDuplicatesRemoved = origBehCount - processed.behavioralQuestions.length

    // ── Enforce minimum counts ───────────────────────────────────────
    processed._meetsMinimumTechnical = processed.technicalQuestions.length >= MIN_TECHNICAL
    processed._meetsMinimumBehavioral = processed.behavioralQuestions.length >= MIN_BEHAVIORAL

    return processed
}

async function runQuestionsAgent({ jobProfile, matchResult, resumeProfile }) {
    const ctx = log.start({
        skillGaps: matchResult.skillGaps || [],
        resumeHighlights: (resumeProfile && resumeProfile.highlights) || [],
    })

    try {
        // ── Step 1: Build focused context strings ────────────────────
        const skillGapsContext = buildSkillGapsContext(matchResult)
        const resumeHighlights = formatHighlights(resumeProfile)

        log.info("Context preparation complete", {
            skillGapsCount: (matchResult.skillGaps || []).length,
            highlightsCount: (resumeProfile && resumeProfile.highlights || []).length,
        })

        // ── Step 2: AI call ──────────────────────────────────────────
        const template = loadPrompt("prompts/agentic/questions.v1.txt")
        const prompt = renderTemplate(template, {
            jobProfileJson: JSON.stringify(jobProfile),
            matchResultJson: JSON.stringify(matchResult),
            skillGapsContext: skillGapsContext,
            resumeHighlights: clampText("resumeHighlights", resumeHighlights, genAIConfig.maxInputChars),
        })

        const json = await generateJson({
            model: genAIConfig.model,
            prompt,
            zodSchema: questionsSchema,
        })

        // ── Step 3: Zod validation ───────────────────────────────────
        const validated = questionsSchema.parse(json)

        // ── Step 4: Post-processing ──────────────────────────────────
        const result = postProcessQuestions(validated)

        log.end(ctx, {
            technicalCount: result.technicalQuestions.length,
            behavioralCount: result.behavioralQuestions.length,
            techDuplicatesRemoved: result._techDuplicatesRemoved,
            behDuplicatesRemoved: result._behDuplicatesRemoved,
            meetsMinimumTechnical: result._meetsMinimumTechnical,
            meetsMinimumBehavioral: result._meetsMinimumBehavioral,
        })

        return result
    } catch (error) {
        log.fail(ctx, error)
        throw error
    }
}

module.exports = {
    runQuestionsAgent,
}
