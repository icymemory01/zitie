import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BrushShelf } from '../components/BrushShelf';
import {
  FinishPromptModal,
  SheetReportModal,
  SingleReportModal,
  type SheetReportUnit,
} from '../components/FinishModals';
import { FontPicker } from '../components/FontPicker';
import { Icon } from '../components/Icon';
import { ModeSwitch } from '../components/ModeSwitch';
import SheetCell, {
  type SheetCellHandle,
  type SheetCellStatus,
} from '../components/SheetCell';
import { WritingAdjustments } from '../components/WritingAdjustments';
import { useJianzi } from '../context/JianziContext';
import { useToast } from '../context/ToastContext';
import { assessUnit } from '../lib/assessment';
import { GUIDE_SIZE_DEFAULT } from '../lib/adjustments';
import { LESSONS } from '../lib/characters';
import { getFont } from '../lib/fonts';
import { getStandardStrokeCount } from '../lib/hanzi';
import { EMPTY_SCORE } from '../lib/scoring/score';
import {
  clearUsedChars,
  getRemainingChars,
  loadUsedChars,
  saveUsedChars,
} from '../lib/sheetSession';
import {
  clampSheetPosition,
  defaultSheetPositions,
  loadSheetPositions,
  quickSheetPositions,
  resetSheetLayout,
  saveSheetPositions,
  SHEET_CELL_MAX_PCT,
  SHEET_CELL_MIN_PCT,
  SHEET_CELL_WIDTH_PCT,
  type SheetPosition,
} from '../lib/sheetLayout';
import type { BrushId, PracticeMode } from '../lib/types';

type DragState =
  | {
      mode: 'move';
      index: number;
      positionIndex: number;
      pointerId: number;
      offsetX: number;
      offsetY: number;
      halfWidth: number;
      halfHeight: number;
    }
  | {
      mode: 'resize';
      index: number;
      positionIndex: number;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startSize: number;
      startCenterX: number;
      startCenterY: number;
    };

