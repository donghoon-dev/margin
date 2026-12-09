import type { JapaneseStudy, Language, ReferencePoints, SourceType } from "./schemas";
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
  referencePoints: ReferencePoints;
  japaneseStudy?: JapaneseStudy;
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
    referencePoints: {
      centralThesis:
        "눈으로만 읽을 때 생기는 유창성 착각을 넘어 독서를 진짜 실력으로 바꾸려면, 여백에 질문을 남기고 자신의 언어로 요약하는 짧은 출력이 필요하다.",
      keyPoints: [
        "매끄러운 글을 눈으로 읽을 때는 이미 이해했다고 착각하는 '유창성 착각'에 빠지기 쉽다.",
        "핵심 주장을 직접 내 언어로 다시 조립해 보아야 저자의 전제와 논리적 빈틈이 비로소 드러난다.",
        "매일 한 줄이라도 내 문장으로 옮겨 적는 능동적 출력이 읽은 내용을 생각의 근육으로 남긴다.",
      ],
      modelSummary:
        "매끄러운 글을 눈으로만 읽으면 내용을 다 이해했다고 느끼는 유창성 착각에 빠지기 쉽다. 저자의 전제와 논리 구조를 정확히 파악하려면 책을 덮고 직접 자신의 언어로 핵심을 다시 조립해 보아야 한다. 결국 여백에 질문을 남기고 한 줄이라도 요약해 보는 짧은 출력이 독서를 진짜 사고력으로 바꾼다.",
      origin: "ai",
    },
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
    referencePoints: {
      centralThesis:
        "거래 비용 때문에 발생하는 불완전 계약의 빈틈을 메우는 기본 규칙은, 다수가 원할 조건으로 협상 비용을 줄이거나(전통적 입장) 일부러 불리한 조건을 두어 정보 우위자의 정보 공개를 유도하는 기능(징벌적 기본 규칙)을 한다.",
      keyPoints: [
        "거래 비용이 이익을 초과하기 때문에 현실의 당사자들은 모든 상황을 명시하지 못하는 불완전 계약을 맺는다.",
        "전통적 입장은 다수가 합의했을 조건을 기본 규칙(임의 규정)으로 두어야 사회적 협상 비용이 최소화된다고 본다.",
        "징벌적 기본 규칙 입장은 정보 비대칭 상황에서 일부러 불리한 기본값을 설정해 정보 우위자가 협상 중 정보를 자발적으로 공개하도록 유도한다.",
      ],
      modelSummary:
        "현실의 계약은 거래 비용 때문에 모든 우발적 상황을 담지 못하는 불완전 계약이 되며, 그 빈틈은 법의 기본 규칙(임의 규정)이 메운다. 전통적 입장은 다수 당사자가 원했을 조건을 기본 규칙으로 삼아 협상 비용을 줄여야 한다고 본 반면, 정보 비대칭에 주목하는 입장은 불리한 징벌적 기본 규칙을 통해 정보 우위자의 자발적 정보 공개를 이끌어 내는 것이 더 효율적일 수 있다고 본다.",
      origin: "exam",
    },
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
    referencePoints: {
      centralThesis:
        "읽은 글과 다른 언어(모국어 등)로 요약하면 원문 표현을 그대로 베끼는 습관이 차단되어 핵심 논리만 추출해 내 말로 재구성하게 되므로 사고력과 독해력이 정교해진다.",
      keyPoints: [
        "읽은 언어로 그대로 요약하면 원문 어휘와 수사를 빌려 쓰기 쉬워 얕은 이해가 가려진다.",
        "출력 언어를 바꾸면 표면적 수사를 걷어내고 핵심 주장만 뽑아 처음부터 다시 조립해야 한다.",
        "내용 이해와 언어 표현을 분리해 점검하면 원문 전제를 놓친 것인지 표현이 부족한 것인지 명확히 알 수 있다.",
      ],
      modelSummary:
        "같은 언어로 글을 요약하면 저자의 표현을 그대로 빌려 쓰면서 이해가 얕아도 알아채기 어렵다. 반면 다른 언어로 옮겨 요약하면 원문 수사에 기댈 수 없어 핵심 논리만 발라내 처음부터 다시 구성해야 한다. 또한 내용 이해와 문장 표현을 분리해 살피면 독해의 빈틈과 표현력의 과제를 정확히 구분할 수 있다.",
      origin: "ai",
    },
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
    referencePoints: {
      centralThesis:
        "일상의 반복적인 행동을 예외 없는 훈련으로 자동화된 습관에 맡겨야 망설임에 에너지를 낭비하지 않고 정신의 고차원적 능력을 본래의 중요한 일에 쓸 수 있다.",
      keyPoints: [
        "교육의 핵심은 일상의 세세한 일을 자동화된 습관에 맡겨 신경계를 우리의 아군으로 만들고 고차원적 정신 능력을 해방하는 데 있다.",
        "매일의 일과를 매번 새로 고민하며 망설임만 습관이 된 사람은 깨어 있는 시간의 절반을 결정과 후회로 낭비한다.",
        "새 습관이 단단히 뿌리내릴 때까지 단 한 번의 예외도 허용하지 않는 훈련의 연속성이 핵심이다.",
      ],
      modelSummary:
        "일상의 세부 행동을 자동화된 습관에 맡길수록 우리의 신경계는 든든한 아군이 되고 고차원적 정신 능력은 본연의 창의적 작업에 집중할 수 있다. 반대로 매일 해야 할 일을 매번 새로 고민하는 사람은 시간과 에너지를 결정과 후회에 허비하게 된다. 따라서 새 습관이 완전히 자리 잡을 때까지 예외를 두지 않고 꾸준히 반복하는 연속성이 무엇보다 중요하다.",
      origin: "ai",
    },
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
    referencePoints: {
      centralThesis:
        "묵묵히 읽기만 하면 이해했다는 착각에 그치기 쉬우므로, 여백에 의문과 반론을 적고 직후에 한 문장으로 요지를 정리하는 짧은 출력 습관을 통해 사고력과 표현력을 함께 길러야 한다.",
      keyPoints: [
        "저자의 논리 전개가 자연스러울수록 독자는 눈으로만 읽고도 깊이 이해했다고 착각하기 쉽다.",
        "여백에 의문·반론을 적고 읽은 직후 한 문장으로 요약해 보면 이해가 모호했던 지점이 선명히 드러난다.",
        "짧은 출력과 즉각적인 되돌아보기를 매일 쌓으면 단순 암기를 넘어 깊이 생각하는 힘과 표현력이 동시에 단련된다.",
      ],
      modelSummary:
        "글의 논리가 매끄러울수록 눈으로만 읽어서는 지식이 머릿속을 스쳐 지나가고 이해했다는 착각에 빠지기 쉽다. 이를 막으려면 여백에 의문이나 반론을 남기고 읽은 직후 한 문장으로 요지를 내 말로 옮겨 적어야 이해의 빈틈이 드러난다. 이러한 짧은 출력과 즉각적 점검을 매일 반복할 때 사고력과 표현력이 함께 자란다.",
      origin: "ai",
    },
    japaneseStudy: {
      items: [
        {
          category: "grammar",
          surface: "〜ば〜ほど",
          reading: "〜ば〜ほど",
          meaningKo: "~하면 할수록 (비례·심화)",
          nuanceKo:
            "동일한 동사·형용사의 가정형(〜ば)과 원형+ほど를 겹쳐 앞의 정도가 커질수록 뒤의 경향도 강해짐을 강조하는 논설문 필수 구문이에요.",
          exampleJa:
            "優れた書き手の論理展開が自然であればあるほど、読者は自分が深く理解したと錯覚しやすい。",
          exampleKo:
            "뛰어난 저자의 논리 전개가 자연스러우면 자연스러울수록 독자는 자신이 깊이 이해했다고 착각하기 쉽다.",
        },
        {
          category: "grammar",
          surface: "〜た瞬間（に）",
          reading: "〜たしゅんかん（に）",
          meaningKo: "~한 순간, ~하자마자",
          nuanceKo:
            "과거형(〜た) 뒤에 붙어 어떤 행동을 하는 바로 그 찰나에 새로운 변화나 깨달음이 일어남을 선명하게 묘사해요.",
          exampleJa:
            "自分の言葉に変換しようとした瞬間、理解が曖昧だった箇所がはっきりと浮かび上がる。",
          exampleKo:
            "자신의 말로 바꾸려 한 순간, 이해가 모호했던 부분이 또렷이 떠오른다.",
        },
        {
          category: "expression",
          surface: "浮かび上がる",
          reading: "うかびあがる",
          meaningKo: "수면 위로 떠오르다, 뚜렷이 드러나다",
          nuanceKo:
            "가려져 있던 문제점·진실·윤곽이 선명하게 부각될 때 N1 독해 지문에서 매우 자주 쓰이는 복합동사예요.",
          exampleJa: "議論を重ねるうちに、計画の根本的な課題が浮かび上がってきた。",
          exampleKo: "논의를 거듭하는 사이에 계획의 근본적인 과제가 뚜렷이 드러났다.",
        },
        {
          category: "expression",
          surface: "考え抜く",
          reading: "かんがえぬく",
          meaningKo: "끝까지 깊이 생각하다, 숙고하다",
          nuanceKo:
            "동사 연용형 + 抜く(ぬく)는 중간에 멈추지 않고 끝까지 철저히 해낸다는 뜻을 더하는 N1 핵심 복합동사 패턴이에요.",
          exampleJa: "短い出力を積み重ねることで、考え抜く力と表現する力が鍛えられる。",
          exampleKo: "짧은 출력을 쌓아 감으로써 끝까지 사고하는 힘과 표현하는 힘이 단련된다.",
        },
        {
          category: "word",
          surface: "黙々と",
          reading: "もくもくと",
          meaningKo: "묵묵히, 말없이 꾸준히",
          nuanceKo: "불평이나 군말 없이 조용히 한 가지 일에 몰두하는 모습을 나타내는 의태어 부사예요.",
          exampleJa: "本をただ黙々と読み進めるだけでは、知識は頭の中を通り過ぎていく。",
          exampleKo: "책을 그저 묵묵히 읽어 나가는 것만으로는 지식이 머릿속을 스쳐 지나간다.",
        },
        {
          category: "word",
          surface: "要旨",
          reading: "ようし",
          meaningKo: "요지, 핵심 줄거리",
          nuanceKo: "논문·강연·글 전체에서 가장 중심이 되는 핵심 내용을 격식 있게 가리키는 한자어예요.",
          exampleJa: "読み終えた直後に一文で要旨をまとめる習慣が有効である。",
          exampleKo: "다 읽은 직후에 한 문장으로 요지를 정리하는 습관이 유효하다.",
        },
      ],
    },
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
    referencePoints: {
      centralThesis:
        "남에게 빌린 기준이 아니라 스스로 납득한 근거로 판단하고 내 말로 이유를 설명하되 타인의 개성도 같은 무게로 존중하는 '자기본위'에 설 때 비로소 독서와 학문이 자신의 피와 살이 된다.",
      keyPoints: [
        "스스로 납득할 만한 내면의 판단 근거('자기본위')가 없으면 아무리 많은 책을 읽어도 불안에서 벗어나지 못한다.",
        "자기본위는 제멋대로 구는 이기주의가 아니며, 내 개성을 존중하는 만큼 타인의 개성과 입장도 존중해야 하는 의무가 따른다.",
        "빌려 온 기준이 아니라 자신의 머리로 음미하고 자신의 언어로 이유를 설명할 수 있을 때 비로소 학문과 독서가 내 것이 된다.",
      ],
      modelSummary:
        "나쓰메 소세키가 말하는 '자기본위'란 타인의 평가에 흔들리지 않고 스스로 납득할 수 있는 판단 근거를 자기 안에 세우는 태도다. 이는 제멋대로 구는 이기주의와는 다르며, 자신의 개성을 존중하는 만큼 타인의 개성과 입장도 똑같이 존중해야 한다는 의무를 동반한다. 빌려 온 잣대 대신 내 머리로 음미하고 내 말로 이유를 설명할 수 있을 때 독서와 학문은 비로소 자신의 혈육이 된다.",
      origin: "ai",
    },
    japaneseStudy: {
      items: [
        {
          category: "grammar",
          surface: "〜ようとも",
          reading: "〜ようとも",
          meaningKo: "설령 ~하더라도, 아무리 ~할지라도",
          nuanceKo:
            "동사 의지형(〜よう) + とも 형태로 'たとえ/何を/いかに' 등과 호응해 강한 역접 가정을 나타내는 N1 문어 문형이에요.",
          exampleJa:
            "他人が何を言おうとも、納得できる根拠を自分の内に持たなければならない。",
          exampleKo:
            "타인이 무슨 말을 하더라도 스스로 납득할 수 있는 근거를 자기 안에 지녀야 한다.",
        },
        {
          category: "grammar",
          surface: "〜をもって",
          reading: "〜をもって",
          meaningKo: "~로써, ~을 가지고 (수단·자격·정도)",
          nuanceKo:
            "수단·방식·무게감을 격식 있게 나타낼 때 쓰며, 일상어의 '〜で'보다 훨씬 단호한 논설·공식 문체예요.",
          exampleJa:
            "他人の個性や立場も同じ重みをもって尊重しなければならない。",
          exampleKo:
            "타인의 개성이나 입장도 같은 무게로써 존중하지 않으면 안 된다.",
        },
        {
          category: "expression",
          surface: "血肉となる",
          reading: "ちにくとなる",
          meaningKo: "피와 살이 되다 (지식이 완전히 자기 것이 되다)",
          nuanceKo:
            "배운 학문이나 독서가 단순 암기를 넘어 완전히 소화·내면화될 때 쓰는 N1 빈출 관용 표현이에요.",
          exampleJa:
            "自分の言葉で理由を説明できるようになったとき、読書は初めてその人自身の血肉となる。",
          exampleKo:
            "자신의 말로 이유를 설명할 수 있게 되었을 때 독서는 비로소 그 사람 자신의 피와 살이 된다.",
        },
        {
          category: "expression",
          surface: "勝手気まま",
          reading: "かってきまま",
          meaningKo: "제멋대로임, 남을 아랑곳하지 않고 마음대로 굶",
          nuanceKo:
            "규칙이나 타인의 입장을 신경 쓰지 않고 자기 기분 내키는 대로 행동하는 태도를 가리키는 4자 표현이에요.",
          exampleJa: "自己本位とは、勝手気ままに振る舞う利己主義のことではない。",
          exampleKo: "자기본위란 제멋대로 행동하는 이기주의를 말하는 것이 아니다.",
        },
        {
          category: "word",
          surface: "立脚地",
          reading: "りっきゃくち",
          meaningKo: "입각지, 발을 딛고 서는 사상적·논리적 기반",
          nuanceKo:
            "논증이나 철학 에세이에서 자신이 판단을 내리는 근본 토대('입각점')를 뜻하는 N1 고급 한자어예요.",
          exampleJa: "揺るぎない自己本位という立脚地を築くことが学問の出発点だ。",
          exampleKo: "흔들림 없는 자기본위라는 입각지를 구축하는 것이 학문의 출발점이다.",
        },
        {
          category: "word",
          surface: "借り物",
          reading: "かりもの",
          meaningKo: "빌려 온 것 (남에게서 그대로 가져온 지식·기준)",
          nuanceKo:
            "물건뿐 아니라 스스로 소화하지 못한 '남의 의견이나 잣대'를 비유적으로 비판할 때 자주 쓰여요.",
          exampleJa: "借り物の基準で良し悪しを語るのではなく、自分の頭で味わうべきだ。",
          exampleKo: "빌려 온 기준으로 옳고 그름을 말할 것이 아니라 자신의 머리로 음미해야 한다.",
        },
      ],
    },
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
