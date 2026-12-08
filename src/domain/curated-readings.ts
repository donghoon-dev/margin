import type { Language, SourceType } from "./schemas";
import { estimateReadingMinutes, splitParagraphs } from "./text";

export interface CuratedReadingItem {
  id: string;
  badge: string;
  language: Language;
  sourceType: SourceType;
  title: string;
  sourceLabel: string;
  tags: string[];
  rawText: string;
  examCommentary?: string;
}

export const CURATED_READINGS: CuratedReadingItem[] = [
  {
    id: "ko-fluency-illusion",
    badge: "한국어 에세이",
    language: "ko",
    sourceType: "paste",
    title: "읽기의 익숙함과 쓰기의 정직함",
    sourceLabel: "Margin 에세이 선반",
    tags: ["독서법", "메타인지"],
    rawText: [
      "좋은 글을 눈으로 따라 읽을 때 우리는 저자의 논리를 이미 내 것처럼 이해했다고 느끼기 쉽다. 문장이 매끄러울수록 이해했다는 착각은 더 강해진다. 인지심리학에서는 이를 유창성 착각이라 부른다.",
      "그러나 책을 덮고 방금 읽은 글의 핵심 주장을 단 한 문장으로 적어 보려 하면 손이 멈칫한다. 저자가 어떤 전제 위에서 결론을 이끌어 냈는지, 중간에 비약은 없었는지는 직접 내 언어로 다시 조립해 볼 때 비로소 드러난다.",
      "결국 독서를 진짜 실력으로 바꾸는 마지막 한 걸음은 여백에 질문을 남기고 내 말로 요약해 보는 짧은 출력에 있다. 매일 한 줄이라도 자신의 문장으로 옮겨 적는 사람은 읽은 글을 흘려보내지 않고 생각의 근육으로 남긴다.",
    ].join("\n\n"),
  },
  {
    id: "ko-exam-contract-default",
    badge: "실전 비문학",
    language: "ko",
    sourceType: "exam",
    title: "불완전 계약과 기본 규칙의 경제학",
    sourceLabel: "실전 논리 독해 지문",
    tags: ["법경제학", "비문학"],
    rawText: [
      "모든 미래의 우발적 상황을 빠짐없이 예측하여 계약서에 명시하는 완전 계약은 현실에서 불가능에 가깝다. 협상 시간과 법률 검토에 드는 거래 비용이 계약으로 얻는 이익을 초과하기 때문이다. 따라서 현실의 당사자들은 핵심 조건만 정하고 나머지는 비워 두는 불완전 계약을 맺는다.",
      "이 빈틈을 메우는 법적 장치가 바로 당사자가 별도로 합의하지 않았을 때 자동 적용되는 임의 규정, 즉 기본 규칙이다. 전통적 입장은 다수의 당사자가 거래 비용만 없었다면 합의했을 조건을 기본 규칙으로 설정해야 사회적 협상 비용이 최소화된다고 보았다.",
      "반면 정보 비대칭에 주목하는 학자들은 때로 당사자들이 원치 않을 불리한 조건을 일부러 기본 규칙으로 두는 징벌적 기본 규칙이 더 효율적일 수 있다고 주장한다. 우월한 정보를 가진 쪽이 불리한 기본 규칙을 피하기 위해 협상 과정에서 자신의 정보를 상대방에게 자발적으로 공개하도록 유도하기 때문이다.",
    ].join("\n\n"),
    examCommentary: [
      "현실의 계약은 거래 비용 때문에 필연적으로 불완전하며, 법의 기본 규칙(임의 규정)은 다수가 원할 조건을 대신 채워 비용을 줄이거나(전통적 입장), 반대로 불리한 기본 규칙을 통해 정보 우위자의 자발적 정보 공개를 유도하는 역할(징벌적 기본 규칙)을 한다.",
      "거래 비용으로 인해 모든 미래 상황을 명시하는 완전 계약은 불가능하므로 불완전 계약이 체결된다.",
      "전통적 관점은 다수 당사자가 합의했을 내용을 기본 규칙으로 삼아 협상 비용을 줄여야 한다고 본다.",
      "징벌적 기본 규칙 관점은 정보 비대칭 상황에서 의도적으로 불리한 기본값을 두어 정보 우위자의 정보 공개를 이끌어 낸다.",
    ].join("\n\n"),
  },
  {
    id: "en-cross-language-summary",
    badge: "English Essay",
    language: "en",
    sourceType: "paste",
    title: "Why Summarizing Across Languages Sharpens Thought",
    sourceLabel: "Margin Editorial Shelf",
    tags: ["thinking", "writing"],
    rawText: [
      "When you summarize an article in the same language you just read, it is tempting to borrow the author's phrasing without fully digesting the underlying idea. Familiar buzzwords often mask shallow comprehension.",
      "Switching the output language removes that crutch completely. To explain an English argument in Korean or Japanese, you must strip away surface rhetoric, isolate the core logical claim, and rebuild it from scratch.",
      "Separating comprehension from expression also clarifies what to practice next: whether you missed a premise in the original text or simply lacked a natural idiom in your target language.",
    ].join("\n\n"),
  },
  {
    id: "en-james-habit",
    badge: "English Classic",
    language: "en",
    sourceType: "paste",
    title: "Habit as the Flywheel of Effort",
    sourceLabel: "William James · Principles of Psychology (Public Domain Adaptation)",
    tags: ["psychology", "habit"],
    rawText: [
      "The great thing in all education is to make our nervous system our ally instead of our enemy. The more of the details of our daily life we can hand over to the effortless custody of automatism, the more our higher powers of mind will be set free for their own proper work.",
      "There is no more miserable human being than one in whom nothing is habitual but indecision, and for whom the time of sitting down to every day's work is open to fresh deliberation. Half his waking hours are wasted in deciding or regretting matters which ought to have been settled once and for all.",
      "Never suffer an exception to occur until a new habit is securely rooted in your life. Continuity of training is the great means of making the nervous system act infallibly right.",
    ].join("\n\n"),
  },
  {
    id: "ja-margin-reading",
    badge: "日本語 エッセイ",
    language: "ja",
    sourceType: "paste",
    title: "余白に書くという読書術",
    sourceLabel: "Margin 読み物棚",
    tags: ["読書", "思考"],
    rawText: [
      "本をただ黙々と読み進めるだけでは、知識は頭の中を通り過ぎていくことが多い。優れた書き手の論理展開が自然であればあるほど、読者は自分が深く理解したと錯覚しやすいからだ。",
      "そこで有効なのが、ページの余白に疑問や反論を書き留め、読み終えた直後に一文で要旨をまとめる習慣である。自分の言葉に変換しようとした瞬間、理解が曖昧だった箇所がはっきりと浮かび上がる。",
      "短い出力と即時の振り返りを毎日積み重ねることで、単なる語彙の暗記を超えた「考え抜く力」と「表現する力」が同時に鍛えられていく。",
    ].join("\n\n"),
  },
  {
    id: "ja-soseki-individual",
    badge: "青空文庫 名文",
    language: "ja",
    sourceType: "paste",
    title: "自己本位という立脚地",
    sourceLabel: "夏目漱石『私の個人主義』より（パブリックドメイン現代仮名遣い抄）",
    tags: ["青空文庫", "N1読解"],
    rawText: [
      "他人が何を言おうとも、自分が本当に面白いと感じ、納得できる根拠を自分の内に持たなければ、どれほど多くの書物を読んでも心は常に不安のままである。私はこの覚悟を「自己本位」と呼ぶことにした。",
      "もちろん自己本位とは、勝手気ままに振る舞う利己主義のことではない。自分の個性を尊重するならば、同時に他人の個性や立場も同じ重みをもって尊重しなければならないという義務が必ず伴う。",
      "借り物の基準で良し悪しを語るのではなく、自分の頭で味わい、自分の言葉で理由を説明できるようになったとき、学問や読書は初めてその人自身の血肉となるのである。",
    ].join("\n\n"),
  },
];

export function getCuratedReadingMeta(item: CuratedReadingItem): {
  paragraphsCount: number;
  minutes: number;
} {
  const paragraphs = splitParagraphs(item.rawText);
  return {
    paragraphsCount: paragraphs.length,
    minutes: estimateReadingMinutes(paragraphs, item.language),
  };
}
