/**
 * Match Agent
 * ───────────
 * Compares a candidate's resume profile against a job profile to produce
 * a match score, strengths, and skill gaps.
 *
 * Pre-computation:
 *   • Computes keyword overlap (Jaccard similarity) between resume skills
 *     and job required skills — gives the AI quantitative grounding
 *   • Identifies exact matching & missing skills programmatically
 *
 * AI Call:
 *   • Sends both structured profiles + keyword overlap stats to Gemini
 *
 * Post-processing:
 *   • Schema validation via Zod
 *   • Score calibration: blends AI score with keyword overlap score
 *   • Sorts skill gaps by severity (high → medium → low)
 *   • Deduplicates skill gaps
 */

const { genAIConfig } = require("../config")
const { loadPrompt, renderTemplate } = require("../promptLoader")
const { generateJson } = require("../genaiClient")
const { matchResultSchema } = require("../schemas")
const { createAgentLogger } = require("../agentLogger")
const { jaccardSimilarity } = require("../textPreprocessor")

const log = createAgentLogger("MatchAgent")

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 }

/**
 * Pre-compute keyword overlap between resume skills and job required skills.
 * Returns stats object and human-readable summary for prompt injection.
 */
function computeKeywordOverlap(resumeProfile, jobProfile) {
    const resumeSkills = (resumeProfile.skills || []).map((s) => s.toLowerCase().trim())
    const requiredSkills = (jobProfile.requiredSkills || []).map((s) => s.toLowerCase().trim())
    const niceToHaveSkills = (jobProfile.niceToHaveSkills || []).map((s) => s.toLowerCase().trim())

    const resumeSet = new Set(resumeSkills)
    const requiredSet = new Set(requiredSkills)

    // Exact matches
    const matchedRequired = requiredSkills.filter((s) => resumeSet.has(s))
    const missingRequired = requiredSkills.filter((s) => !resumeSet.has(s))
    const matchedNiceToHave = niceToHaveSkills.filter((s) => resumeSet.has(s))
    const extraSkills = resumeSkills.filter((s) => !requiredSet.has(s))

    // Jaccard similarity (fuzzy overlap)
    const jaccard = jaccardSimilarity(resumeSkills, requiredSkills)
    const overlapPercent = Math.round(jaccard * 100)

    const stats = {
        jaccardSimilarity: jaccard,
        overlapPercent,
        matchedRequired,
        missingRequired,
        matchedNiceToHave,
        extraSkills: extraSkills.slice(0, 10), // limit for prompt size
        totalResumeSkills: resumeSkills.length,
        totalRequiredSkills: requiredSkills.length,
    }

    // Human-readable summary for prompt injection
    const summary = [
        `Keyword overlap (Jaccard): ${overlapPercent}%`,
        `Matched required skills (${matchedRequired.length}/${requiredSkills.length}): ${matchedRequired.join(", ") || "none"}`,
        `Missing required skills: ${missingRequired.join(", ") || "none"}`,
        `Matched nice-to-have: ${matchedNiceToHave.join(", ") || "none"}`,
        `Additional candidate skills: ${extraSkills.slice(0, 10).join(", ") || "none"}`,
    ].join("\n")

    return { stats, summary }
}

/**
 * Calibrate the AI-generated score by blending it with the keyword overlap score.
 * Weight: 70% AI score, 30% keyword overlap — gives the AI primary authority but
 * anchors it against a quantitative baseline.
 */
function calibrateScore(aiScore, overlapPercent) {
    const AI_WEIGHT = 0.7
    const KEYWORD_WEIGHT = 0.3
    const blended = Math.round(aiScore * AI_WEIGHT + overlapPercent * KEYWORD_WEIGHT)
    return Math.max(0, Math.min(100, blended)) // clamp to 0–100
}

/**
 * Post-process the match result: calibrate score, sort gaps, deduplicate.
 */
function postProcessMatchResult(result, overlapStats) {
    const processed = { ...result }

    // ── Calibrate the match score ────────────────────────────────────
    const originalScore = processed.matchScore
    processed.matchScore = calibrateScore(originalScore, overlapStats.overlapPercent)
    processed._originalAiScore = originalScore
    processed._keywordOverlapPercent = overlapStats.overlapPercent
    processed._calibrationApplied = originalScore !== processed.matchScore

    // ── Sort skill gaps by severity (high first) ─────────────────────
    if (Array.isArray(processed.skillGaps)) {
        processed.skillGaps.sort((a, b) => {
            return (SEVERITY_ORDER[a.severity] || 2) - (SEVERITY_ORDER[b.severity] || 2)
        })
    }

    // ── Deduplicate skill gaps (case-insensitive) ────────────────────
    if (Array.isArray(processed.skillGaps)) {
        const seen = new Set()
        processed.skillGaps = processed.skillGaps.filter((g) => {
            const key = g.skill.toLowerCase().trim()
            if (seen.has(key)) return false
            seen.add(key)
            return true
        })
    }

    return processed
}

async function runMatchAgent({ resumeProfile, jobProfile }) {
    const ctx = log.start({
        resumeSkills: resumeProfile.skills || [],
        jobRequiredSkills: jobProfile.requiredSkills || [],
    })

    try {
        // ── Step 1: Pre-compute keyword overlap ──────────────────────
        const { stats: overlapStats, summary: overlapSummary } = computeKeywordOverlap(
            resumeProfile,
            jobProfile
        )

        log.info("Keyword overlap computed", {
            jaccardSimilarity: overlapStats.jaccardSimilarity.toFixed(3),
            overlapPercent: overlapStats.overlapPercent,
            matchedRequired: overlapStats.matchedRequired.length,
            missingRequired: overlapStats.missingRequired.length,
        })

        // ── Step 2: AI call with overlap stats injected ──────────────
        const template = loadPrompt("prompts/agentic/match.v1.txt")
        const prompt = renderTemplate(template, {
            resumeProfileJson: JSON.stringify(resumeProfile),
            jobProfileJson: JSON.stringify(jobProfile),
            keywordOverlap: overlapSummary,
        })

        const json = await generateJson({
            model: genAIConfig.model,
            prompt,
            zodSchema: matchResultSchema,
        })

        // ── Step 3: Zod validation ───────────────────────────────────
        const validated = matchResultSchema.parse(json)

        // ── Step 4: Post-processing — calibrate & sort ───────────────
        const result = postProcessMatchResult(validated, overlapStats)

        log.end(ctx, {
            matchScore: result.matchScore,
            originalAiScore: result._originalAiScore,
            calibrationApplied: result._calibrationApplied,
            skillGapsCount: result.skillGaps.length,
            strengthsCount: result.strengths.length,
        })

        return result
    } catch (error) {
        log.fail(ctx, error)
        throw error
    }
}

module.exports = {
    runMatchAgent,
}
