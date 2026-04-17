/**
 * Preparation Plan Agent
 * ──────────────────────
 * Generates a day-by-day preparation plan based on the candidate's skill gaps
 * and the target job requirements.
 *
 * Pre-processing:
 *   • Sorts skill gaps by severity (high → medium → low) for priority-first planning
 *   • Builds a prioritised gap summary for prompt injection
 *
 * AI Call:
 *   • Sends structured job profile + prioritised gaps to Gemini
 *
 * Post-processing:
 *   • Schema validation via Zod
 *   • Validates day numbers are sequential (1, 2, 3...) and fixes gaps
 *   • Ensures each day has at least one task
 *   • Caps plan to configurable maximum days (default: 14)
 *   • Removes empty or placeholder tasks
 */

const { genAIConfig } = require("../config")
const { loadPrompt, renderTemplate } = require("../promptLoader")
const { generateJson } = require("../genaiClient")
const { preparationPlanSchema } = require("../schemas")
const { createAgentLogger } = require("../agentLogger")

const log = createAgentLogger("PreparationPlanAgent")

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 }
const MAX_PLAN_DAYS = Number(process.env.AGENT_MAX_PLAN_DAYS || 14)

/**
 * Build a prioritised gap summary sorted by severity for prompt injection.
 */
function buildPrioritisedGaps(matchResult) {
    const gaps = [...(matchResult.skillGaps || [])]

    // Sort by severity: high → medium → low
    gaps.sort((a, b) => (SEVERITY_ORDER[a.severity] || 2) - (SEVERITY_ORDER[b.severity] || 2))

    if (gaps.length === 0) {
        return "No specific skill gaps identified. Create a general interview preparation plan for the role."
    }

    const lines = gaps.map((g, i) =>
        `${i + 1}. [${g.severity.toUpperCase()}] ${g.skill}`
    )

    const summary = {
        high: gaps.filter((g) => g.severity === "high").length,
        medium: gaps.filter((g) => g.severity === "medium").length,
        low: gaps.filter((g) => g.severity === "low").length,
    }

    return [
        `Total gaps: ${gaps.length} (High: ${summary.high}, Medium: ${summary.medium}, Low: ${summary.low})`,
        `Prioritised list:`,
        ...lines,
    ].join("\n")
}

/**
 * Post-process the preparation plan for quality and consistency.
 */
function postProcessPlan(result) {
    const processed = { ...result }
    let plan = [...(processed.preparationPlan || [])]

    // ── Remove days with empty or invalid tasks ──────────────────────
    plan = plan.filter((day) => {
        if (!day.focus || !day.focus.trim()) return false
        if (!Array.isArray(day.tasks) || day.tasks.length === 0) return false
        return true
    })

    // ── Clean tasks: remove empty strings ────────────────────────────
    plan = plan.map((day) => ({
        ...day,
        tasks: day.tasks.filter((t) => t && t.trim().length > 0),
    }))

    // ── Remove days that now have zero tasks after cleaning ──────────
    plan = plan.filter((day) => day.tasks.length > 0)

    // ── Cap to MAX_PLAN_DAYS ─────────────────────────────────────────
    if (plan.length > MAX_PLAN_DAYS) {
        plan = plan.slice(0, MAX_PLAN_DAYS)
    }

    // ── Re-number days sequentially (1, 2, 3...) ─────────────────────
    plan = plan.map((day, index) => ({
        ...day,
        day: index + 1,
    }))

    // ── Compute plan stats ───────────────────────────────────────────
    const totalTasks = plan.reduce((sum, day) => sum + day.tasks.length, 0)

    processed.preparationPlan = plan
    processed._planDays = plan.length
    processed._totalTasks = totalTasks
    processed._cappedAtMax = result.preparationPlan && result.preparationPlan.length > MAX_PLAN_DAYS

    return processed
}

async function runPreparationPlanAgent({ jobProfile, matchResult }) {
    const ctx = log.start({
        skillGaps: matchResult.skillGaps || [],
        jobTitle: jobProfile.title,
    })

    try {
        // ── Step 1: Build prioritised gap summary ────────────────────
        const prioritisedGaps = buildPrioritisedGaps(matchResult)

        log.info("Skill gaps prioritised for planning", {
            totalGaps: (matchResult.skillGaps || []).length,
            highSeverity: (matchResult.skillGaps || []).filter((g) => g.severity === "high").length,
        })

        // ── Step 2: AI call ──────────────────────────────────────────
        const template = loadPrompt("prompts/agentic/preparationPlan.v1.txt")
        const prompt = renderTemplate(template, {
            jobProfileJson: JSON.stringify(jobProfile),
            matchResultJson: JSON.stringify(matchResult),
            prioritisedGaps,
        })

        const json = await generateJson({
            model: genAIConfig.model,
            prompt,
            zodSchema: preparationPlanSchema,
        })

        // ── Step 3: Zod validation ───────────────────────────────────
        const validated = preparationPlanSchema.parse(json)

        // ── Step 4: Post-processing ──────────────────────────────────
        const result = postProcessPlan(validated)

        log.end(ctx, {
            planDays: result._planDays,
            totalTasks: result._totalTasks,
            cappedAtMax: result._cappedAtMax,
        })

        return result
    } catch (error) {
        log.fail(ctx, error)
        throw error
    }
}

module.exports = {
    runPreparationPlanAgent,
}
