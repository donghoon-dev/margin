import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "개인정보 처리방침",
};

export default function PrivacyPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Privacy"
        title="개인정보 처리방침"
        description="시행일: 2026년 12월 7일"
      />
      <div className="space-y-5 rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-foreground">
        <section>
          <h2 className="font-semibold">1. 수집하는 정보</h2>
          <p className="mt-1 text-muted">
            Margin은 Google 로그인(Supabase Auth)을 통해 계정 식별자(이메일, 사용자 UUID)와 사용자가
            직접 저장한 글 텍스트, 여백 메모, 요약 답안, AI 채점 기록, 복습 카드를 저장해요.
          </p>
        </section>
        <section>
          <h2 className="font-semibold">2. 사진 및 스크린샷 미보관 원칙</h2>
          <p className="mt-1 text-muted">
            책 페이지나 스크린샷 OCR 기능을 사용할 때 이미지는 글자와 언어 추출에만 일회성으로 쓰이며,
            서버 스토리지에 원본 사진을 저장하지 않아요.
          </p>
        </section>
        <section>
          <h2 className="font-semibold">3. 데이터 격리 및 삭제</h2>
          <p className="mt-1 text-muted">
            모든 학습 기록은 PostgreSQL 행 단위 보안(RLS)을 통해 본인 계정에서만 조회·수정·삭제할 수 있어요.
            개별 글, 메모, 카드는 앱 안에서 언제든 즉시 삭제할 수 있어요.
          </p>
        </section>
      </div>
      <div className="mt-6">
        <Link href="/today" className="text-sm font-medium text-accent underline underline-offset-4">
          ← 돌아가기
        </Link>
      </div>
    </div>
  );
}
