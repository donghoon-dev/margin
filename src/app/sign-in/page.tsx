import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GoogleSignIn } from "./google-sign-in";

export const metadata: Metadata = {
  title: "로그인",
};

export default function SignInPage() {
  return (
    <div className="flex min-h-[78dvh] flex-col justify-center py-8">
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-2xs sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Margin</p>
        <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-foreground">
          읽고, 적고, 내 것으로.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          내가 고른 한국어·영어·일본어 글의 여백에 생각을 적고, 내 언어로 요약해 루브릭 피드백을 받으며,
          단어와 표현 복습까지 한곳에서 이어가는 개인 훈련 공간이에요.
        </p>

        <dl className="mt-6 space-y-2.5 border-l-2 border-accent/40 pl-3.5 text-xs leading-relaxed text-muted">
          <div>
            <dt className="inline font-semibold text-foreground">매일 짧게 · </dt>
            <dd className="inline">바쁜 날엔 읽고 한 줄 핵심만 적어도 충분해요.</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-foreground">이해와 표현 분리 · </dt>
            <dd className="inline">읽는 언어와 쓰는 언어를 달리해 내용 이해와 작문 표현을 따로 진단해요.</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-foreground">한곳에서 복습 · </dt>
            <dd className="inline">모르는 단어와 표현은 원문 문맥째로 저장해 바로 복습해요.</dd>
          </div>
        </dl>

        <div className="mt-8">
          <Suspense fallback={<div className="h-12 rounded-xl bg-surface-subtle" />}>
            <GoogleSignIn />
          </Suspense>
        </div>

        <div className="mt-6 flex items-center justify-between text-xs text-muted">
          <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
            개인정보 처리방침
          </Link>
          <Link href="/changelog" className="underline underline-offset-4 hover:text-foreground">
            버전 노트 v0.1.0
          </Link>
        </div>
      </div>
    </div>
  );
}
