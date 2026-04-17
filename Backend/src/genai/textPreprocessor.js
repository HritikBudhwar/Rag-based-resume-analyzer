const STOP_WORDS = new Set([
    "a", "about", "above", "after", "again", "against", "all", "am", "an",
    "and", "any", "are", "aren't", "as", "at", "be", "because", "been",
    "before", "being", "below", "between", "both", "but", "by", "can",
    "can't", "cannot", "could", "couldn't", "did", "didn't", "do", "does",
    "doesn't", "doing", "don't", "down", "during", "each", "few", "for",
    "from", "further", "get", "got", "had", "hadn't", "has", "hasn't",
    "have", "haven't", "having", "he", "her", "here", "hers", "herself",
    "him", "himself", "his", "how", "i", "if", "in", "into", "is", "isn't",
    "it", "its", "itself", "just", "let", "let's", "me", "might", "more",
    "most", "mustn't", "my", "myself", "no", "nor", "not", "of", "off",
    "on", "once", "only", "or", "other", "ought", "our", "ours", "ourselves",
    "out", "over", "own", "same", "shall", "shan't", "she", "should",
    "shouldn't", "so", "some", "such", "than", "that", "the", "their",
    "theirs", "them", "themselves", "then", "there", "these", "they",
    "this", "those", "through", "to", "too", "under", "until", "up", "us",
    "very", "was", "wasn't", "we", "were", "weren't", "what", "when",
    "where", "which", "while", "who", "whom", "why", "will", "with",
    "won't", "would", "wouldn't", "you", "your", "yours", "yourself",
    "yourselves",
    // additional filler words common in resumes/jobs
    "also", "using", "used", "use", "etc", "e.g", "i.e", "including",
    "via", "within", "well", "able", "like", "based", "make", "made",
    "work", "worked", "working", "new", "need", "role", "looking",
    "experience", "strong", "good", "required", "preferred",
])

const SECTION_PATTERNS = [
    { name: "education",     regex: /\b(education|academic|qualification|degree|university|college)\b/i },
    { name: "experience",    regex: /\b(experience|employment|work\s*history|professional\s*background|career)\b/i },
    { name: "skills",        regex: /\b(skills|technologies|tech\s*stack|tools|competencies|proficiencies)\b/i },
    { name: "projects",      regex: /\b(projects|portfolio|personal\s*projects|academic\s*projects)\b/i },
    { name: "certifications",regex: /\b(certifications?|licenses?|credentials?|accreditations?)\b/i },
    { name: "summary",       regex: /\b(summary|objective|profile|about\s*me|overview)\b/i },
    { name: "achievements",  regex: /\b(achievements?|awards?|honors?|accomplishments?)\b/i },
    { name: "contact",       regex: /\b(contact|email|phone|address|linkedin|github)\b/i },
]