export default function SheetPage() {
  const { prefs, updatePrefs } = useJianzi();
  const { notify } = useToast();
  const lesson = LESSONS.find((item) => item.id === prefs.lessonId) ?? LESSONS[0];
  const font = getFont(prefs.fontId);
  const lessonChars = useMemo(
    () => lesson.characters.map((entry) => entry.char),
    [lesson],
  );
  const layoutKey = `lesson:${lesson.id}`;
  const [usedChars, setUsedChars] = useState<string[]>(() =>
    loadUsedChars(lesson.id, lessonChars),
  );
  const [pageChars, setPageChars] = useState<string[]>([]);
  const [pickedChars, setPickedChars] = useState<string[]>([]);
  const [positions, setPositions] = useState<SheetPosition[]>(
    () => loadSheetPositions(layoutKey, lessonChars.length) ?? defaultSheetPositions(lessonChars.length),
  );
  const positionsRef = useRef(positions);
  const [frameGuideSize, setFrameGuideSize] = useState(GUIDE_SIZE_DEFAULT);
  const [activeIndex, setActiveIndex] = useState(0);
  const [statuses, setStatuses] = useState<Record<number, SheetCellStatus>>({});
  const [writing, setWriting] = useState(false);
  const [finishPromptOpen, setFinishPromptOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [singleReportOpen, setSingleReportOpen] = useState(false);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Array<SheetCellHandle | null>>([]);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    const loaded =
      loadSheetPositions(layoutKey, lessonChars.length) ??
      defaultSheetPositions(lessonChars.length);
    positionsRef.current = loaded;
    setPositions(loaded);
    setFrameGuideSize(GUIDE_SIZE_DEFAULT);
    setUsedChars(loadUsedChars(lesson.id, lessonChars));
    setPageChars([]);
    setPickedChars([]);
    setActiveIndex(0);
    setStatuses({});
    setWriting(false);
    setFinishPromptOpen(false);
    setReportOpen(false);
    setSingleReportOpen(false);
    dragRef.current = null;
    setDraggingIndex(null);
  }, [layoutKey, lesson.id, lessonChars]);

  const handleStatus = useCallback((index: number, status: SheetCellStatus) => {
    setStatuses((current) => {
      const previous = current[index];
      if (
        previous &&
        previous.hasStrokes === status.hasStrokes &&
        previous.score === status.score &&
        previous.grading === status.grading &&
        previous.strokeCount === status.strokeCount &&
        previous.needsRewrite === status.needsRewrite &&
        previous.result === status.result
      ) {
        return current;
      }
      return { ...current, [index]: status };
    });
  }, []);

  const remainingChars = useMemo(
    () => getRemainingChars(lessonChars, usedChars),
    [lessonChars, usedChars],
  );
  const pageItems = useMemo(
    () =>
      pageChars
        .map((char) => ({
          char,
          lessonIndex: lessonChars.indexOf(char),
          entry: lesson.characters.find((item) => item.char === char),
        }))
        .filter((item) => item.lessonIndex >= 0),
    [lesson.characters, lessonChars, pageChars],
  );
  const activeStatus = statuses[activeIndex];
  const canUndo = Boolean(activeStatus?.hasStrokes);
  const activeNeedsRewrite = Boolean(activeStatus?.needsRewrite);
  const activeChar = pageItems[activeIndex]?.char ?? '';
  const activeScoreText =
    activeStatus?.score !== null && activeStatus?.score !== undefined
      ? `${activeStatus.score} 分`
      : activeStatus?.grading
        ? '评分中…'
        : '待落笔';

  const sheetReportUnits: SheetReportUnit[] = pageItems.map((item, index) => {
    const status = statuses[index];
    return {
      char: item.char,
      baseScore: status?.score ?? null,
      shapeCompleteness: status?.result.shapeCompleteness ?? 0,
      started: Boolean(status?.hasStrokes),
      needsRewrite: status?.needsRewrite,
    };
  });
  const sheetAssessments = sheetReportUnits.map((unit) =>
    assessUnit({
      baseScore: unit.baseScore,
      shapeCompleteness: unit.shapeCompleteness,
      hasStrokes: unit.started,
    }),
  );
  const incompleteCellCount = sheetAssessments.filter((unit) => !unit.complete).length;
  const anyCellGrading = sheetAssessments.some(
    (_, index) => Boolean(statuses[index]?.grading),
  );
  const hasSheetStrokes = sheetAssessments.some((unit) => unit.started);
  const canConfirmSheet = pageItems.length > 0 && hasSheetStrokes && !anyCellGrading;
  const allUsed = remainingChars.length === 0;
  const pageActive = pageItems.length > 0;
  const singleCellStatus = pageItems.length === 1 ? statuses[0] : undefined;
  const singleCellChar = pageItems.length === 1 ? pageItems[0].char : '';

  function handleFrameGuideChange(nextGuideSize: number): void {
    if (frameGuideSize <= 0) return;
    if (pageItems.length > 0) {
      const ratio = nextGuideSize / frameGuideSize;
      const pageIndexes = new Set(pageItems.map((item) => item.lessonIndex));
      const next = positionsRef.current.map((position, index) =>
        pageIndexes.has(index)
          ? clampSheetPosition({ ...position, size: position.size * ratio })
          : position,
      );
      positionsRef.current = next;
      setPositions(next);
      saveSheetPositions(layoutKey, next);
    }
    setFrameGuideSize(nextGuideSize);
  }

  function handleBrushThicknessChange(brushThickness: number): void {
    updatePrefs({ brushThickness });
  }

  function handleBrushChange(brush: BrushId): void {
    updatePrefs({ brush });
  }

  function handleModeChange(mode: PracticeMode): void {
    updatePrefs({ mode });
  }

  function openFinalReport(): void {
    setFinishPromptOpen(false);
    setWriting(false);
    if (pageItems.length === 1 && statuses[0]?.result) {
      setSingleReportOpen(true);
      return;
    }
    setReportOpen(true);
  }

  function finishCurrentPage(): void {
    if (pageChars.length === 0) return;
    const selected = new Set(pageChars);
    const nextUsed = lessonChars.filter(
      (char) => usedChars.includes(char) || selected.has(char),
    );
    setUsedChars(nextUsed);
    saveUsedChars(lesson.id, nextUsed);
    setPageChars([]);
    setPickedChars([]);
    setStatuses({});
    setActiveIndex(0);
    setWriting(false);
    setFinishPromptOpen(false);
    setReportOpen(false);
    setSingleReportOpen(false);
    setFrameGuideSize(GUIDE_SIZE_DEFAULT);
    dragRef.current = null;
    setDraggingIndex(null);
    if (nextUsed.length >= lessonChars.length) {
      notify('这一课的字都选完了。', 'success');
    } else {
      notify(`本页已结束，还剩 ${lessonChars.length - nextUsed.length} 个字。`, 'default');
    }
  }

  function handleSheetConfirm(): void {
    if (!canConfirmSheet) return;
    if (incompleteCellCount > 0) {
      setFinishPromptOpen(true);
      return;
    }
    openFinalReport();
  }

  function handleSheetPromptContinue(): void {
    setFinishPromptOpen(false);
    setWriting(true);
  }

  function handleSheetPromptFinish(): void {
    openFinalReport();
  }

  function handleLessonChange(nextLessonId: string): void {
    if (pageActive || nextLessonId === lesson.id) return;
    updatePrefs({ lessonId: nextLessonId });
  }

  function handleFontSelect(fontId: string): void {
    updatePrefs({ fontId });
  }

  function handleTogglePick(char: string): void {
    setPickedChars((current) => {
      const next = current.includes(char)
        ? current.filter((item) => item !== char)
        : [...current, char];
      return lessonChars.filter((item) => next.includes(item));
    });
  }

  function handlePickAll(): void {
    setPickedChars(remainingChars);
  }

  function handleClearPicked(): void {
    setPickedChars([]);
  }

  function handleStartPage(): void {
    if (pickedChars.length === 0) return;
    setPageChars(pickedChars);
    setPickedChars([]);
    setStatuses({});
    setActiveIndex(0);
    setWriting(false);
    setFinishPromptOpen(false);
    setReportOpen(false);
    setSingleReportOpen(false);
    setFrameGuideSize(GUIDE_SIZE_DEFAULT);
    dragRef.current = null;
    setDraggingIndex(null);
    cellRefs.current = [];
  }

  function handleReselectPage(): void {
    if (!pageActive || writing || hasSheetStrokes) return;
    setPageChars([]);
    setStatuses({});
    setActiveIndex(0);
    setFrameGuideSize(GUIDE_SIZE_DEFAULT);
    dragRef.current = null;
    setDraggingIndex(null);
  }

  function handleResetLessonProgress(): void {
    clearUsedChars(lesson.id);
    setUsedChars([]);
    setPageChars([]);
    setPickedChars([]);
    setStatuses({});
    setActiveIndex(0);
    setWriting(false);
    setFinishPromptOpen(false);
    setReportOpen(false);
    setSingleReportOpen(false);
    setFrameGuideSize(GUIDE_SIZE_DEFAULT);
    dragRef.current = null;
    setDraggingIndex(null);
    notify('本课的选页进度已重置。', 'default');
  }

  function handleUndo(): void {
    cellRefs.current[activeIndex]?.undo();
  }

  function handleRewrite(): void {
    cellRefs.current[activeIndex]?.rewrite();
  }

  function handleResetLayout(): void {
    resetSheetLayout(layoutKey);
    const next = defaultSheetPositions(lessonChars.length);
    positionsRef.current = next;
    setPositions(next);
    setFrameGuideSize(GUIDE_SIZE_DEFAULT);
    notify('已恢复默认排版。', 'default');
  }

  function handleQuickLayout(): void {
    if (!pageActive || writing) return;
    const pageIndexes = pageItems.map((item) => item.lessonIndex);
    const sizes = pageIndexes
      .map((index) => positionsRef.current[index]?.size)
      .filter((size): size is number => typeof size === 'number' && Number.isFinite(size));
    const preferredSize = sizes.length
      ? sizes.reduce((sum, size) => sum + size, 0) / sizes.length
      : SHEET_CELL_WIDTH_PCT;
    const quick = quickSheetPositions(pageItems.length, preferredSize);
    const byLessonIndex = new Map(pageIndexes.map((index, slot) => [index, quick[slot]]));
    const next = positionsRef.current.map(
      (position, index) => byLessonIndex.get(index) ?? position,
    );
    positionsRef.current = next;
    setPositions(next);
    saveSheetPositions(layoutKey, next);
    dragRef.current = null;
    setDraggingIndex(null);
    notify(`已快速排版本页 ${pageItems.length} 个字格。`, 'default');
  }

  function handleCellPointerDown(event: ReactPointerEvent<HTMLDivElement>, index: number): void {
    if (writing) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const item = pageItems[index];
    if (!item) return;
    const sheet = sheetRef.current;
    if (!sheet) return;
    const sheetRect = sheet.getBoundingClientRect();
    const cellRect = event.currentTarget.getBoundingClientRect();
    if (sheetRect.width === 0 || sheetRect.height === 0) return;
    dragRef.current = {
      mode: 'move',
      index,
      positionIndex: item.lessonIndex,
      pointerId: event.pointerId,
      offsetX: event.clientX - (cellRect.left + cellRect.width / 2),
      offsetY: event.clientY - (cellRect.top + cellRect.height / 2),
      halfWidth: cellRect.width / 2,
      halfHeight: cellRect.height / 2,
    };
    setActiveIndex(index);
    setDraggingIndex(index);
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
  }

  function resizeCell(positionIndex: number, nextSize: number): void {
    const current = positionsRef.current[positionIndex];
    if (!current) return;
    const size = Math.min(SHEET_CELL_MAX_PCT, Math.max(SHEET_CELL_MIN_PCT, nextSize));
    if (size === current.size) return;
    const next = positionsRef.current.map((position, index) =>
      index === positionIndex
        ? clampSheetPosition({ x: position.x, y: position.y, size })
        : position,
    );
    positionsRef.current = next;
    setPositions(next);
  }

  function handleResizePointerDown(
    event: ReactPointerEvent<HTMLButtonElement>,
    index: number,
  ): void {
    if (writing) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const item = pageItems[index];
    if (!item) return;
    const sheet = sheetRef.current;
    const position = positionsRef.current[item.lessonIndex];
    if (!sheet || !position) return;
    const sheetRect = sheet.getBoundingClientRect();
    if (sheetRect.width === 0 || sheetRect.height === 0) return;
    event.stopPropagation();
    event.preventDefault();
    dragRef.current = {
      mode: 'resize',
      index,
      positionIndex: item.lessonIndex,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startSize: position.size,
      startCenterX: position.x,
      startCenterY: position.y,
    };
    setActiveIndex(index);
    setDraggingIndex(index);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
  }

  function handleResizeKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void {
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
    const item = pageItems[index];
    if (!item) return;
    const current = positionsRef.current[item.lessonIndex];
    if (!current) return;
    resizeCell(item.lessonIndex, current.size + delta);
    saveSheetPositions(layoutKey, positionsRef.current);
    setActiveIndex(index);
  }

  function handleCellPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || writing || drag.pointerId !== event.pointerId) return;
    const sheet = sheetRef.current;
    if (!sheet) return;
    const sheetRect = sheet.getBoundingClientRect();
    if (sheetRect.width === 0 || sheetRect.height === 0) return;
    event.preventDefault();

    if (drag.mode === 'move') {
      const current = positionsRef.current[drag.positionIndex];
      if (!current) return;
      const centerX = Math.min(
        sheetRect.width - drag.halfWidth,
        Math.max(drag.halfWidth, event.clientX - sheetRect.left - drag.offsetX),
      );
      const centerY = Math.min(
        sheetRect.height - drag.halfHeight,
        Math.max(drag.halfHeight, event.clientY - sheetRect.top - drag.offsetY),
      );
      const next = positionsRef.current.map((position, index) =>
        index === drag.positionIndex
          ? clampSheetPosition({
              x: (centerX / sheetRect.width) * 100,
              y: (centerY / sheetRect.height) * 100,
              size: current.size,
            })
          : position,
      );
      positionsRef.current = next;
      setPositions(next);
      return;
    }

    // Resize keeps the cell's centre stable while using the diagonal distance
    // of the pressed corner as the new side length. The result is clamped to
    // the sheet bounds so a grown cell cannot disappear off an edge.
    const deltaX = event.clientX - drag.startClientX;
    const deltaY = event.clientY - drag.startClientY;
    const deltaPx = (deltaX + deltaY) / 2;
    const nextSize = drag.startSize + (deltaPx / sheetRect.width) * 100;
    const resized = clampSheetPosition({
      x: drag.startCenterX,
      y: drag.startCenterY,
      size: nextSize,
    });
    drag.startCenterX = resized.x;
    drag.startCenterY = resized.y;
    const next = positionsRef.current.map((position, index) =>
      index === drag.positionIndex ? resized : position,
    );
    positionsRef.current = next;
    setPositions(next);
  }

  function handleCellPointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    saveSheetPositions(layoutKey, positionsRef.current);
    dragRef.current = null;
    setDraggingIndex(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture was already lost.
    }
  }

  function handleCellPointerCancel(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    saveSheetPositions(layoutKey, positionsRef.current);
    dragRef.current = null;
    setDraggingIndex(null);
  }

  return (
    <div className="sheet-page page-enter" data-testid="sheet-page">
      <header className="sheet-heading">
        <div className="sheet-heading__copy">
          <p className="eyebrow">习字 · 页练习</p>
          <h1>
            一页多格，<em>选着写</em>
          </h1>
          <p className="sheet-heading__lead">
            {pageActive
              ? `本页选了 ${pageItems.length} 个字，本课还剩 ${remainingChars.length} 个未排（含本页）；写完点确定，再选下一批。`
              : allUsed
                ? `这一课的 ${lessonChars.length} 个字都排过页了；可以重新开始这一课，或换一课继续。`
                : `从这一课还剩的 ${remainingChars.length} 个字里，选 1–${remainingChars.length} 个字组成这一页；写完点确定，再选剩下的。`}
          </p>
        </div>
        <div className="sheet-heading__side">
          <label className="sheet-lesson-select">
            <span>字帖</span>
            <select
              value={lesson.id}
              disabled={pageActive}
              title={pageActive ? '写完本页后再换字帖' : '选择字帖'}
              onChange={(event) => handleLessonChange(event.target.value)}
            >
              {LESSONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.ordinal} · {item.title}
                </option>
              ))}
            </select>
          </label>
          <FontPicker
            fontId={prefs.fontId}
            onSelect={handleFontSelect}
            disabled={pageActive}
          />
        </div>
      </header>

      {pageActive ? (
        <>
          <div className="sheet-toolbar">
            <div className="sheet-toolbar__state">
              <span className={`sheet-state${writing ? ' is-writing' : ''}`}>
                {writing ? '开写中 · 触碰田字格落笔' : '未开写 · 拖动格子或拖右下角缩放'}
              </span>
              <span className="sheet-progress" data-testid="sheet-progress">
                本课已排 {usedChars.length}/{lessonChars.length} · 本页 {pageItems.length} 字
              </span>
              {!writing && !hasSheetStrokes && (
                <button
                  type="button"
                  className="sheet-reselect"
                  onClick={handleReselectPage}
                  title="不记录本页进度，重新选择这一页的字"
                >
                  重选本页
                </button>
              )}
              {!writing && (
                <button
                  type="button"
                  className="sheet-reselect"
                  data-testid="sheet-quick-layout"
                  onClick={handleQuickLayout}
                  title="把本页字格按居中网格快速排好，未选字格不动"
                >
                  快速排版
                </button>
              )}
          <span className={`sheet-current${activeNeedsRewrite ? ' is-warning' : ''}`}>
            当前格 · {activeChar} · {activeScoreText}
            {activeNeedsRewrite && (
              <>
                {' · '}
                <span
                  className="sheet-current__warning"
                  title={activeStatus?.rewriteReason}
                  data-testid="score-warning"
                >
                  异常，建议重写
                </span>
              </>
            )}
          </span>
        </div>
        <div className="sheet-toolbar__actions">
          <button
            type="button"
            className={`tool-button tool-button--undo${canUndo ? ' is-ready' : ''}`}
            onClick={handleUndo}
            disabled={!canUndo}
            title="撤销当前格子的上一笔"
            aria-label="撤销当前格子的上一笔"
          >
            <span className="tool-button__icon" aria-hidden="true">
              <Icon name="undo" size={16} />
            </span>
            <span>撤销</span>
          </button>
          <button
            type="button"
            className={`tool-button tool-button--rewrite${canUndo ? ' is-ready' : ''}`}
            onClick={handleRewrite}
            disabled={!canUndo}
            title="清空当前格子，重新开始"
            aria-label="重写当前格子"
          >
            <span className="tool-button__icon" aria-hidden="true">
              <Icon name="refresh" size={14} />
            </span>
            <span>重写本格</span>
          </button>
          <button
            type="button"
            className={`sheet-start${writing ? ' is-writing' : ''}`}
            data-testid="sheet-start"
            aria-pressed={writing}
            onClick={() => setWriting((value) => !value)}
          >
            <Icon name={writing ? 'lock' : 'quill'} size={15} />
            {writing ? '停笔' : '开始书写'}
          </button>
          <button
            type="button"
            className="sheet-confirm"
            data-testid="sheet-confirm"
            onClick={handleSheetConfirm}
            disabled={!canConfirmSheet}
            title="写完这一页，查看最终分析"
          >
            <Icon name="check" size={15} />
            确定
          </button>
        </div>
      </div>

      <div className="sheet-stage">
        <div className="sheet-paper" ref={sheetRef} data-testid="sheet-paper">
          {pageItems.map((item, index) => {
            const char = item.char;
            const position = positions[item.lessonIndex] ?? {
              x: 50,
              y: 50,
              size: SHEET_CELL_WIDTH_PCT,
            };
            return (
              <div
                key={`${lesson.id}-${item.char}`}
                className={`sheet-cell${activeIndex === index ? ' is-active' : ''}${
                  writing ? ' is-writing' : ' is-layout'
                }${draggingIndex === index ? ' is-dragging' : ''}`}
                style={{
                  left: `${position.x}%`,
                  top: `${position.y}%`,
                  width: `${position.size}%`,
                }}
                data-testid="sheet-cell"
                onPointerDownCapture={() => setActiveIndex(index)}
                onPointerDown={(event) => handleCellPointerDown(event, index)}
                onPointerMove={handleCellPointerMove}
                onPointerUp={handleCellPointerUp}
                onPointerCancel={handleCellPointerCancel}
              >
                <SheetCell
                  ref={(handle) => {
                    cellRefs.current[index] = handle;
                  }}
                  index={index}
                  char={item.char}
                  lessonId={lesson.id}
                  fontId={prefs.fontId}
                  brush={prefs.brush}
                  brushThickness={prefs.brushThickness}
                  mode={prefs.mode}
                  guideVisible={prefs.mode === 'trace'}
                  started={writing}
                  onStatus={handleStatus}
                />
                {!writing && (
                  <button
                    type="button"
                    className="sheet-cell__resize"
                    data-testid="sheet-cell-resize"
                    aria-label={`调整「${char}」格子的位置与大小`}
                    title="拖动缩放；方向键可微调大小"
                    onPointerDown={(event) => handleResizePointerDown(event, index)}
                    onKeyDown={(event) => handleResizeKeyDown(event, index)}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
        </>
      ) : allUsed ? (
        <section className="sheet-picker sheet-picker--done" data-testid="sheet-complete">
          <div>
            <p className="eyebrow">本课完成</p>
            <h2>这一课的{lessonChars.length}个字都排过了</h2>
            <p>
              「{lesson.title}」这一课的字已经逐页选完。可以重新开始这一课，或换一课继续。
            </p>
          </div>
          <div className="sheet-picker__actions">
            <button
              type="button"
              className="sheet-picker__start"
              onClick={handleResetLessonProgress}
            >
              <Icon name="refresh" size={15} />
              重新开始这一课
            </button>
            <a className="text-button" href="#/history">
              去足迹看看
              <Icon name="arrow-right" size={14} />
            </a>
          </div>
        </section>
      ) : (
        <section className="sheet-picker" data-testid="sheet-picker">
          <header className="sheet-picker__head">
            <p className="eyebrow">本页选字</p>
            <h2>这一页写哪几个字？</h2>
            <p>
              这一课已排 {usedChars.length} / {lessonChars.length} 字，还剩 {remainingChars.length}{' '}
              字；本页至少选 1 个，最多可选 {remainingChars.length} 个。
            </p>
          </header>
          <div className="sheet-picker__grid" role="group" aria-label="选择本页要写的字">
            {remainingChars.map((char) => {
              const entry = lesson.characters.find((item) => item.char === char);
              const selected = pickedChars.includes(char);
              return (
                <button
                  key={char}
                  type="button"
                  className={`sheet-pick${selected ? ' is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => handleTogglePick(char)}
                >
                  <span
                    className="sheet-pick__glyph"
                    style={{ fontFamily: `"${font.family}"` }}
                    aria-hidden="true"
                  >
                    {char}
                  </span>
                  <span className="sheet-pick__meta">
                    {entry?.structure ?? '—'} · {getStandardStrokeCount(char)} 画
                  </span>
                  {selected && (
                    <span className="sheet-pick__check" aria-hidden="true">
                      <Icon name="check" size={14} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="sheet-picker__actions">
            <button type="button" className="text-button" onClick={handlePickAll}>
              全选剩余
            </button>
            <button
              type="button"
              className="text-button"
              onClick={handleClearPicked}
              disabled={pickedChars.length === 0}
            >
              清空
            </button>
            <span className="sheet-picker__count">本页已选 {pickedChars.length} 字</span>
            <button
              type="button"
              className="sheet-picker__start"
              onClick={handleStartPage}
              disabled={pickedChars.length === 0}
            >
              <Icon name="quill" size={15} />
              写这一页
            </button>
          </div>
          {usedChars.length > 0 && (
            <button
              type="button"
              className="text-button sheet-picker__reset"
              onClick={handleResetLessonProgress}
            >
              <Icon name="refresh" size={14} />
              重新开始这一课
            </button>
          )}
        </section>
      )}

      <details className="sheet-config">
        <summary>笔、范字与字框设置</summary>
        <div className="sheet-config__body">
          <ModeSwitch mode={prefs.mode} onChange={handleModeChange} />
          <BrushShelf
            brush={prefs.brush}
            brushThickness={prefs.brushThickness}
            canUndo={canUndo}
            canRewrite={canUndo}
            onBrushChange={handleBrushChange}
            onUndo={handleUndo}
            onRewrite={handleRewrite}
            showTools={false}
          />
          <WritingAdjustments
            guideSize={frameGuideSize}
            brush={prefs.brush}
            brushThickness={prefs.brushThickness}
            guideMode="frame"
            guideDisabled={!pageActive}
            onGuideSizeChange={handleFrameGuideChange}
            onBrushThicknessChange={handleBrushThicknessChange}
          />
          <button type="button" className="text-button" onClick={handleResetLayout}>
            <Icon name="refresh" size={14} />
            恢复默认排版
          </button>
        </div>
      </details>

      <FinishPromptModal
        open={finishPromptOpen}
        title="这一页的字形还没写完整"
        message={`这一页还有 ${incompleteCellCount} 格字形未写完整。现在结束，就按已有笔迹评分：未写的格子不计入总分，未完整的格子按字形完整度折算。`}
        onContinue={handleSheetPromptContinue}
        onFinish={handleSheetPromptFinish}
      />
      <SheetReportModal
        open={reportOpen}
        onClose={finishCurrentPage}
        units={sheetReportUnits}
        fontId={prefs.fontId}
      />
      <SingleReportModal
        open={singleReportOpen}
        onClose={finishCurrentPage}
        char={singleCellChar}
        fontId={prefs.fontId}
        score={singleCellStatus?.result ?? EMPTY_SCORE}
        strokeCount={singleCellStatus?.strokeCount ?? 0}
      />
    </div>
  );
}
