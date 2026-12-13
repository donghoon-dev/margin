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
            <h2 className="font-serif text-lg font-bold">v0.8.1 — 글자수 표시</h2>
            <span className="text-xs text-muted">2026-12-13</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>읽기 화면 머리말과 서재 목록에 글 길이를 보여 줘요 (한국어·일본어는 공백을 뺀 글자수, 영어는 단어 수)</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.8.0 — 단어장 중복 정리와 예문 더하기</h2>
            <span className="text-xs text-muted">2026-12-13</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>다른 글에서 이미 담은 단어·문법은 N1 분석에서 바로 ‘담김 ✓’으로 보여요 (得ない·えない처럼 표기만 다른 것도 같은 카드로 인식해요)</li>
            <li>같은 표현을 새 글에서 만나면 ‘+ 예문’으로 이번 글의 예문을 기존 카드 뒷면에 더할 수 있어요</li>
            <li>AI 단어장에서 이미 있는 단어를 고르면 새로 만들지 않고 ‘이미 단어장에 있어요’라고 알려 줘요</li>
            <li>앱이 업데이트된 직후 버튼이 아무 반응 없던 문제를 고치고, 실패하면 새로고침 안내를 보여 줘요</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.7.1 — 한 줄 핵심과 전체 요약을 함께 보기</h2>
            <span className="text-xs text-muted">2026-12-13</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>전체 요약을 써도 한 줄 핵심이 사라지지 않고, 두 결과가 각각의 점수·첨삭과 함께 나란히 보여요</li>
            <li>트랙마다 따로 ‘다듬어 다시 쓰기’를 할 수 있고, 같은 트랙의 이전 제출만 모아 보여 줘요</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.7.0 — 한눈에 보이는 서재와 일본어 줄바꿈 개선</h2>
            <span className="text-xs text-muted">2026-12-13</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>서재의 글마다 주제(시사·사회, 경제, 환경 등)와 한국어 제목을 자동으로 붙여요</li>
            <li>서재 목록에 읽은 시간과 ‘이해 · 표현’ 점수를 알아보기 쉽게 표시해요</li>
            <li>일본어 본문이 문장 중간이나 쉼표 앞에서 어색하게 끊기던 줄바꿈을 바로잡았어요</li>
            <li>N1 분석 항목마다 ‘사전 ↗’ 링크로 네이버 일본어사전 검색 결과를 바로 열 수 있어요</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.6.0 — 원할 때만 재는 읽기 시간과 속도 추세</h2>
            <span className="text-xs text-muted">2026-12-13</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>읽기 화면 상단에 ‘시간 재기’ 추가: 직접 눌렀을 때만 시작하고, 멈춤·계속·다 읽음·버리기를 지원해요</li>
            <li>다 읽으면 걸린 시간과 분당 읽은 글자 수(영어는 단어 수)를 글마다 저장해요</li>
            <li>서재에 언어별 ‘읽기 속도’ 추가: 평균 속도, 처음과 최근 비교, 최근 기록 그래프를 보여 줘요</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.5.0 — 일본어 지문 JLPT N1 문법 · 표현 · 어휘 분석 및 단어장 연동</h2>
            <span className="text-xs text-muted">2026-12-09</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>일본어 글 읽기 화면에 원탭 ‘JLPT N1 문법 · 상용 표현 · 어휘 분석’ 기능 추가 (히라가나 읽기·어감 해설·일한 대역 예문 제공)</li>
            <li>분석된 문법·표현·어휘를 예문과 함께 개별 원탭(‘+ 단어장’) 또는 ‘미저장 항목 모두 담기’로 자체 SRS 복습 덱에 즉시 추가</li>
            <li>한 번 분석한 N1 학습 노트를 글마다 자동 저장해 기기를 옮겨도 재호출 없이 즉시 열람</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.4.0 — 빠른 단일 호출 채점 · 한국어 전용 쓰기 · 모바일 개선</h2>
            <span className="text-xs text-muted">2026-12-09</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>채점 속도 대폭 개선: 추천 읽을거리 6편 기준 요약 내장, 읽는 동안 백그라운드 사전 분석 및 단일 호출 통합 채점으로 대기 시간 단축</li>
            <li>답답한 팝업 대기 제거: 채점받기를 누르면 시트가 즉시 닫히고 본문 아래에서 내 문장과 채점 진행 단계를 바로 표시</li>
            <li>한국어 전용 쓰기 시트: 영어·일본어 원문을 읽더라도 요약과 한 줄 핵심은 부담 없이 한국어로만 작성하도록 단순화</li>
            <li>추천 읽을거리 재열기 수정 및 모바일 입력창(16px) 자동 화면 확대 방지</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.3.0 — 종이와 먹(Paper & Hairline) 초간결 UI</h2>
            <span className="text-xs text-muted">2026-12-08</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>홈 화면 박스 중첩 제거: 단일 입력 시트 1개와 가는 구분선(hairline) 목록만으로 단순화</li>
            <li>읽기 화면 외곽 카드 프레임 제거 및 레이아웃 밀림 없는 하단 플로팅 선택 캡슐·상단 토스트 적용</li>
            <li>채점 피드백 4중 중첩 박스 및 제출 문장 중복 표시 제거</li>
            <li>복습·서재 화면 영문 상단 라벨 제거 및 구분선 기반 리스트로 정돈</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg font-bold">v0.2.0 — 미니멀 에디토리얼 UX & 원탭 학습 흐름</h2>
            <span className="text-xs text-muted">2026-12-08</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-muted">
            <li>원박스 매직 입력창 도입: 링크·본문 자동 판별과 사진 스캔을 입력창 하나로 통합</li>
            <li>하단 3탭(오늘 · 복습 · 서재) 압축 및 모바일 공유하기(Web Share Target) 지원</li>
            <li>종이책 몰입형 리더: 문단별 반복 버튼 제거, 드래그 캡슐 및 원탭 AI 단어장(일본어 후리가나 포함)</li>
            <li>집중형 하단 요약 시트, 초안 로컬 자동 임시저장, 핵심 요약형 피드백 카드</li>
            <li>원탭 추천 지문 선반(한·영·일·실전 비문학 6종) 및 예상 읽기 시간 표시</li>
          </ul>
        </article>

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
