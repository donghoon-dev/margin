"use client";

import { useState } from "react";
import {
  OUTPUT_TYPE_LABELS_KO,
  type OutputWithFeedback,
  type ReferencePoints,
} from "@/domain/schemas";

/**
 * Graded result for one output track (`thesis` or `summary`). The reader renders one block per
 * track so writing a summary never hides the one-line thesis; older attempts of the same track
 * stay under the details toggle.
 */
export function OutputFeedbackBlock({
  output,
  history,
  referencePoints,
  onRewrite,
  secondaryAction,
}: {
  output: OutputWithFeedback;
  history: OutputWithFeedback[];
  referencePoints: ReferencePoints | null;
  onRewrite: () => void;
  secondaryAction?: { label: string; onClick: () => void };
}) {
  const [showDetails, setShowDetails] = useState(false);
  const fb = output.feedback;
  const topRewrite = fb?.rewrites[0] ?? null;
  const showRewriteLine =
    topRewrite !== null && topRewrite.improved.trim() !== output.content.trim();

  return (
    <div className="space-y-5">
      {/* Track label, scores, and actions */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-4">
          <span className="text-xs font-semibold text-foreground">
            {OUTPUT_TYPE_LABELS_KO[output.outputType]}
          </span>
          {fb && (
            <>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs text-muted">이해</span>
                <span className="font-serif text-2xl font-bold text-foreground">
                  {fb.comprehensionScore}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs text-muted">표현</span>
                <span className="font-serif text-2xl font-bold text-foreground">
                  {fb.expressionScore}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={onRewrite}
            className="font-semibold text-accent hover:underline underline-offset-4"
          >
            다듬어 다시 쓰기
          </button>
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className="text-muted hover:text-foreground"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      </div>

      {/* User sentence + single natural polish */}
      <div className="space-y-2 border-l-2 border-foreground/25 pl-4">
        <p className="text-sm leading-relaxed text-foreground">{output.content}</p>
        {showRewriteLine && topRewrite && (
          <div className="space-y-0.5 pt-1 text-xs">
            <p className="font-medium text-good">→ {topRewrite.improved}</p>
            <p className="text-muted">{topRewrite.reasonKo}</p>
          </div>
        )}
      </div>

      {fb && (
        <>
          <p className="text-sm leading-relaxed text-muted">{fb.coachingKo}</p>

          <div>
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="text-xs font-medium text-muted underline underline-offset-4 hover:text-foreground"
            >
              {showDetails ? "세부 분석 접기" : "세부 항목 · 놓친 포인트 · 기준 요약 보기"}
            </button>

            {showDetails && (
              <div className="mt-4 space-y-3 border-t border-border/60 pt-4 text-xs leading-relaxed text-muted">
                <p>
                  핵심 반영 {fb.rubricBreakdown.coreCoverage}/5 · 정확성 {fb.rubricBreakdown.accuracy}
                  /5 · 간결성 {fb.rubricBreakdown.conciseness}/5 · 문법 {fb.rubricBreakdown.grammar}/5 ·
                  자연스러움 {fb.rubricBreakdown.naturalness}/5
                </p>

                {fb.missedPointsKo.length > 0 && (
                  <div>
                    <p className="font-semibold text-foreground">보완할 포인트</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {fb.missedPointsKo.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {fb.strengthsKo.length > 0 && (
                  <div>
                    <p className="font-semibold text-foreground">잘 짚은 점</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {fb.strengthsKo.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {referencePoints && (
                  <div className="space-y-1.5 border-t border-border/60 pt-3">
                    <p>
                      <strong className="text-foreground">중심 주장: </strong>
                      {referencePoints.centralThesis}
                    </p>
                    <p>
                      <strong className="text-foreground">기준 요약: </strong>
                      {referencePoints.modelSummary}
                    </p>
                  </div>
                )}

                {history.length > 0 && (
                  <div className="space-y-2 border-t border-border/60 pt-3">
                    <p className="font-semibold text-foreground">
                      이전 {OUTPUT_TYPE_LABELS_KO[output.outputType]} ({history.length}회)
                    </p>
                    {history.map((prev) => (
                      <p key={prev.id}>
                        {prev.feedback && (
                          <span className="text-foreground">
                            [이해 {prev.feedback.comprehensionScore} · 표현{" "}
                            {prev.feedback.expressionScore}]{" "}
                          </span>
                        )}
                        {prev.content}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
