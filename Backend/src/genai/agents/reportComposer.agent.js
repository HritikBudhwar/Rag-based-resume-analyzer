/**
 * Report Composer Agent
 * ─────────────────────
 * Deterministic (non-AI) agent that stitches together outputs from the
 * upstream agents into a unified interview report object.
 *
 * This agent does NOT call Gemini — it performs pure JavaScript logic:
 *
 * Enrichment:
 *   • Computes summary statistics (total questions, gap counts by severity)
 *   • Calculates a readiness level label based on match score ranges
 *   • Generates a human-readable summary string
 *
 * Validation:
 *   • Validates all required inputs are present before composing
 *   • Ensures arrays are non-null and properly structured
 *
 * Logging:
 *   • Logs composition stats and timing
 */

const { createAgentLogger } = require("../agentLogger")

const log = createAgentLogger("ReportComposerAgent")

/**
 * Determine a human-readable readiness level based on match score.
 */
function computeReadinessLevel(matchScore) {
    if (matchScore >= 85) return "Strong Match"
    if (matchScore >= 70) return "Good Match"
    if (matchScore >= 50) return "Moderate Match"
    if (matchScore >= 30) return "Needs Improvement"
    return "Significant Gap"
}

/**
 * Compute summary statistics from the composed report data.
 */
function computeSummaryStats({ matchResult, questions, preparationPlanResult }) {
    const skillGaps = matchResult.skillGaps || []
    const technicalQuestions = questions.technicalQuestions || []
    const behavioralQuestions = questions.behavioralQuestions || []
    const plan = preparationPlanResult.preparationPlan || []

    return {
        totalQuestions: technicalQuestions.length + behavioralQuestions.length,
        technicalQuestionCount: technicalQuestions.length,
        behavioralQuestionCount: behavioralQuestions.length,
        totalSkillGaps: skillGaps.length,
        highSeverityGaps: skillGaps.filter((g) => g.severity === "high").length,
        mediumSeverityGaps: skillGaps.filter((g) => g.severity === "medium").length,
        lowSeverityGaps: skillGaps.filter((g) => g.severity === "low").length,
        preparationDays: plan.length,
        totalPreparationTasks: plan.reduce((sum, day) => sum + (day.tasks || []).length, 0),
    }
}

/**
 * Generate a human-readable summary paragraph.
 */
function generateSummary({ title, matchScore, readinessLevel, stats }) {
    const parts = [
        `Interview preparation report for "${title}".`,
        `Match score: ${matchScore}/100 (${readinessLevel}).`,
        `${stats.totalQuestions} interview questions generated (${stats.technicalQuestionCount} technical, ${stats.behavioralQuestionCount} behavioral).`,
    ]

    if (stats.totalSkillGaps > 0) {
        parts.push(`${stats.totalSkillGaps} skill gap(s) identified (${stats.highSeverityGaps} high, ${stats.mediumSeverityGaps} medium, ${stats.lowSeverityGaps} low severity).`)
    } else {
        parts.push("No significant skill gaps identified.")
    }

    parts.push(`${stats.preparationDays}-day preparation plan with ${stats.totalPreparationTasks} total tasks.`)

    return parts.join(" ")
}

/**
 * Validate that all required inputs are present and well-formed.
 */
function validateInputs({ jobProfile, matchResult, questions, preparationPlanResult }) {
    const errors = []

    if (!jobProfile) errors.push("jobProfile is missing")
    if (!matchResult) errors.push("matchResult is missing")
    if (!questions) errors.push("questions is missing")
    if (!preparationPlanResult) errors.push("preparationPlanResult is missing")

    if (matchResult && (matchResult.matchScore == null || typeof matchResult.matchScore !== "number")) {
        errors.push("matchResult.matchScore is missing or not a number")
    }

    if (questions && !Array.isArray(questions.technicalQuestions)) {
        errors.push("questions.technicalQuestions is not an array")
    }

    if (questions && !Array.isArray(questions.behavioralQuestions)) {
        errors.push("questions.behavioralQuestions is not an array")
    }

    if (preparationPlanResult && !Array.isArray(preparationPlanResult.preparationPlan)) {
        errors.push("preparationPlanResult.preparationPlan is not an array")
    }

    return errors
}

function runReportComposerAgent({ jobProfile, matchResult, questions, preparationPlanResult }) {
    const ctx = log.start({
        jobTitle: jobProfile && jobProfile.title,
        matchScore: matchResult && matchResult.matchScore,
    })

    try {
        // ── Step 1: Validate all inputs ──────────────────────────────
        const validationErrors = validateInputs({ jobProfile, matchResult, questions, preparationPlanResult })

        if (validationErrors.length > 0) {
            log.warn("Input validation warnings", { errors: validationErrors })
        }

        // ── Step 2: Extract the title ────────────────────────────────
        const title = (jobProfile && jobProfile.title) ? jobProfile.title : "Interview Preparation Report"

        // ── Step 3: Compose the report ───────────────────────────────
        const report = {
            title,
            matchScore: matchResult.matchScore,
            technicalQuestions: questions.technicalQuestions,
            behavioralQuestions: questions.behavioralQuestions,
            skillGaps: (matchResult.skillGaps || []).map((g) => ({
                skill: g.skill,
                severity: g.severity,
            })),
            preparationPlan: preparationPlanResult.preparationPlan,
        }

        // ── Step 4: Compute enrichment data ──────────────────────────
        const stats = computeSummaryStats({ matchResult, questions, preparationPlanResult })
        const readinessLevel = computeReadinessLevel(matchResult.matchScore)
        const summary = generateSummary({ title, matchScore: matchResult.matchScore, readinessLevel, stats })

        // Attach metadata (prefixed with _ so they don't conflict with schema)
        report._readinessLevel = readinessLevel
        report._summaryStats = stats
        report._summary = summary

        log.end(ctx, {
            title,
            matchScore: report.matchScore,
            readinessLevel,
            totalQuestions: stats.totalQuestions,
            totalSkillGaps: stats.totalSkillGaps,
            preparationDays: stats.preparationDays,
        })

        return report
    } catch (error) {
        log.fail(ctx, error)
        throw error
    }
}

module.exports = {
    runReportComposerAgent,
}
