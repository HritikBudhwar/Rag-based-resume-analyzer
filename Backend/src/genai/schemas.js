const { z } = require("zod")

// ─────────────────────────────────────────────────────────────────────────────
// Agentic-flow schemas — used by individual agents
// ─────────────────────────────────────────────────────────────────────────────

const resumeProfileSchema = z.object({
    name: z.string().min(1).describe("Candidate full name."),
    email: z.string().optional().describe("Candidate email if present."),
    phone: z.string().optional().describe("Candidate phone if present."),
    skills: z.array(z.string().min(1)).describe("List of technical and soft skills."),
    experience: z.array(z.object({
        title: z.string().min(1),
        company: z.string().min(1),
        duration: z.string().optional(),
        description: z.string().optional(),
    })).describe("Work experience entries."),
    education: z.array(z.object({
        degree: z.string().min(1),
        institution: z.string().min(1),
        year: z.string().optional(),
    })).describe("Education entries."),
    highlights: z.array(z.string().min(1)).describe("Key accomplishments and highlights from the resume."),
    certifications: z.array(z.string()).optional().describe("Certifications if any."),
    totalYearsExperience: z.number().min(0).optional().describe("Estimated total years of experience."),
})

const jobProfileSchema = z.object({
    title: z.string().min(1).describe("Job title."),
    company: z.string().optional().describe("Hiring company name if mentioned."),
    requiredSkills: z.array(z.string().min(1)).describe("Skills explicitly required for the role."),
    niceToHaveSkills: z.array(z.string()).optional().describe("Nice-to-have / preferred skills."),
    responsibilities: z.array(z.string().min(1)).describe("Core job responsibilities."),
    experienceLevel: z.string().optional().describe("Required seniority level (e.g., Junior, Mid, Senior)."),
    educationRequirement: z.string().optional().describe("Minimum education level required."),
})

const matchResultSchema = z.object({
    matchScore: z.number().min(0).max(100).describe("How well the candidate matches the job (0–100)."),
    strengths: z.array(z.string().min(1)).describe("Areas where the candidate aligns well with the job."),
    skillGaps: z.array(z.object({
        skill: z.string().min(1),
        severity: z.enum(["low", "medium", "high"]),
    })).describe("Skills the candidate lacks relative to the job requirements."),
    overallAssessment: z.string().min(1).describe("Brief narrative assessment of the match."),
})

const questionsSchema = z.object({
    technicalQuestions: z.array(z.object({
        question: z.string().min(1),
        intention: z.string().min(1),
        answer: z.string().min(1),
    })).describe("Technical interview questions with intent and sample answers."),
    behavioralQuestions: z.array(z.object({
        question: z.string().min(1),
        intention: z.string().min(1),
        answer: z.string().min(1),
    })).describe("Behavioral interview questions with intent and sample answers."),
})

const preparationPlanSchema = z.object({
    preparationPlan: z.array(z.object({
        day: z.number().int().min(1),
        focus: z.string().min(1),
        tasks: z.array(z.string().min(1)).min(1),
    })).describe("Day-by-day preparation plan ordered by priority."),
})

// ─────────────────────────────────────────────────────────────────────────────
// Pipeline-flow schemas — used by the single-prompt pipeline
// ─────────────────────────────────────────────────────────────────────────────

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
    // Agentic schemas
    resumeProfileSchema,
    jobProfileSchema,
    matchResultSchema,
    questionsSchema,
    preparationPlanSchema,
    // Pipeline schemas
    interviewReportSchema,
    resumePdfSchema,
}
