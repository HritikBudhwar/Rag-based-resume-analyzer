function clampText(name, text, maxChars) {
    if (text == null) return ""
    const s = String(text)
    if (s.length <= maxChars) return s
    // Keep the head and tail; tail often contains recent role requirements.
    const head = s.slice(0, Math.floor(maxChars * 0.7))
    const tail = s.slice(s.length - Math.floor(maxChars * 0.3))
    return `${head}\n\n[...${name} truncated...]\n\n${tail}`
}

module.exports = {
    clampText,
}
