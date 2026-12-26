import { formatPercent, assessUnit, summarizeAssessment } from '../lib/assessment';
import { getFont } from '../lib/fonts';
import { SCORE_META, SCORE_WEIGHTS } from '../lib/scoring/score';
import type { ScoreResult } from '../lib/types';
import { Modal } from './Modal';
import { ScoreRing } from './ScoreRing';

interface FinishPromptModalProps {
  open: boolean;
  title: string;
  message: string;
  onContinue: () => void;
  onFinish: () => void;
}

export function FinishPromptModal({
  open,
  title,
  message,
  onContinue,
  onFinish,
}: FinishPromptModalProps) {
  return (
    <Modal
      open={open}
      onClose={onContinue}
      titleId="finish-prompt-title"
      eyebrow="结束确认"
      title={title}
    >
      <div data-testid="finish-prompt">
        <p className="finish-prompt__text">{message}</p>
        <div className="finish-prompt__actions">
          <button type="button" className="text-button" onClick={onContinue}>
            继续写
          </button>
          <button type="button" className="primary-button" onClick={onFinish}>
            结束并评分
          </button>
        </div>
      </div>
    </Modal>
  );
}

interface SingleReportModalProps {
  open: boolean;
  onClose: () => void;
  char: string;
  fontId: string;
  score: ScoreResult;
  strokeCount: number;
}

export function SingleReportModal({
  open,
  onClose,
  char,
  fontId,
  score,
  strokeCount,
}: SingleReportModalProps) {
  const font = getFont(fontId);
  const assessment = assessUnit({
    baseScore: score.total,
    shapeCompleteness: score.shapeCompleteness,
    hasStrokes: strokeCount > 0,
  });
  const finalScore = assessment.finalScore ?? score.total;

  return (
    <Modal
      open={open}
      onClose={onClose}
      titleId="single-report-title"
      eyebrow="本字评析"
      title={`「${char}」的落墨`}
    >
      <div data-testid="finish-report">
        <div className="finish-report__summary">
          <ScoreRing total={finalScore} active />
          <div className="finish-report__copy">
            <span className="eyebrow">最终评分</span>
            <strong>
              {assessment.complete ? score.level : '按已完成笔迹评分'}
            </strong>
            <p>{score.verdict}</p>
            {!assessment.complete && (
              <span className="finish-report__note">
                字形完整度 {formatPercent(assessment.shapeCompleteness / 100)}，按此折算{' '}
                {formatPercent(assessment.factor)}；即时分 {assessment.baseScore ?? score.total} →
                最终分 {finalScore}。
              </span>
            )}
            {score.needsRewrite && (
              <span className="score-warning" title={score.rewriteReason}>
                异常，建议重写
              </span>
            )}
          </div>
        </div>

        <div className="finish-report__metrics" aria-label="六维评分">
          {SCORE_META.map((meta) => (
            <div className="finish-report__metric" key={meta.key}>
              <span>
                {meta.label}
                <em>{Math.round(SCORE_WEIGHTS[meta.key] * 100)}%</em>
              </span>
              <strong>{score[meta.key]}</strong>
            </div>
          ))}
        </div>

        {score.tips.length > 0 && (
          <ul className="finish-report__tips" aria-label="此刻建议">
            {score.tips.slice(0, 3).map((tip, index) => (
              <li key={`${tip.dimension}-${index}`}>
                <span aria-hidden="true">{index + 1}</span>
                <p>{tip.text}</p>
              </li>
            ))}
          </ul>
        )}

        <div className="finish-report__footer-note">
          字体：{font.name} · 六维为按现有笔迹的即时分析，最终分在字形未完整时已按字形完整度折算。
        </div>
        <div className="finish-report__actions">
          <button type="button" className="primary-button" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </Modal>
  );
}

export interface SheetReportUnit {
  char: string;
  baseScore: number | null;
  shapeCompleteness: number;
  started: boolean;
  needsRewrite?: boolean;
}

interface SheetReportModalProps {
  open: boolean;
  onClose: () => void;
  units: SheetReportUnit[];
  fontId: string;
}

export function SheetReportModal({ open, onClose, units, fontId }: SheetReportModalProps) {
  const font = getFont(fontId);
  const assessed = units.map((unit) => ({
    ...unit,
    assessment: assessUnit({
      baseScore: unit.baseScore,
      shapeCompleteness: unit.shapeCompleteness,
      hasStrokes: unit.started,
    }),
  }));
  const summary = summarizeAssessment(assessed.map((unit) => unit.assessment));

  return (
    <Modal
      open={open}
      onClose={onClose}
      titleId="sheet-report-title"
      eyebrow="整页分析"
      title="这一页的落墨"
      wide
    >
      <div data-testid="finish-report">
        <div className="finish-report__summary">
          <ScoreRing total={summary.total ?? 0} active={summary.total !== null} />
          <div className="finish-report__copy">
            <span className="eyebrow">整页最终分</span>
            <strong>
              {summary.total !== null
                ? `${summary.completeCount} / ${units.length} 格写完`
                : '还没有可评分的笔迹'}
            </strong>
            <p>未写的格子不计入总分，未完整的格子已按字形完整度折算。</p>
            <span className="finish-report__note">
              计入 {summary.startedCount} 格 · 写完 {summary.completeCount} · 未完整{' '}
              {summary.partialCount} · 未写 {summary.unwrittenCount}
            </span>
          </div>
        </div>

        <div className="finish-report__sheet" aria-label="整页逐格分析">
          {assessed.map((unit, index) => {
            const { assessment } = unit;
            const status = !assessment.started
              ? '未写'
              : assessment.complete
                ? '写完'
                : '未完整';
            const statusClass = !assessment.started
              ? 'is-empty'
              : assessment.complete
                ? 'is-complete'
                : 'is-partial';
            return (
              <div className="finish-sheet-row" key={`${unit.char}-${index}`}>
                <span
                  className="finish-sheet-row__char"
                  style={{ fontFamily: `"${font.family}"` }}
                >
                  {unit.char}
                </span>
                <span className="finish-sheet-row__progress">
                  字形完整度 {formatPercent(assessment.shapeCompleteness / 100)}
                </span>
                <span className={`finish-sheet-row__status ${statusClass}`}>{status}</span>
                <span className="finish-sheet-row__score">
                  {!assessment.started
                    ? '不计入'
                    : assessment.finalScore === null
                      ? '待评分'
                      : assessment.complete
                        ? `${assessment.finalScore}`
                        : `${assessment.baseScore} → ${assessment.finalScore}`}
                </span>
                {unit.needsRewrite && (
                  <span className="finish-sheet-row__warn">异常</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="finish-report__footer-note">
          字体：{font.name} · 未写的格子不计入，未完整的格子按字形完整度折算。
        </div>
        <div className="finish-report__actions">
          <button type="button" className="primary-button" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </Modal>
  );
}
