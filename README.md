# Rag-based-resume-analyzer

Full-stack app that generates:
- an interview report (match score, questions, skill gaps, preparation plan)
- a tailored resume PDF

## Structure

- `Backend/` Express API + MongoDB
- `Backend/src/genai/` GenAI module (prompts, schemas, pipelines, client)
- `Frontend/` React UI

## Backend setup

```bash
cd Backend
cp .env.example .env
# fill values
npm install
npm run dev
```

### GenAI module

- Prompts are versioned in `Backend/src/genai/prompts/` (e.g. `interviewReport.v1.txt`)
- JSON output is validated with Zod in `Backend/src/genai/schemas.js`
- Pipelines live in `Backend/src/genai/pipelines/`

Environment variables:
- `GOOGLE_GENAI_API_KEY` (required)
- `GENAI_MODEL` (optional, default: `gemini-2.5-flash`)
- `GENAI_RAG_ENABLED` (optional, default: `true`)
- `GENAI_RAG_TOP_K` (optional, default: `6`)
- `GENAI_RAG_CHUNK_SIZE` (optional, default: `900`)
- `GENAI_RAG_CHUNK_OVERLAP` (optional, default: `150`)
- `GENAI_RAG_MAX_EXCERPTS_CHARS` (optional, default: `9000`)
- `GENAI_MAX_RETRIES` (optional, default: `2`)
- `GENAI_MAX_INPUT_CHARS` (optional, default: `15000`)
- `GENAI_EMBEDDING_PROVIDER` (optional, `ollama` or `gemini`, default: `ollama`)
- `GENAI_EMBEDDING_MODEL` (optional, default: `text-embedding-004`)
- `GENAI_EMBEDDING_DIM` (optional, default: `64`)
- `GENAI_EMBEDDING_FALLBACK_TO_GEMINI` (optional, default: `true`)
- `OLLAMA_BASE_URL` (optional, default: `http://127.0.0.1:11434`)
- `OLLAMA_EMBEDDING_MODEL` (optional, default: `nomic-embed-text`)

## Frontend setup

```bash
cd Frontend
npm install
npm run dev
```
