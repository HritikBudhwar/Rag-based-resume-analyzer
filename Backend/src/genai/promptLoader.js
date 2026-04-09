const fs = require("fs")
const path = require("path")

function loadPrompt(relPath) {
    const abs = path.join(__dirname, relPath)
    return fs.readFileSync(abs, "utf8")
}

function renderTemplate(template, variables) {
    return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
        const value = variables[key]
        return value == null ? "" : String(value)
    })
}

module.exports = {
    loadPrompt,
    renderTemplate,
}
