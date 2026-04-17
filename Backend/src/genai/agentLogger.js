/**
 * Agent Logger
 * ────────────
 * Structured logging utility for the agentic pipeline.
 * Tracks execution time, input sizes, and provides consistent
 * log formatting across all agents.
 */

const LOG_LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 }
const CURRENT_LEVEL = LOG_LEVELS[String(process.env.AGENT_LOG_LEVEL || "INFO").toUpperCase()] || LOG_LEVELS.INFO

function _ts() {
    return new Date().toISOString()
}

function _formatDuration(ms) {
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(2)}s`
}

function _log(level, agentName, message, meta = {}) {
    if (LOG_LEVELS[level] < CURRENT_LEVEL) return

    const entry = {
        timestamp: _ts(),
        level,
        agent: agentName,
        message,
        ...meta,
    }

    const prefix = `[${entry.timestamp}] [${level}] [${agentName}]`

    if (level === "ERROR") {
        console.error(`${prefix} ${message}`, meta.error || "")
    } else if (level === "WARN") {
        console.warn(`${prefix} ${message}`, Object.keys(meta).length ? meta : "")
    } else {
        console.log(`${prefix} ${message}`, Object.keys(meta).length ? JSON.stringify(meta) : "")
    }
}

/**
 * Create a scoped logger instance for an agent.
 * Provides start/end helpers that automatically track execution time.
 *
 * Usage:
 *   const log = createAgentLogger("ResumeExtractAgent")
 *   const ctx = log.start({ inputChars: resume.length })
 *   // ... do work ...
 *   log.end(ctx, { profileSkills: result.skills.length })
 */
function createAgentLogger(agentName) {
    return {
        debug(msg, meta) { _log("DEBUG", agentName, msg, meta) },
        info(msg, meta)  { _log("INFO",  agentName, msg, meta) },
        warn(msg, meta)  { _log("WARN",  agentName, msg, meta) },
        error(msg, meta) { _log("ERROR", agentName, msg, meta) },

        /**
         * Mark the start of an agent execution.
         * Returns a context object to pass to `end()`.
         */
        start(meta = {}) {
            const startTime = Date.now()
            const inputStats = {}

            // Auto-compute input character counts
            for (const [key, value] of Object.entries(meta)) {
                if (typeof value === "string") {
                    inputStats[`${key}Chars`] = value.length
                } else if (value && typeof value === "object" && !Array.isArray(value)) {
                    inputStats[`${key}Keys`] = Object.keys(value).length
                } else if (Array.isArray(value)) {
                    inputStats[`${key}Count`] = value.length
                }
            }

            _log("INFO", agentName, "▶ Agent started", { inputStats })

            return { startTime, inputStats }
        },

        /**
         * Mark the end of an agent execution.
         * Logs duration and any output metadata.
         */
        end(ctx, meta = {}) {
            const duration = Date.now() - ctx.startTime
            _log("INFO", agentName, `✔ Agent completed in ${_formatDuration(duration)}`, {
                durationMs: duration,
                ...meta,
            })
            return { durationMs: duration }
        },

        /**
         * Log that the AI call was skipped (e.g., repair agent found no issues).
         */
        skipped(ctx, reason) {
            const duration = Date.now() - ctx.startTime
            _log("INFO", agentName, `⏭ Agent skipped AI call: ${reason}`, {
                durationMs: duration,
            })
            return { durationMs: duration, skipped: true }
        },

        /**
         * Log an agent failure.
         */
        fail(ctx, error) {
            const duration = Date.now() - ctx.startTime
            _log("ERROR", agentName, `✘ Agent failed after ${_formatDuration(duration)}`, {
                durationMs: duration,
                error: error && error.message ? error.message : String(error),
            })
            return { durationMs: duration }
        },
    }
}

module.exports = {
    createAgentLogger,
}
