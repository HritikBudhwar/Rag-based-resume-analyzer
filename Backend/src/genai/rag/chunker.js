function chunkText(text, { chunkSize, overlap }) {
    if (text == null) return []
    const s = String(text).trim()
    if (!s) return []

    const chunks = []
    const step = Math.max(1, chunkSize - overlap)

    let start = 0
    while (start < s.length) {
        const end = Math.min(s.length, start + chunkSize)
        const chunk = s.slice(start, end).trim()
        if (chunk) chunks.push(chunk)
        if (end >= s.length) break
        start += step
    }

    return chunks
}

module.exports = {
    chunkText,
}

