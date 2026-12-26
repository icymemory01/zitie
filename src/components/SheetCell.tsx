import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useJianzi } from '../context/JianziContext';
import { useToast } from '../context/ToastContext';
import { createId } from '../lib/id';
import { computeScore, EMPTY_SCORE } from '../lib/scoring/score';
import type { Attempt, BrushId, PracticeMode, ScoreResult, Stroke } from '../lib/types';
import WritingBoard from './WritingBoard';

export interface SheetCellStatus {
  hasStrokes: boolean;
  score: number | null;
  grading: boolean;
  strokeCount: number;
  needsRewrite?: boolean;
  rewriteReason?: string;
  /** Full result for the active-cell analysis modal. */
  result: ScoreResult;
}

export interface SheetCellHandle {
  undo: () => void;
  rewrite: () => void;
}

interface SheetCellProps {
  char: string;
  lessonId: string;
  fontId: string;
  brush: BrushId;
  brushThickness: number;
  mode: PracticeMode;
  guideVisible: boolean;
  started: boolean;
  index: number;
  onStatus: (index: number, status: SheetCellStatus) => void;
}

interface AttemptMeta {
  id: string;
  createdAt: number;
  saved: boolean;
}

const SheetCell = forwardRef<SheetCellHandle, SheetCellProps>(function SheetCell(
  {
    char,
    lessonId,
    fontId,
    brush,
    brushThickness,
    mode,
    guideVisible,
    started,
    index,
    onStatus,
  },
  ref,
) {
  const { upsertAttempt, removeAttempt } = useJianzi();
  const { notify } = useToast();
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [score, setScore] = useState<ScoreResult>(EMPTY_SCORE);
  const [grading, setGrading] = useState(false);
  const strokesRef = useRef<Stroke[]>([]);
  const metaRef = useRef<AttemptMeta | null>(null);
  const sequenceRef = useRef(0);

  function cancelPending(): void {
    sequenceRef.current += 1;
  }

  async function runScoring(targetStrokes: Stroke[], meta: AttemptMeta): Promise<void> {
    cancelPending();
    const sequence = sequenceRef.current;
    setGrading(true);
    try {
      const nextScore = await computeScore(char, fontId, targetStrokes);
      if (sequence !== sequenceRef.current) return;
      setScore(nextScore);
      setGrading(false);
      meta.saved = true;
      const attempt: Attempt = {
        id: meta.id,
        char,
        fontId,
        mode,
        strokes: targetStrokes,
        score: nextScore,
        lessonId,
        source: 'practice',
        createdAt: meta.createdAt,
        updatedAt: Date.now(),
      };
      upsertAttempt(attempt);
    } catch (error) {
      if (sequence !== sequenceRef.current) return;
      console.error('[见字] 整页评分失败', error);
      setGrading(false);
      notify('这一格暂时没有算出来，请再写一笔试试。', 'warning');
    }
  }

  function handleStrokeComplete(stroke: Stroke): void {
    const meta =
      metaRef.current ??
      {
        id: createId('practice'),
        createdAt: Date.now(),
        saved: false,
      };
    metaRef.current = meta;
    const nextStrokes = [...strokesRef.current, stroke];
    strokesRef.current = nextStrokes;
    setStrokes(nextStrokes);
    void runScoring(nextStrokes, meta);
  }

  function handleUndo(): void {
    if (strokesRef.current.length === 0) return;
    const meta = metaRef.current;
    const nextStrokes = strokesRef.current.slice(0, -1);
    strokesRef.current = nextStrokes;
    setStrokes(nextStrokes);

    if (!meta) return;
    if (nextStrokes.length === 0) {
      cancelPending();
      setGrading(false);
      setScore(EMPTY_SCORE);
      if (meta.saved) removeAttempt(meta.id);
      metaRef.current = null;
      return;
    }
    void runScoring(nextStrokes, meta);
  }

  function handleRewrite(): void {
    if (strokesRef.current.length === 0 && !metaRef.current) return;
    cancelPending();
    strokesRef.current = [];
    metaRef.current = null;
    setStrokes([]);
    setScore(EMPTY_SCORE);
    setGrading(false);
  }

  useImperativeHandle(ref, () => ({
    undo: handleUndo,
    rewrite: handleRewrite,
  }));

  useEffect(() => {
    onStatus(index, {
      hasStrokes: strokes.length > 0,
      score: strokes.length > 0 ? score.total : null,
      grading,
      strokeCount: strokes.length,
      needsRewrite: strokes.length > 0 ? Boolean(score.needsRewrite) : false,
      rewriteReason: strokes.length > 0 ? score.rewriteReason : undefined,
      result: score,
    });
  }, [
    grading,
    index,
    onStatus,
    score,
    score.needsRewrite,
    score.rewriteReason,
    score.total,
    strokes.length,
  ]);

  useEffect(() => {
    return () => {
      sequenceRef.current += 1;
    };
  }, []);

  return (
    <WritingBoard
      char={char}
      fontId={fontId}
      brush={brush}
      guideFitToCell
      brushThickness={brushThickness}
      mode={mode}
      strokes={strokes}
      guideVisible={guideVisible}
      interactive={started}
      onStrokeComplete={handleStrokeComplete}
    />
  );
});

export default SheetCell;
