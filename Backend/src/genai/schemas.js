const { z } = require("zod")

const interviewReportSchema = z.object({
    matchScore: z.number().min(0).max(100).describe("A score between 0 and 100 indicating how well the candidate profile matches the job description."),
    technicalQuestions: z.array(z.object({
        question: z.string().min(1),
        intention: z.string().min(1),
        answer: z.string().min(1),
    })).describe("Technical questions with interviewer intent and strong sample answer guidance."),
    behavioralQuestions: z.array(z.object({
        question: z.string().min(1),
        intention: z.string().min(1),
        answer: z.string().min(1),
    })).describe("Behavioral questions with interviewer intent and strong sample answer guidance."),
    skillGaps: z.array(z.object({
        skill: z.string().min(1),
        severity: z.enum([ "low", "medium", "high" ]),
    })),
    preparationPlan: z.array(z.object({
        day: z.number().int().min(1),
        focus: z.string().min(1),
        tasks: z.array(z.string().min(1)).min(1),
    })),
    title: z.string().min(1),
})

const resumePdfSchema = z.object({
    html: z.string().min(1),
})

module.exports = {
    interviewReportSchema,
    resumePdfSchema,
}
