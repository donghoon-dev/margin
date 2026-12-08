import {
  ANNOTATION_KIND_LABELS_KO,
  LANGUAGE_LABELS_KO,
  type Language,
} from "@/domain/schemas";
import type {
  ExplainVocabInput,
  ExtractReferenceInput,
  GradeOutputInput,
  GradeWithReferenceInput,
} from "./provider";

export function ocrPrompt(hint?: string): { system: string; user: string } {
  return {
    system: [
      "You extract clean reading text from screenshots, columns, exam passages, or book pages.",
      "Preserve paragraph breaks using blank lines (\\n\\n).",
      "Strip noisy browser chrome, battery/time bars, advertisements, and page numbers.",
      "Detect the primary language strictly as one of: ko, en, ja.",
      "Suggest a concise title in the text's original language (max 60 chars).",
    ].join(" "),
    user: hint?.trim()
      ? `Extract the main article/book passage from this image. User hint: ${hint.trim()}`
      : "Extract the main article/book passage from this image.",
  };
}

export function extractReferencePrompt({
  title,
  language,
  paragraphs,
}: ExtractReferenceInput): { system: string; user: string } {
  const langName = LANGUAGE_LABELS_KO[language];
  return {
    system: [
      "You build an objective grading anchor for a reading & critical-thinking trainer.",
      "Analyze the source passage strictly without adding external speculation.",
      "Write `centralThesis` (1 crisp sentence), `keyPoints` (3-4 essential supporting claims),",
      "and `modelSummary` (2-3 sentences) in Korean (`ko`) so the grading rubric is clear and fast.",
    ].join(" "),
    user: [
      `제목: ${title}`,
      `원문 언어: ${langName} (${language})`,
      "",
      "[원문]",
      paragraphs.map((p, idx) => `(${idx + 1}) ${p}`).join("\n\n"),
    ].join("\n"),
  };
}

function buildGradingSystemPrompt(
  outputType: GradeOutputInput["outputType"],
  outputLanguage: Language,
  includeReferenceExtraction: boolean,
): string {
  const writeLang = LANGUAGE_LABELS_KO[outputLanguage];
  const trackGuide =
    outputType === "thesis"
      ? [
          "트랙: 한 줄 핵심 (Thesis, 1~2문장 최소 단위 훈련).",
          "- `coreCoverage`: 세부 근거를 모두 나열했는지가 아니라, 글 전체를 관통하는 중심 주장(`centralThesis`)을 정확히 짚었는지로 1~5점 채점하세요. 한 문장이라는 이유로 감점하지 마세요.",
          "- `conciseness`: 군더더기 없이 한 줄로 명료하게 압축했는지 채점하세요.",
        ].join("\n")
      : [
          "트랙: 전체 요약 (Summary, 3~5문장 구조화 요약 훈련).",
          "- `coreCoverage`: 중심 주장과 핵심 뒷받침 포인트(`keyPoints`)를 균형 있게 포함했는지 1~5점으로 엄격하게 채점하세요.",
          "- `conciseness`: 불필요한 지엽적 예시를 덜어내고 핵심 논거 위주로 압축했는지 채점하세요.",
        ].join("\n");

  return [
    "당신은 독해력·비판적 사고·문장 표현 코치입니다.",
    includeReferenceExtraction
      ? "먼저 원문을 분석해 한국어 채점 기준점(`referencePoints`: 1문장 `centralThesis`, 3~4개 `keyPoints`, 2~3문장 `modelSummary`)을 추출한 뒤, 곧바로 그 기준에 맞춰 사용자 답안을 채점하세요."
      : "",
    "절대 후하게 점수를 주지 말고 고정 루브릭(1~5점 정수: 1=매우 부족, 3=보통, 5=매우 탁월)으로 일관되게 채점하세요.",
    "내용 이해(`coreCoverage`, `accuracy`, `conciseness`)와 문장 표현(`grammar`, `naturalness`)을 철저히 분리해 평가하세요.",
    "- 표현이 거칠더라도 원문 핵심을 정확히 이해했다면 내용 이해 점수는 높게, 문장 표현 점수는 낮게 주어야 합니다.",
    "- 원문이 영어·일본어이고 답안이 한국어일 때는 번역투 없이 자연스럽고 명료한 한국어 문장으로 재구성했는지를 `naturalness`에서 평가하세요.",
    "응답 속도를 위해 각 필드는 핵심만 매우 간결하게 작성하세요:",
    "- `strengthsKo`: 최대 2개 (각 1문장 이내, 해요체).",
    "- `missedPointsKo`: 실제로 놓친 핵심이 있을 때만 최대 2개 (완전히 짚었다면 빈 배열 `[]`, 해요체).",
    `- \`rewrites\`: **최대 1개** (사용자 답안 전체를 가장 자연스럽고 명료하게 다듬은 **${writeLang} (${outputLanguage})** 문장 1개와 1문장 이유 \`reasonKo\`).`,
    "- `coachingKo`: 1~2문장 이내의 단정한 한국어 해요체 총평.",
    trackGuide,
  ]
    .filter(Boolean)
    .join("\n");
}