// ── Job description section headers ─────────────────────────────────────────
const JOB_SECTION_PATTERNS = [
    { name: "requirements",     regex: /\b(requirements?|qualifications?|must\s*have|minimum)\b/i },
    { name: "responsibilities", regex: /\b(responsibilities|duties|what\s*you'?ll?\s*do|role\s*description)\b/i },
    { name: "nice_to_have",     regex: /\b(nice\s*to\s*have|preferred|bonus|desirable|plus)\b/i },
    { name: "benefits",         regex: /\b(benefits?|perks?|compensation|salary|we\s*offer)\b/i },
    { name: "about_company",    regex: /\b(about\s*(us|the\s*company)|who\s*we\s*are|our\s*mission)\b/i },
]


/**
 * Normalise whitespace, strip control characters, collapse blank lines.
 */
function normalizeText(text) {
    if (!text) return ""
    return String(text)
        .replace(/\r\n/g, "\n")            // unify line endings
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "") // remove control chars (keep \t \n)
        .replace(/\t/g, " ")               // tabs → spaces
        .replace(/ {2,}/g, " ")            // collapse multi-spaces
        .replace(/\n{3,}/g, "\n\n")        // collapse 3+ blank lines to 2
        .trim()
}

/**
 * Tokenise text into lowercase word tokens, stripping punctuation.
 */
function tokenize(text) {
    if (!text) return []
    return String(text)
        .toLowerCase()
        .replace(/[^a-z0-9\s\-\+\#\.]/g, " ")  // keep alphanumeric, #, +, ., -
        .split(/\s+/)
        .filter((t) => t.length > 1)
}

/**
 * Remove stop words from an array of tokens.
 */
function removeStopWordsFromTokens(tokens) {
    return tokens.filter((t) => !STOP_WORDS.has(t))
}

/**
 * Remove stop words from raw text and return the cleaned string.
 */
function removeStopWords(text) {
    const tokens = tokenize(text)
    const filtered = removeStopWordsFromTokens(tokens)
    return filtered.join(" ")
}

/**
 * Extract the top-N most frequent meaningful keywords from text.
 * Returns an array of { word, count } sorted by frequency descending.
 */
function extractKeywords(text, topN = 20) {
    const tokens = removeStopWordsFromTokens(tokenize(text))
    const freq = {}
    for (const t of tokens) {
        freq[t] = (freq[t] || 0) + 1
    }

    return Object.entries(freq)
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, topN)
}

/**
 * Compute Jaccard similarity between two sets of keywords.
 * Returns a value between 0 (no overlap) and 1 (identical).
 */
function jaccardSimilarity(keywordsA, keywordsB) {
    const setA = new Set(keywordsA.map((k) => (typeof k === "string" ? k : k.word).toLowerCase()))
    const setB = new Set(keywordsB.map((k) => (typeof k === "string" ? k : k.word).toLowerCase()))

    if (setA.size === 0 && setB.size === 0) return 0

    let intersection = 0
    for (const item of setA) {
        if (setB.has(item)) intersection++
    }

    const union = setA.size + setB.size - intersection
    return union === 0 ? 0 : intersection / union
}

/**
 * Detect which sections are present in a resume-like text.
 * Returns an array of detected section names, e.g. ["education", "experience", "skills"]
 */
function detectResumeSections(text) {
    if (!text) return []
    const found = []
    for (const { name, regex } of SECTION_PATTERNS) {
        if (regex.test(text)) {
            found.push(name)
        }
    }
    return found
}

/**
 * Detect which sections are present in a job description.
 * Returns an array of detected section names.
 */
function detectJobSections(text) {
    if (!text) return []
    const found = []
    for (const { name, regex } of JOB_SECTION_PATTERNS) {
        if (regex.test(text)) {
            found.push(name)
        }
    }
    return found
}

/**
 * Deduplicate an array of strings by approximate similarity.
 * Two strings are considered duplicates if one contains >80% of the other's words.
 */
function deduplicateStrings(strings) {
    if (!Array.isArray(strings)) return []
    const result = []

    for (const s of strings) {
        const sTokens = new Set(tokenize(s))
        let isDup = false

        for (const existing of result) {
            const eTokens = new Set(tokenize(existing))
            // check word overlap
            let overlap = 0
            for (const token of sTokens) {
                if (eTokens.has(token)) overlap++
            }
            const maxLen = Math.max(sTokens.size, eTokens.size)
            if (maxLen > 0 && overlap / maxLen > 0.8) {
                isDup = true
                break
            }
        }

        if (!isDup) {
            result.push(s)
        }
    }

    return result
}

/**
 * Simple Levenshtein distance between two strings.
 * Used for near-duplicate detection of questions.
 */
function levenshteinDistance(a, b) {
    const la = a.length
    const lb = b.length
    if (la === 0) return lb
    if (lb === 0) return la

    // Optimisation: use single-row DP
    let prev = Array.from({ length: lb + 1 }, (_, i) => i)
    let curr = new Array(lb + 1)

    for (let i = 1; i <= la; i++) {
        curr[0] = i
        for (let j = 1; j <= lb; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1
            curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
        }
        ;[prev, curr] = [curr, prev]
    }

    return prev[lb]
}

/**
 * Deduplicate question objects by comparing their `question` field
 * using Levenshtein distance. Removes questions that are >75% similar.
 */
function deduplicateQuestions(questions) {
    if (!Array.isArray(questions)) return []
    const result = []

    for (const q of questions) {
        const qText = (q.question || "").toLowerCase().trim()
        let isDup = false

        for (const existing of result) {
            const eText = (existing.question || "").toLowerCase().trim()
            const maxLen = Math.max(qText.length, eText.length)
            if (maxLen === 0) continue

            const dist = levenshteinDistance(qText, eText)
            const similarity = 1 - dist / maxLen
            if (similarity > 0.75) {
                isDup = true
                break
            }
        }

        if (!isDup) {
            result.push(q)
        }
    }

    return result
}

module.exports = {
    STOP_WORDS,
    normalizeText,
    tokenize,
    removeStopWords,
    removeStopWordsFromTokens,
    extractKeywords,
    jaccardSimilarity,
    detectResumeSections,
    detectJobSections,
    deduplicateStrings,
    deduplicateQuestions,
    levenshteinDistance,
}
