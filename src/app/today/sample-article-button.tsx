"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Language } from "@/domain/schemas";
import { createArticleAction } from "@/server/actions";

const SAMPLES: {
  label: string;
  language: Language;
  title: string;
  sourceLabel: string;
  rawText: string;
}[] = [
  {
    label: "한국어 에세이 샘플",
    language: "ko",
    title: "읽기의 익숙함과 쓰기의 정직함",
    sourceLabel: "Margin 샘플 지문",
    rawText: [
      "좋은 글을 눈으로 따라 읽을 때 우리는 저자의 논리를 이미 내 것처럼 이해했다고 느끼기 쉽다. 문장이 매끄러울수록 이해했다는 착각은 더 강해진다. 심리학에서는 이를 유창성 착각이라 부른다.",
      "그러나 책을 덮고 방금 읽은 글의 핵심 주장을 단 한 문장으로 적어 보려 하면 손이 멈칫한다. 저자가 어떤 전제 위에서 결론을 이끌어 냈는지, 중간에 비약은 없었는지는 직접 내 언어로 다시 조립해 볼 때 비로소 드러난다.",
      "결국 독서를 진짜 실력으로 바꾸는 마지막 한 걸음은 여백에 질문을 남기고 내 말로 요약해 보는 짧은 출력에 있다. 매일 한 줄이라도 자신의 문장으로 옮겨 적는 사람은 읽은 글을 흘려보내지 않고 생각의 근육으로 남긴다.",
    ].join("\n\n"),
  },
  {
    label: "영어 칼럼 샘플",
    language: "en",
    title: "Why Summarizing Across Languages Sharpens Thought",
    sourceLabel: "Margin Sample Essay",
    rawText: [
      "When you summarize an article in the same language you just read, it is tempting to borrow the author's phrasing without fully digesting the underlying idea. Familiar buzzwords can mask shallow comprehension.",
      "Switching the output language removes that crutch completely. To explain an English argument in Korean or Japanese, you must strip away surface rhetoric, isolate the core logical claim, and rebuild it from scratch.",
      "Separating comprehension from expression also clarifies what to practice next: whether you missed a premise in the original text or simply lacked a natural idiom in your target language.",
    ].join("\n\n"),
  },
  {
    label: "일본어 독해 샘플",
    language: "ja",
    title: "余白に書くという読書術",
    sourceLabel: "Margin サンプル文章",
    rawText: [
      "本をただ黙々と読み進めるだけでは、知識は頭の中を通り過ぎていくことが多い。優れた書き手の論理展開が自然であればあるほど、読者は自分が深く理解したと錯覚しやすいからだ。",
      "そこで有効なのが、ページの余白に疑問や反論を書き留め、読み終えた直後に一文で要旨をまとめる習慣である。自分の言葉に変換しようとした瞬間、理解が曖昧だった箇所がはっきりと浮かび上がる。",
      "短い出力と即時の振り返りを毎日積み重ねることで、単なる語彙の暗記を超えた「考え抜く力」と「表現する力」が同時に鍛えられていく。",
    ].join("\n\n"),
  },
];

export function SampleArticleButtons() {
  const router = useRouter();
  const [loadingIdx, setLoadingIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(idx: number) {
    const sample = SAMPLES[idx];
    setLoadingIdx(idx);
    setError(null);
    const res = await createArticleAction({
      title: sample.title,
      sourceType: "paste",
      sourceLabel: sample.sourceLabel,
      language: sample.language,
      rawText: sample.rawText,
      tags: ["샘플"],
    });
    if (!res.ok) {
      setError(res.error);
      setLoadingIdx(null);
      return;
    }
    router.push(`/articles/${res.data.articleId}`);
  }

  return (
    <div className="mt-4">
      <p className="text-xs font-medium text-muted">또는 샘플 지문으로 1분 만에 흐름을 체험해 보세요</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {SAMPLES.map((s, idx) => (
          <button
            key={s.label}
            type="button"
            disabled={loadingIdx !== null}
            onClick={() => handleCreate(idx)}
            className="min-h-10 rounded-xl border border-border bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:border-accent/50 disabled:opacity-60"
          >
            {loadingIdx === idx ? "여는 중…" : s.label}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-bad">{error}</p>}
    </div>
  );
}
