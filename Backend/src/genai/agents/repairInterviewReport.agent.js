/**
 * Repair Interview Report Agent
 * ─────────────────────────────
 * Quality-assurance agent that validates and optionally repairs the composed
 * interview report before it is returned to the user.
 *
 * Pre-check (programmatic):
 *   • Auto-detects structural issues:
 *     – Missing or out-of-range matchScore
 *     – Empty technicalQuestions / behavioralQuestions arrays
 *     – Empty or invalid skillGaps
 *     – Non-sequential preparation plan days
 *     – Missing title
 *   • If NO issues are found → skips the AI call entirely (saves cost/latency)
 *
 * AI Call (conditional):
 *   • Only called when structural issues are detected
 *   • Sends the report + list of detected issues to Gemini for repair
 *
 * Post-processing:
 *   • Final Zod schema validation to guarantee output integrity
 */

const { genAIConfig } = require("../config")
const { loadPrompt, renderTemplate } = require("../promptLoader")
const { generateJson } = require("../genaiClient")
const { interviewReportSchema } = require("../schemas")
const { createAgentLogger } = require("../agentLogger")

const log = createAgentLogger("RepairAgent")

/**
 * Programmatically detect structural issues in the report.
 * Returns an array of issue description strings.
 */
function detectIssues(report) {
    const issues = []

    // ── Check matchScore ─────────────────────────────────────────────
    if (report.matchScore == null || typeof report.matchScore !== "number") {
        issues.push("matchScore is missing or not a number")
    } else if (report.matchScore < 0 || report.matchScore > 100) {
        issues.push(`matchScore is out of range: ${report.matchScore} (must be 0–100)`)
    }

    // ── Check title ──────────────────────────────────────────────────
    if (!report.title || !String(report.title).trim()) {
        issues.push("title is missing or empty")
    }

    // ── Check technicalQuestions ──────────────────────────────────────
    if (!Array.isArray(report.technicalQuestions) || report.technicalQuestions.length === 0) {
        issues.push("technicalQuestions array is missing or empty")
    } else {
        const emptyTech = report.technicalQuestions.filter(
            (q) => !q.question || !q.intention || !q.answer
        )
        if (emptyTech.length > 0) {
            issues.push(`${emptyTech.length} technical question(s) have empty fields`)
        }
    }

    // ── Check behavioralQuestions ─────────────────────────────────────
    if (!Array.isArray(report.behavioralQuestions) || report.behavioralQuestions.length === 0) {
        issues.push("behavioralQuestions array is missing or empty")
    } else {
        const emptyBeh = report.behavioralQuestions.filter(
            (q) => !q.question || !q.intention || !q.answer
        )
        if (emptyBeh.length > 0) {
            issues.push(`${emptyBeh.length} behavioral question(s) have empty fields`)
        }
    }

    // ── Check skillGaps ──────────────────────────────────────────────
    if (Array.isArray(report.skillGaps)) {
        const invalidGaps = report.skillGaps.filter(
            (g) => !g.skill || !["low", "medium", "high"].includes(g.severity)
        )
        if (invalidGaps.length > 0) {
            issues.push(`${invalidGaps.length} skill gap(s) have invalid skill or severity`)
        }
    }

    // ── Check preparationPlan ────────────────────────────────────────
    if (!Array.isArray(report.preparationPlan) || report.preparationPlan.length === 0) {
        issues.push("preparationPlan array is missing or empty")
    } else {
        // Check sequential days
        const days = report.preparationPlan.map((p) => p.day)
        const expected = Array.from({ length: days.length }, (_, i) => i + 1)
        const isSequential = JSON.stringify(days) === JSON.stringify(expected)
        if (!isSequential) {
            issues.push(`preparationPlan days are not sequential: got [${days.join(", ")}]`)
        }

        // Check for empty tasks
        const emptyDays = report.preparationPlan.filter(
            (p) => !Array.isArray(p.tasks) || p.tasks.length === 0
        )
        if (emptyDays.length > 0) {
            issues.push(`${emptyDays.length} preparation plan day(s) have no tasks`)
        }
    }

    return issues
}

async function runRepairInterviewReportAgent({ report, issues: externalIssues }) {
    const ctx = log.start({
        reportKeys: Object.keys(report || {}),
        externalIssues: externalIssues || [],
    })

    try {
        // ── Step 1: Auto-detect issues programmatically ──────────────
        const detectedIssues = detectIssues(report)
        const allIssues = [
            ...detectedIssues,
            ...(Array.isArray(externalIssues) ? externalIssues : []),
        ]

        log.info("Issue detection complete", {
            autoDetected: detectedIssues.length,
            externalIssues: (externalIssues || []).length,
            totalIssues: allIssues.length,
        })

        // ── Step 2: If no issues found, skip AI call ─────────────────
        if (allIssues.length === 0) {
            // Try parsing with Zod — if it validates, we're done
            try {
                const validated = interviewReportSchema.parse(report)
                log.skipped(ctx, "No issues detected and Zod validation passed")
                return validated
            } catch (zodError) {
                // Zod caught something our detector missed — fall through to AI repair
                allIssues.push(`Zod validation failed: ${zodError.message}`)
                log.warn("Zod validation failed despite no detected issues — invoking AI repair", {
                    zodError: zodError.message,
                })
            }
        }

        log.info("Invoking AI repair", {
            issuesToFix: allIssues,
        })

        // ── Step 3: AI repair call ───────────────────────────────────
        const template = loadPrompt("prompts/agentic/repairInterviewReport.v1.txt")
        const prompt = renderTemplate(template, {
            reportJson: JSON.stringify(report),
            issues: allIssues.join("\n- "),
        })

        const json = await generateJson({
            model: genAIConfig.model,
            prompt,
            zodSchema: interviewReportSchema,
        })

        // ── Step 4: Final Zod validation ─────────────────────────────
        const repaired = interviewReportSchema.parse(json)

        log.end(ctx, {
            issuesFixed: allIssues.length,
            repairApplied: true,
        })

        return repaired
    } catch (error) {
        log.fail(ctx, error)
        throw error
    }
}

module.exports = {
    runRepairInterviewReportAgent,
}
