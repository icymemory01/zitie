import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BrushShelf } from '../components/BrushShelf';
import { Icon } from '../components/Icon';
import { MatchResult } from '../components/MatchResult';
import { ScoreRing } from '../components/ScoreRing';
import WritingBoard, { type WritingBoardHandle } from '../components/WritingBoard';
import { WritingAdjustments } from '../components/WritingAdjustments';
import { useJianzi } from '../context/JianziContext';
import { useToast } from '../context/ToastContext';
import { TEST_CHARS, TEST_SET, findLessonForChar, getCharacter } from '../lib/characters';
import { getFont } from '../lib/fonts';
import { getStandardStrokeCount } from '../lib/hanzi';
import { createId } from '../lib/id';
import { buildMatchReport } from '../lib/scoring/matching';
import { computeScore, EMPTY_SCORE } from '../lib/scoring/score';
import {
  clampSheetPosition,
  loadSheetPositions,
  resetSheetLayout,
  saveSheetPositions,
  SHEET_CELL_MAX_PCT,
  SHEET_CELL_MIN_PCT,
  type SheetPosition,
} from '../lib/sheetLayout';
import type { Attempt, BrushId, ScoreResult, Stroke } from '../lib/types';

interface AttemptMeta {
  id: string;
  createdAt: number;
  saved: boolean;
}

const INITIAL_PROGRESS = { done: 0, total: 100, fontName: '' };
const MATCH_LAYOUT_KEY = 'match:cell';
const MATCH_DEFAULT_POSITION: SheetPosition = { x: 50, y: 50, size: 50 };

type MatchDragState =
  | {
      mode: 'move';
      pointerId: number;
      offsetX: number;
      offsetY: number;
      halfWidth: number;
      halfHeight: number;
    }
  | {
      mode: 'resize';
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startSize: number;
      startCenterX: number;
      startCenterY: number;
    };

