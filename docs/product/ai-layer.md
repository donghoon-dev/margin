# AI Layer (`src/ai/`)

Implements [ADR 0004](../adr/0004-ai-grading-cached-rubric-and-ocr.md) and [ADR 0006](../adr/0006-korean-only-writing-and-single-call-grading.md). Server-only (`import "server-only"`): never import `src/ai/index.ts` or `src/ai/gemini.ts` from Client Components.

## Files

| File | Role |
| --- | --- |
| `provider.ts` | `MarginAIProvider` interface (`extractOcrText`, `extractReferencePoints`, `gradeOutput`, `gradeOutputWithReference`, `explainVocabulary`, `analyzeJapaneseStudy`), `AIImage`, typed `AIError`, and Korean UI error mapper (`toKoreanAIErrorMessage`) |
| `index.ts` | `getAIProvider()` factory and `isMockAIEnabled()` helper |
| `gemini.ts` | Gemini REST adapter (`responseMimeType: "application/json"`, `responseJsonSchema`, model fallback list, 600ms retry on 429, immediate fall-through on 503, 12s timeout, token usage logging) |
| `mock.ts` | Deterministic offline `MockProvider` enabling full development and unit testing without network or API keys |
| `prompts.ts` | System and user prompts enforcing concise single-call or cached-rubric dual-axis grading (Comprehension vs. Korean Expression clarity), Korean coaching explanations (`해요체`), and JLPT N1 grammar/collocation/vocabulary study extraction |
| `output.ts` | Lean constrained JSON schemas (`gradingResultJsonSchema`, `gradingWithReferenceJsonSchema`, `japaneseStudyJsonSchema`) + strict Zod validators computing deterministic 0–100 axis scores from 1–5 rubric items |

## Provider Selection (`env`)

| Environment | Behavior |
| --- | --- |
| `AI_PROVIDER=mock` | Always uses `MockProvider` |
| `GEMINI_API_KEY` set | Uses `GeminiProvider` across `GEMINI_MODEL` fallback chain (default: `gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.8-flash`) |
| No key, `NODE_ENV !== "production"` | Falls back to `MockProvider` (renders an informational banner on `/today`) |
| No key, `NODE_ENV === "production"` | Throws `AIError("config")` (never silently fakes grades in production) |