export function gradeOutputPrompt({
  articleTitle,
  articleLanguage,
  paragraphs,
  referencePoints,
  annotations,
  outputType,
  outputLanguage,
  content,
}: GradeOutputInput): { system: string; user: string } {
  const readLang = LANGUAGE_LABELS_KO[articleLanguage];
  const writeLang = LANGUAGE_LABELS_KO[outputLanguage];

  return {
    system: buildGradingSystemPrompt(outputType, outputLanguage, false),
    user: [
      `글 제목: ${articleTitle}`,
      `읽은 언어: ${readLang} (${articleLanguage}) → 작성 언어: ${writeLang} (${outputLanguage})`,
      "",
      "[채점 기준점 (Reference Rubric)]",
      `- 중심 주장: ${referencePoints.centralThesis}`,
      `- 핵심 포인트:\n${referencePoints.keyPoints.map((p, i) => `  ${i + 1}. ${p}`).join("\n")}`,
      `- 기준 요약: ${referencePoints.modelSummary}`,
      "",
      annotations.length > 0
        ? [
            "[독자가 읽으며 남긴 여백 메모]",
            ...annotations
              .slice(0, 6)
              .map(
                (a) =>
                  `- [${ANNOTATION_KIND_LABELS_KO[a.kind]}] "${a.quoteText.slice(0, 80)}" → ${a.note}`,
              ),
            "",
          ].join("\n")
        : "",
      "[원문 발췌]",
      paragraphs
        .slice(0, 10)
        .map((p, i) => `(${i + 1}) ${p}`)
        .join("\n"),
      "",
      "[사용자 제출 답안]",
      content.trim(),
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

export function gradeWithReferencePrompt({
  articleTitle,
  articleLanguage,
  paragraphs,
  annotations,
  outputType,
  outputLanguage,
  content,
}: GradeWithReferenceInput): { system: string; user: string } {
  const readLang = LANGUAGE_LABELS_KO[articleLanguage];
  const writeLang = LANGUAGE_LABELS_KO[outputLanguage];

  return {
    system: buildGradingSystemPrompt(outputType, outputLanguage, true),
    user: [
      `글 제목: ${articleTitle}`,
      `읽은 언어: ${readLang} (${articleLanguage}) → 작성 언어: ${writeLang} (${outputLanguage})`,
      "",
      annotations.length > 0
        ? [
            "[독자가 읽으며 남긴 여백 메모]",
            ...annotations
              .slice(0, 6)
              .map(
                (a) =>
                  `- [${ANNOTATION_KIND_LABELS_KO[a.kind]}] "${a.quoteText.slice(0, 80)}" → ${a.note}`,
              ),
            "",
          ].join("\n")
        : "",
      "[원문]",
      paragraphs
        .slice(0, 12)
        .map((p, i) => `(${i + 1}) ${p}`)
        .join("\n"),
      "",
      "[사용자 제출 답안]",
      content.trim(),
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

export function explainVocabPrompt({
  term,
  contextSentence,
  articleLanguage,
}: ExplainVocabInput): { system: string; user: string } {
  const langLabel: Record<Language, string> = { ko: "한국어", en: "영어", ja: "일본어" };
  return {
    system: [
      "당신은 다국어 독해 사전 도우미입니다.",
      "주어진 문맥 문장 안에서 해당 단어·표현이 쓰인 정확한 한국어 뜻(`meaningKo`, 간결하게 1줄; 일본어 한자가 포함되어 있으면 맨 앞에 `[읽기: 히라가나]`를 반드시 함께 표기)과",
      "문맥 속 어감·구문 쓰임새 팁(`nuanceKo`, 1~2문장 정중한 해요체)을 알려주세요.",
    ].join(" "),
    user: [
      `언어: ${langLabel[articleLanguage]} (${articleLanguage})`,
      `단어/표현: ${term}`,
      `문맥 문장: ${contextSentence}`,
    ].join("\n"),
  };
}