export default function MatchPage() {
  const {
    prefs,
    attempts,
    reports,
    updatePrefs,
    upsertAttempt,
    removeAttempt,
    addReport,
    resetMatchSession,
  } = useJianzi();
  const { notify } = useToast();
  const sessionId = prefs.matchSessionId;
  const font = getFont(prefs.fontId);

  const [view, setView] = useState<'write' | 'result'>('write');
  const [currentChar, setCurrentChar] = useState(TEST_CHARS[0]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [score, setScore] = useState<ScoreResult>(EMPTY_SCORE);
  const [grading, setGrading] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [peek, setPeek] = useState(false);
  const [writing, setWriting] = useState(false);
  const [computing, setComputing] = useState(false);
  const [progress, setProgress] = useState(INITIAL_PROGRESS);
  const [position, setPosition] = useState<SheetPosition>(() => {
    const stored = loadSheetPositions(MATCH_LAYOUT_KEY, 1)?.[0];
    return stored ? clampSheetPosition(stored) : MATCH_DEFAULT_POSITION;
  });
  const [dragging, setDragging] = useState(false);

  const strokesRef = useRef<Stroke[]>([]);
  const metaRef = useRef<AttemptMeta | null>(null);
  const sequenceRef = useRef(0);
  const boardRef = useRef<WritingBoardHandle>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const positionRef = useRef(position);
  const dragRef = useRef<MatchDragState | null>(null);

  const sessionAttempts = useMemo(
    () => attempts.filter((attempt) => attempt.source === 'match' && attempt.sessionId === sessionId),
    [attempts, sessionId],
  );

  const latestByChar = useMemo(() => {
    const map = new Map<string, Attempt>();
    for (const attempt of sessionAttempts) {
      const previous = map.get(attempt.char);
      if (!previous || attempt.updatedAt > previous.updatedAt) map.set(attempt.char, attempt);
    }
    return map;
  }, [sessionAttempts]);

  const activeReport = useMemo(
    () => reports.find((report) => report.sessionId === sessionId) ?? null,
    [reports, sessionId],
  );
  const activeReportId = activeReport?.id ?? '';

  useEffect(() => {
    setView(activeReportId ? 'result' : 'write');
  }, [activeReportId, sessionId]);

  const character = getCharacter(currentChar);
  const charIndex = TEST_CHARS.indexOf(currentChar);
  const hasStrokes = strokes.length > 0;
  const completedCount = TEST_CHARS.filter((item) => {
    const attempt = latestByChar.get(item);
    return Boolean(attempt && attempt.score && attempt.strokes.length > 0);
  }).length;
  const allComplete = completedCount === TEST_CHARS.length;

  function cancelPending(): void {
    sequenceRef.current += 1;
  }

  function clearWorkspace(): void {
    cancelPending();
    strokesRef.current = [];
    metaRef.current = null;
    setStrokes([]);
    setScore(EMPTY_SCORE);
    setGrading(false);
    setSaveState('idle');
    setPeek(false);
  }

  async function runScoring(
    targetStrokes: Stroke[],
    meta: AttemptMeta,
    targetFontId: string,
  ): Promise<void> {
    cancelPending();
    const sequence = sequenceRef.current;
    setGrading(true);
    setSaveState('saving');
    try {
      const nextScore = await computeScore(currentChar, targetFontId, targetStrokes);
      if (sequence !== sequenceRef.current) return;
      setScore(nextScore);
      setGrading(false);
      setSaveState('saved');
      meta.saved = true;
      const attempt: Attempt = {
        id: meta.id,
        char: currentChar,
        fontId: targetFontId,
        mode: 'dictation',
        strokes: targetStrokes,
        score: nextScore,
        lessonId: findLessonForChar(currentChar).id,
        source: 'match',
        sessionId,
        createdAt: meta.createdAt,
        updatedAt: Date.now(),
      };
      upsertAttempt(attempt);
    } catch (error) {
      if (sequence !== sequenceRef.current) return;
      console.error('[见字] 评分失败', error);
      setGrading(false);
      setSaveState('idle');
      notify('这一笔暂时没有算出来，请再写一次试试。', 'warning');
    }
  }

  function handleStrokeComplete(stroke: Stroke): void {
    const meta =
      metaRef.current ?? {
        id: createId('match-attempt'),
        createdAt: Date.now(),
        saved: false,
      };
    metaRef.current = meta;
    const nextStrokes = [...strokesRef.current, stroke];
    strokesRef.current = nextStrokes;
    setStrokes(nextStrokes);
    void runScoring(nextStrokes, meta, prefs.fontId);
  }

  function handleUndo(): void {
    if (strokesRef.current.length === 0 || computing) return;
    const meta = metaRef.current;
    const nextStrokes = strokesRef.current.slice(0, -1);
    strokesRef.current = nextStrokes;
    setStrokes(nextStrokes);
    if (!meta) return;
    if (nextStrokes.length === 0) {
      cancelPending();
      setGrading(false);
      setSaveState('idle');
      setScore(EMPTY_SCORE);
      if (meta.saved) removeAttempt(meta.id);
      metaRef.current = null;
      return;
    }
    void runScoring(nextStrokes, meta, prefs.fontId);
  }

  function handleRewrite(): void {
    if (computing) return;
    if (strokesRef.current.length === 0 && !metaRef.current) return;
    clearWorkspace();
    notify('已另起一张，刚才的笔迹留在足迹里。', 'default');
  }

  function selectChar(nextChar: string): void {
    if (computing || nextChar === currentChar) return;
    clearWorkspace();
    setCurrentChar(nextChar);
  }

  function goToNextIncomplete(): void {
    if (computing) return;
    const order = [...TEST_CHARS.slice(charIndex + 1), ...TEST_CHARS.slice(0, charIndex)];
    const next =
      order.find((item) => {
        const attempt = latestByChar.get(item);
        return !attempt?.score;
      }) ?? order[0];
    if (next && next !== currentChar) selectChar(next);
  }

  function resetTest(): void {
    if (computing) return;
    clearWorkspace();
    resetMatchSession();
    setCurrentChar(TEST_CHARS[0]);
    setView('write');
    setProgress(INITIAL_PROGRESS);
    setComputing(false);
    setWriting(false);
    notify('已开始新的一轮测字，上一轮的结果仍保存在本机。', 'default');
  }

  function handleBrushChange(brush: BrushId): void {
    updatePrefs({ brush });
  }

  function handleBrushThicknessChange(brushThickness: number): void {
    updatePrefs({ brushThickness });
  }

  function applyPosition(next: SheetPosition): void {
    const clamped = clampSheetPosition(next);
    positionRef.current = clamped;
    setPosition(clamped);
  }

  function handleCellSizeChange(size: number): void {
    applyPosition({ ...positionRef.current, size });
    saveSheetPositions(MATCH_LAYOUT_KEY, [positionRef.current]);
  }

  function toggleWriting(): void {
    if (computing) return;
    if (!writing) {
      dragRef.current = null;
      setDragging(false);
    }
    setWriting((value) => !value);
  }

  function handleResetMatchLayout(): void {
    resetSheetLayout(MATCH_LAYOUT_KEY);
    dragRef.current = null;
    setDragging(false);
    positionRef.current = MATCH_DEFAULT_POSITION;
    setPosition(MATCH_DEFAULT_POSITION);
    notify('已恢复默认排版。', 'default');
  }

  function handleCellPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (writing || computing) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const paper = paperRef.current;
    if (!paper) return;
    const paperRect = paper.getBoundingClientRect();
    if (paperRect.width === 0 || paperRect.height === 0) return;
    const cellRect = event.currentTarget.getBoundingClientRect();
    dragRef.current = {
      mode: 'move',
      pointerId: event.pointerId,
      offsetX: event.clientX - (cellRect.left + cellRect.width / 2),
      offsetY: event.clientY - (cellRect.top + cellRect.height / 2),
      halfWidth: cellRect.width / 2,
      halfHeight: cellRect.height / 2,
    };
    setDragging(true);
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
  }

  function handleResizePointerDown(event: ReactPointerEvent<HTMLButtonElement>): void {
    if (writing || computing) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const paper = paperRef.current;
    if (!paper) return;
    const paperRect = paper.getBoundingClientRect();
    if (paperRect.width === 0 || paperRect.height === 0) return;
    const current = positionRef.current;
    event.stopPropagation();
    event.preventDefault();
    dragRef.current = {
      mode: 'resize',
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startSize: current.size,
      startCenterX: current.x,
      startCenterY: current.y,
    };
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
  }

  function handleResizeKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>): void {
    if (writing || computing) return;
    let delta = 0;
    if (
      event.key === 'ArrowRight' ||
      event.key === 'ArrowUp' ||
      event.key === '+' ||
      event.key === '='
    ) {
      delta = 2;
    } else if (
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowDown' ||
      event.key === '-' ||
      event.key === '_'
    ) {
      delta = -2;
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const current = positionRef.current;
    const size = Math.min(SHEET_CELL_MAX_PCT, Math.max(SHEET_CELL_MIN_PCT, current.size + delta));
    applyPosition({ ...current, size });
    saveSheetPositions(MATCH_LAYOUT_KEY, [positionRef.current]);
  }

  function handleCellPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || writing || drag.pointerId !== event.pointerId) return;
    const paper = paperRef.current;
    if (!paper) return;
    const paperRect = paper.getBoundingClientRect();
    if (paperRect.width === 0 || paperRect.height === 0) return;
    event.preventDefault();

    if (drag.mode === 'move') {
      const centerX = Math.min(
        paperRect.width - drag.halfWidth,
        Math.max(drag.halfWidth, event.clientX - paperRect.left - drag.offsetX),
      );
      const centerY = Math.min(
        paperRect.height - drag.halfHeight,
        Math.max(drag.halfHeight, event.clientY - paperRect.top - drag.offsetY),
      );
      applyPosition({
        x: (centerX / paperRect.width) * 100,
        y: (centerY / paperRect.height) * 100,
        size: positionRef.current.size,
      });
      return;
    }

    const deltaX = event.clientX - drag.startClientX;
    const deltaY = event.clientY - drag.startClientY;
    const deltaPx = (deltaX + deltaY) / 2;
    const nextSize = drag.startSize + (deltaPx / paperRect.width) * 100;
    const resized = clampSheetPosition({
      x: drag.startCenterX,
      y: drag.startCenterY,
      size: nextSize,
    });
    drag.startCenterX = resized.x;
    drag.startCenterY = resized.y;
    applyPosition(resized);
  }

  function handleCellPointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    saveSheetPositions(MATCH_LAYOUT_KEY, [positionRef.current]);
    dragRef.current = null;
    setDragging(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture was already lost.
    }
  }

  function handleCellPointerCancel(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    saveSheetPositions(MATCH_LAYOUT_KEY, [positionRef.current]);
    dragRef.current = null;
    setDragging(false);
  }

  async function beginCompare(): Promise<void> {
    if (!allComplete || computing || grading) return;
    const ordered = TEST_CHARS.map((item) => latestByChar.get(item)).filter(
      (attempt): attempt is Attempt => Boolean(attempt && attempt.score && attempt.strokes.length > 0),
    );
    if (ordered.length !== TEST_CHARS.length) {
      notify('还有字没有写完，写完十字后再来比对。', 'warning');
      return;
    }

    setComputing(true);
    setProgress(INITIAL_PROGRESS);
    try {
      const avgStructure =
        ordered.reduce((sum, attempt) => sum + (attempt.score?.structure ?? 0), 0) / ordered.length;
      const report = await buildMatchReport(
        {
          samples: ordered.map((attempt) => ({ char: attempt.char, strokes: attempt.strokes })),
          attempts: ordered,
          sessionId,
          avgStructure,
        },
        (done, total, fontName) => setProgress({ done, total, fontName }),
      );
      addReport(report);
      setView('result');
    } catch (error) {
      console.error('[见字] 字风比对失败', error);
      notify('比对没有完成，可能是浏览器不支持本地画布运算。请再试一次。', 'warning');
    } finally {
      setComputing(false);
    }
  }

  function chooseFont(fontId: string): void {
    updatePrefs({ fontId });
    const chosen = getFont(fontId);
    notify(`已把《${chosen.name}》设为范字。`, 'success');
    window.location.hash = '#/sheet';
  }

  if (view === 'result' && activeReport) {
    return (
      <div className="match-page match-page--result page-enter" data-testid="match-page">
        <MatchResult
          report={activeReport}
          currentFontId={prefs.fontId}
          onChooseFont={chooseFont}
          onRestart={resetTest}
        />
      </div>
    );
  }

  const progressPercent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="match-page page-enter" data-testid="match-page">
      <div className="match-layout">
        <aside className="test-panel" aria-label="测字帖">
          <div className="rubbing-panel__head">
            <div>
              <p className="eyebrow">字风测评</p>
              <h2>测字帖</h2>
            </div>
            <span className="rubbing-count">10 字</span>
          </div>
          <p className="test-panel__intro">
            十个小字，五种结构。凭记忆写，像你平时那样；不用刻意模仿范字。
          </p>

          <ol className="test-list">
            {TEST_SET.map((entry, index) => {
              const attempt = latestByChar.get(entry.char);
              const done = Boolean(attempt?.score && attempt.strokes.length > 0);
              const active = entry.char === currentChar;
              return (
                <li key={entry.char}>
                  <button
                    type="button"
                    className={`test-item${active ? ' is-active' : ''}${done ? ' is-done' : ''}`}
                    onClick={() => selectChar(entry.char)}
                    disabled={computing}
                    aria-current={active ? 'true' : undefined}
                    aria-label={`第 ${index + 1} 个测字「${entry.char}」，${entry.structure}`}
                  >
                    <span className="test-item__num">{String(index + 1).padStart(2, '0')}</span>
                    <span className="test-item__char">{entry.char}</span>
                    <span className="test-item__meta">
                      <strong>{entry.structure}</strong>
                      <small>{getStandardStrokeCount(entry.char)} 画</small>
                    </span>
                    <span className="test-item__state">
                      {done ? (
                        <span className="test-item__done">
                          <Icon name="check" size={13} />
                          {attempt?.score?.total ?? ''}
                        </span>
                      ) : (
                        <span className="test-item__dot" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="test-panel__foot">
            <div className="test-panel__progress-head">
              <span>本轮完成</span>
              <strong>{completedCount} / 10</strong>
            </div>
            <div className="test-progress" aria-hidden="true">
              <span style={{ width: `${completedCount * 10}%` }} />
            </div>
            <p>覆盖独体、左右、上下、全包围与半包围五种结构。</p>
          </div>
        </aside>

        <section className="studio-center" aria-label="测字书写区">
          <header className="studio-heading">
            <div>
              <p className="eyebrow">
                字风测评
                <span className="eyebrow-sep">/</span>
                第 {String(charIndex + 1).padStart(2, '0')} / 10 字
              </p>
              <h1>
                写一个「
                <span className="heading-char" style={{ fontFamily: `"${font.family}"` }}>
                  {currentChar}
                </span>
                」字
              </h1>
            </div>
            <div className="studio-heading__side">
              <div className="char-facts">
                <span className="char-fact">{character.structure}</span>
                <span className="char-fact">{getStandardStrokeCount(currentChar)} 画</span>
              </div>
              <div className="pager" role="group" aria-label="切换测字">
                <button
                  type="button"
                  className="pager__button"
                  onClick={() => selectChar(TEST_CHARS[(charIndex + TEST_CHARS.length - 1) % TEST_CHARS.length])}
                  disabled={computing}
                  aria-label="上一个测字"
                  title="上一个测字"
                >
                  <Icon name="arrow-left" size={15} />
                </button>
                <button
                  type="button"
                  className="pager__button"
                  onClick={() => selectChar(TEST_CHARS[(charIndex + 1) % TEST_CHARS.length])}
                  disabled={computing}
                  aria-label="下一个测字"
                  title="下一个测字"
                >
                  <Icon name="arrow-right" size={15} />
                </button>
              </div>
            </div>
          </header>

          <div className="board-card">
            <div className="board-toolbar">
              <div className="board-toolbar__left">
                <button
                  type="button"
                  className={`peek-button${peek ? ' is-active' : ''}`}
                  aria-pressed={peek}
                  onClick={() => setPeek((value) => !value)}
                  disabled={computing}
                  title="看一眼范字会把它的风格带进笔迹，建议尽量凭记忆写"
                >
                  <Icon name={peek ? 'eye-off' : 'eye'} size={15} />
                  {peek ? '收起范字' : '看一眼范字'}
                </button>
                <span className="toolbar-hint">
                  {writing ? '开写中 · 触碰米字格落笔' : '凭记忆写；拖动米字格可移动，拖右下角缩放'}
                </span>
              </div>
              <div className="board-toolbar__right">
                <button
                  type="button"
                  className={`sheet-start${writing ? ' is-writing' : ''}`}
                  data-testid="match-start"
                  aria-pressed={writing}
                  onClick={toggleWriting}
                  disabled={computing}
                  title={
                    writing
                      ? '暂时停笔；上下滑动页面不会碰到字帖'
                      : '开始书写；未开写时可拖动米字格或拖右下角缩放'
                  }
                >
                  <Icon name={writing ? 'lock' : 'quill'} size={15} />
                  {writing ? '停笔' : '开始书写'}
                </button>
                <span className="reference-note">参考 · {font.name}</span>
                <button
                  type="button"
                  className="board-action"
                  onClick={() => boardRef.current?.playStrokeOrder()}
                  disabled={computing}
                  title="看一遍标准笔顺"
                >
                  <Icon name="play" size={14} />
                  笔顺
                </button>
              </div>
            </div>

            <div className="match-workbench">
              <div className="board-stage">
              <div className="sheet-paper match-paper" ref={paperRef} data-testid="match-paper">
                <div
                  className={`sheet-cell match-cell is-active${
                    writing ? ' is-writing' : ' is-layout'
                  }${dragging ? ' is-dragging' : ''}`}
                  style={{
                    left: `${position.x}%`,
                    top: `${position.y}%`,
                    width: `${position.size}%`,
                  }}
                  data-testid="match-cell"
                  onPointerDown={handleCellPointerDown}
                  onPointerMove={handleCellPointerMove}
                  onPointerUp={handleCellPointerUp}
                  onPointerCancel={handleCellPointerCancel}
                >
                  <WritingBoard
                    ref={boardRef}
                    char={currentChar}
                    fontId={prefs.fontId}
                    brush={prefs.brush}
                    guideFitToCell
                    brushThickness={prefs.brushThickness}
                    mode={peek ? 'trace' : 'dictation'}
                    strokes={strokes}
                    guideVisible={peek}
                    interactive={writing}
                    disabled={computing}
                    onStrokeComplete={handleStrokeComplete}
                  />
                  {!writing && (
                    <button
                      type="button"
                      className="sheet-cell__resize"
                      data-testid="match-cell-resize"
                      aria-label="调整米字格的位置与大小"
                      title="拖动缩放；方向键可微调大小"
                      onPointerDown={handleResizePointerDown}
                      onKeyDown={handleResizeKeyDown}
                    />
                  )}
                </div>
              </div>
              <div className="board-inscription" aria-hidden="true">
                <span>以字为镜</span>
                <i>测</i>
              </div>
              </div>

              <div className="match-tools">
                <BrushShelf
                  brush={prefs.brush}
                  brushThickness={prefs.brushThickness}
                  canUndo={hasStrokes && !computing}
                  canRewrite={hasStrokes && !computing}
                  onBrushChange={handleBrushChange}
                  onUndo={handleUndo}
                  onRewrite={handleRewrite}
                  rewriteLabel="另起"
                />
                <WritingAdjustments
                  guideSize={position.size}
                  brush={prefs.brush}
                  brushThickness={prefs.brushThickness}
                  guideMode="cell"
                  onGuideSizeChange={handleCellSizeChange}
                  onBrushThicknessChange={handleBrushThicknessChange}
                />
                <div className="match-layout-tools">
                  <button
                    type="button"
                    className="text-button"
                    onClick={handleResetMatchLayout}
                    data-testid="match-reset-layout"
                  >
                    <Icon name="refresh" size={14} />
                    恢复默认排版
                  </button>
                  <span>米字格位置和大小保存在本机</span>
                </div>
              </div>
            </div>
          </div>

          <footer className="studio-foot">
            <p className="tip-line">
              <span className="tip-label">结构提示</span>
              <span>{character.tip}</span>
            </p>
            <div className="studio-foot__right">
              {hasStrokes && !allComplete && !computing && (
                <button type="button" className="text-button studio-foot__next" onClick={goToNextIncomplete}>
                  写下一个字
                  <Icon name="arrow-right" size={14} />
                </button>
              )}
              <p className={`save-line is-${saveState}`}>
                <span className="save-dot" aria-hidden="true" />
                {saveState === 'saving'
                  ? '正在看这一笔…'
                  : saveState === 'saved'
                    ? '已存于本机'
                    : '笔迹只留在这台设备'}
              </p>
            </div>
          </footer>
        </section>

        <aside className="match-side" aria-label="测字进度">
          <div className="test-progress-card">
            <div className="insight-panel__head">
              <div>
                <p className="eyebrow">本轮进度</p>
                <h2>十个字，一面镜子</h2>
              </div>
              <span className="mini-seal" aria-hidden="true">
                测
              </span>
            </div>

            <div className="test-dots" aria-hidden="true">
              {TEST_SET.map((entry) => {
                const attempt = latestByChar.get(entry.char);
                const done = Boolean(attempt?.score && attempt.strokes.length > 0);
                return (
                  <span
                    key={entry.char}
                    className={`test-dot${done ? ' is-done' : ''}${
                      entry.char === currentChar ? ' is-current' : ''
                    }`}
                  >
                    {entry.char}
                  </span>
                );
              })}
            </div>

            {hasStrokes ? (
              <div className="side-score">
                <ScoreRing total={score.total} active />
                <div>
                  <span className="side-score__level">{grading ? '正在评笔…' : score.level}</span>
                  {score.needsRewrite && (
                    <span
                      className="score-warning"
                      role="status"
                      title={score.rewriteReason}
                      data-testid="score-warning"
                    >
                      异常，建议重写
                    </span>
                  )}
                  <p>
                    结构 {score.structure} · 笔画 {score.completeness}
                    <br />
                    笔顺 {score.order} · 居中 {score.centering}
                  </p>
                </div>
              </div>
            ) : (
              <p className="side-score-empty">写完第一笔，这里会显示本字的规范分。</p>
            )}
          </div>

          <div className={`match-cta${computing ? ' is-computing' : ''}`}>
            <p className="eyebrow">字风比对</p>
            <h3>{computing ? '正在逐字比对…' : allComplete ? '十个字已经写齐。' : `还差 ${TEST_CHARS.length - completedCount} 个字`}</h3>
            <p>
              {computing
                ? `正在与《${progress.fontName || '十种字风'}》对照，已比对 ${progress.done} / ${progress.total} 组。`
                : '系统会把你写下的每个字，与十种字体的同字轮廓逐一比对。只有匹配度超过 50% 的字风才会被推荐。'}
            </p>
            {computing && (
              <div className="match-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}>
                <span style={{ width: `${progressPercent}%` }} />
              </div>
            )}
            <button
              type="button"
              className="primary-button primary-button--paper"
              onClick={() => void beginCompare()}
              disabled={!allComplete || computing || grading}
            >
              {computing ? '比对中…' : '与十种字风比对'}
              <Icon name={computing ? 'spark' : 'arrow-right'} size={16} />
            </button>
            {!allComplete && !computing && <small>每写完一个字，进度会自动更新。</small>}
            {allComplete && grading && !computing && <small>正在看这一笔，稍等片刻。</small>}
          </div>

          <button
            type="button"
            className="quiet-button"
            onClick={resetTest}
            disabled={computing || (sessionAttempts.length === 0 && !hasStrokes)}
          >
            重新开始这一轮
          </button>
        </aside>
      </div>
    </div>
  );
}
