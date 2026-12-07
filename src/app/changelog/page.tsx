import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "버전 노트",
};

export default function ChangelogPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Release Notes"
        title="버전 노트"
        description="Margin의 주요 업데이트 기록이에요."
      />
      <div className="space-y-4">
        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.1.0 — 첫 번째 요약·복습 루프</h2>
            <span className="text-xs text-muted">2026-12-07</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>웹 링크 본문 추출, 직접 붙여넣기, 원본 미보관 사진 OCR 및 기출 지문 등록</li>
            <li>한국어·영어·일본어 자동 감지 및 문단·구절 고정형 여백 메모(생각/의문/반론)</li>
            <li>바쁜 날을 위한 ‘한 줄 핵심’과 ‘전체 요약’ 분리 채점 (내용 이해 · 언어 표현 2축 루브릭)</li>
            <li>리더 내 단어·표현 원클릭 추출, AI 뜻 자동 채우기, 앱 내 자체 SRS 복습 덱</li>
          </ul>
        </article>
      </div>
      <div className="mt-6">
        <Link href="/today" className="text-sm font-medium text-accent underline underline-offset-4">
          ← 오늘의 학습으로 돌아가기
        </Link>
      </div>
    </div>
  );
}
