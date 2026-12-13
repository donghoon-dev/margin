import {
  computeAxisScores,
  type GradingResult,
  type JapaneseStudy,
  type ReferencePoints,
} from "@/domain/schemas";
import { detectLanguage } from "@/domain/text";
import type {
  AnalyzeJapaneseStudyInput,
  CombinedGradingOutput,
  ExplainVocabInput,
  ExtractOcrInput,
  ExtractReferenceInput,
  GradeOutputInput,
  GradeWithReferenceInput,
  LabelArticleInput,
  LabeledArticle,
  MarginAIProvider,
  OcrExtraction,
  VocabExplanation,
} from "./provider";

export class MockProvider implements MarginAIProvider {
  readonly name = "mock:deterministic";

  async extractOcrText({ hint }: ExtractOcrInput): Promise<OcrExtraction> {
    const text = hint?.trim()
      ? `${hint.trim()}\n\n읽기만 하는 학습은 익숙함이라는 착각을 만들기 쉽다. 내 언어로 다시 적고 피드백을 받을 때 비로소 이해의 빈틈이 드러난다.`
      : "성인이 되어서도 깊은 독서는 어휘력과 배경지식을 꾸준히 넓혀 준다.\n\n하지만 논리력과 표현력은 입력만으로는 자라지 않으며, 자신의 언어로 요약하고 반박해 보는 능동적 출력 훈련이 함께할 때 비로소 단단해진다.";
    return {
      title: "능동적 읽기와 출력 훈련",
      text,
      language: detectLanguage(text),
    };
  }

  async extractReferencePoints({
    title,
    paragraphs,
  }: ExtractReferenceInput): Promise<ReferencePoints> {
    const first = paragraphs[0]?.slice(0, 140) ?? title;
    const last = paragraphs[paragraphs.length - 1]?.slice(0, 140) ?? first;
    return {
      centralThesis: `${title}: 수동적 읽기를 넘어 능동적 출력이 사고력과 표현력을 완성한다.`,
      keyPoints: [
        `도입 핵심: ${first}`,
        `결론 요지: ${last}`,
      ],
      modelSummary: `${first} ${last}`.slice(0, 400),
      origin: "ai",
    };
  }

  async gradeOutput({
    outputType,
    outputLanguage,
    content,
    referencePoints,
  }: GradeOutputInput): Promise<GradingResult> {
    const len = content.trim().length;
    const minTarget = outputType === "thesis" ? 18 : 55;
    const coreCoverage = len >= minTarget ? 4 : 3;
    const accuracy = 4;
    const conciseness = outputType === "thesis" && len > 180 ? 3 : 4;
    const grammar = 4;
    const naturalness = len >= minTarget ? 4 : 3;

    const rubricBreakdown = {
      coreCoverage,
      accuracy,
      conciseness,
      grammar,
      naturalness,
    };
    const { comprehensionScore, expressionScore } = computeAxisScores(rubricBreakdown);

    const sampleImproved =
      outputLanguage === "en"
        ? "Reading builds knowledge, whereas active writing sharpens logic and expression."
        : outputLanguage === "ja"
          ? "読書は知識を広げるが、論理力と表現力は能動的なアウトプットによって鍛えられる。"
          : "독서는 배경지식을 넓혀 주지만, 논리력과 표현력은 직접 써 보는 출력 훈련으로 단단해진다.";

    return {
      comprehensionScore,
      expressionScore,
      rubricBreakdown,
      strengthsKo: ["원문의 중심 문제의식을 자신의 문장으로 분명하게 포착했어요."],
      missedPointsKo:
        coreCoverage < 4
          ? [`기준 핵심 포인트("${referencePoints.centralThesis.slice(0, 60)}")를 조금 더 구체화해 보세요.`]
          : [],
      rewrites: [
        {
          original: content.trim().slice(0, 160),
          improved: sampleImproved,
          reasonKo: "주절의 대비 구조를 또렷하게 살리면 핵심 메시지가 한층 선명해져요.",
        },
      ],
      coachingKo:
        "오프라인 Mock 채점 결과예요. 실제 환경에서는 Gemini가 원문 루브릭과 대조해 세밀하게 교정해 드려요.",
    };
  }

  async gradeOutputWithReference(input: GradeWithReferenceInput): Promise<CombinedGradingOutput> {
    const referencePoints = await this.extractReferencePoints({
      title: input.articleTitle,
      language: input.articleLanguage,
      paragraphs: input.paragraphs,
    });
    const grading = await this.gradeOutput({
      ...input,
      referencePoints,
    });
    return { referencePoints, grading };
  }

  async explainVocabulary({ term }: ExplainVocabInput): Promise<VocabExplanation> {
    return {
      meaningKo: `'${term}' — 문맥상 핵심 개념을 가리키는 표현`,
      nuanceKo: "글의 논지를 전환하거나 강조할 때 자주 쓰이는 표현이에요.",
    };
  }

  async analyzeJapaneseStudy({ paragraphs }: AnalyzeJapaneseStudyInput): Promise<JapaneseStudy> {
    const sampleLine =
      paragraphs[0]?.slice(0, 80) || "自分の言葉で理由を説明できるようになったとき、読書は血肉となる。";
    return {
      items: [
        {
          category: "grammar",
          surface: "〜ば〜ほど",
          reading: "〜ば〜ほど",
          meaningKo: "~하면 할수록 (비례·심화)",
          nuanceKo: "가정형과 ほど가 호응해 정도가 심화됨을 나타내는 N1 논설 필수 구문이에요.",
          exampleJa: sampleLine,
          exampleKo: "자신의 말로 설명할수록 독서는 진짜 실력이 된다.",
        },
        {
          category: "expression",
          surface: "血肉となる",
          reading: "ちにくとなる",
          meaningKo: "피와 살이 되다 (완전히 내 것이 되다)",
          nuanceKo: "배운 지식이 완전히 소화되어 내면화될 때 쓰는 상용 관용구예요.",
          exampleJa: "読書は初めてその人自身の血肉となるのである。",
          exampleKo: "독서는 비로소 그 사람 자신의 피와 살이 되는 것이다.",
        },
        {
          category: "word",
          surface: "要旨",
          reading: "ようし",
          meaningKo: "요지, 핵심 내용",
          nuanceKo: "글이나 발언의 중심 생각을 격식 있게 가리키는 한자어예요.",
          exampleJa: "読み終えた直後に一文で要旨をまとめる。",
          exampleKo: "다 읽은 직후 한 문장으로 요지를 정리한다.",
        },
      ],
    };
  }

  async labelArticles(inputs: readonly LabelArticleInput[]): Promise<LabeledArticle[]> {
    return inputs.map((a) => ({
      id: a.id,
      topic: "기타",
      headlineKo: (a.title.trim() || "제목 없는 글").slice(0, 28),
    }));
  }
}
