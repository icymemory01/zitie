import { useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { MiniStrokePreview } from '../components/MiniStrokePreview';
import { ScoreChart } from '../components/ScoreChart';
import { useJianzi } from '../context/JianziContext';
import { useToast } from '../context/ToastContext';
import { getFont } from '../lib/fonts';
import {
  currentStreak,
  formatDateTimeShort,
  localDayKey,
  todayParts,
} from '../lib/format';
import { attemptNeedsRewrite } from '../lib/scoring/plausibility';
import { validateImportedBundle } from '../lib/storage';

const RECORDS_PAGE = 8;

export default function HistoryPage() {
  const {
    attempts,
    exportBundle,
    importBundle,
    clearLocalHistory,
  } = useJianzi();
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [visibleCount, setVisibleCount] = useState(RECORDS_PAGE);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const today = todayParts();

  const stats = useMemo(() => {
    const scored = attempts.filter((attempt) => attempt.score);
    const total = attempts.length;
    const average =
      scored.length === 0
        ? 0
        : Math.round(scored.reduce((sum, attempt) => sum + (attempt.score?.total ?? 0), 0) / scored.length);
    let best: { char: string; score: number } | null = null;
    for (const attempt of scored) {
      if (!best || (attempt.score?.total ?? 0) > best.score) {
        best = { char: attempt.char, score: attempt.score?.total ?? 0 };
      }
    }
    const days = new Set(attempts.map((attempt) => localDayKey(attempt.createdAt))).size;
    const chars = new Set(attempts.map((attempt) => attempt.char)).size;
    const streak = currentStreak(attempts.map((attempt) => attempt.createdAt));
    return { total, average, best, days, chars, streak, scoredCount: scored.length };
  }, [attempts]);

  const sortedRecords = useMemo(
    () => [...attempts].sort((a, b) => b.updatedAt - a.updatedAt),
    [attempts],
  );
  const visibleRecords = sortedRecords.slice(0, visibleCount);

  function handleExport(): void {
    const bundle = exportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const date = new Date();
    const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(
      date.getDate(),
    ).padStart(2, '0')}-${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}`;
    link.href = url;
    link.download = `jianzi-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify('备份已导出为 JSON 文件，可以带到另一台设备。', 'success');
  }

  async function handleImport(file: File): Promise<void> {
    setBusy(true);
    try {
      if (file.size > 8 * 1024 * 1024) {
        throw new Error('文件超过 8 MB，不像是见字的备份文件。');
      }
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const bundle = validateImportedBundle(parsed);
      await importBundle(bundle);
      setVisibleCount(RECORDS_PAGE);
      notify(`已导入 ${bundle.attempts.length} 条笔迹与 ${bundle.reports.length} 份测字结果。`, 'success');
    } catch (error) {
      const message =
        error instanceof SyntaxError
          ? '这个文件不是有效的 JSON。'
          : error instanceof Error
            ? error.message
            : '导入失败，请检查文件后重试。';
      notify(message, 'warning');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function confirmClear(): Promise<void> {
    setBusy(true);
    try {
      await clearLocalHistory();
      setConfirmingClear(false);
      setVisibleCount(RECORDS_PAGE);
      notify('本机练习与测字记录已清空，字体和笔种偏好仍然保留。', 'success');
    } catch {
      notify('清空时出了点问题，请稍后再试。', 'warning');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="history-page page-enter" data-testid="history-page">
      <header className="history-hero">
        <div className="history-hero__copy">
          <p className="eyebrow">足迹 · ARCHIVE</p>
          <h1>
            墨迹会留下，<em>进步也是。</em>
          </h1>
          <p>
            每一次落笔都只存在这台设备里。它们连成一条缓慢上升的线，也记下你写过的每一个字——不必和谁比较，只要看见自己的变化。
          </p>
          {attempts.length === 0 && (
            <a className="primary-button" href="#/sheet">
              去写第一字
              <Icon name="arrow-right" size={16} />
            </a>
          )}
        </div>
        <aside className="history-date" aria-label={`今天是 ${today.monthYear}${today.day}日 ${today.weekday}`}>
          <span className="history-date__label">今日</span>
          <strong>{today.day}</strong>
          <span className="history-date__month">{today.monthYear}</span>
          <span className="history-date__weekday">{today.weekday}</span>
        </aside>
      </header>

      <section className="history-stats" aria-label="练习概况">
        <article className="stat">
          <span className="stat__label">落笔</span>
          <div className="stat__value">
            {stats.total}
            <small>次</small>
          </div>
          <p>
            覆盖 {stats.chars} 个汉字，{stats.days} 天留下笔迹。
          </p>
        </article>
        <article className="stat">
          <span className="stat__label">平均分</span>
          <div className="stat__value">
            {stats.scoredCount > 0 ? stats.average : '—'}
            <small>规范分</small>
          </div>
          <p>基于 {stats.scoredCount} 次自动评分，不评艺术高低。</p>
        </article>
        <article className="stat">
          <span className="stat__label">最佳单字</span>
          <div className="stat__value">
            {stats.best ? stats.best.score : '—'}
            <small>{stats.best ? `「${stats.best.char}」` : '等待落笔'}</small>
          </div>
          <p>每一次重写，都会刷新自己的上限。</p>
        </article>
        <article className="stat">
          <span className="stat__label">连续习字</span>
          <div className="stat__value">
            {stats.streak}
            <small>天</small>
          </div>
          <p>{stats.streak > 0 ? '慢慢来，比一次写很多更重要。' : '今天写一个字，就算重新开始。'}</p>
        </article>
      </section>

      <div className="history-grid">
        <section className="history-chart-card">
          <header className="section-heading">
            <div>
              <p className="eyebrow">进步曲线</p>
              <h2>缓慢上升，就很好</h2>
            </div>
            <span className="section-note">最近 {Math.min(18, stats.scoredCount)} 次 · 规范总分</span>
          </header>
          {stats.scoredCount > 0 ? (
            <>
              <ScoreChart attempts={attempts} />
              <p className="chart-caption">纵轴是自动评分，不是书法的高低。起伏很正常，看趋势就好。</p>
            </>
          ) : (
            <div className="chart-empty">
              <span aria-hidden="true">未</span>
              <p>写下第一笔，这条线就会从今天开始生长。</p>
            </div>
          )}
        </section>

        <aside className="history-aside">
          <div className="data-card">
            <header>
              <div>
                <p className="eyebrow">留存与迁移</p>
                <h2>只属于你的本地档案</h2>
              </div>
              <span className="local-badge">
                <Icon name="lock" size={12} />
                仅本机
              </span>
            </header>
            <p>
              笔迹、测字结果与偏好都保存在浏览器本地（IndexedDB），没有账号，也不会上传。换设备时可以导出一份 JSON 备份再导入。
            </p>
            <div className="data-actions">
              <button type="button" className="outline-button" onClick={handleExport} disabled={busy}>
                <Icon name="download" size={15} />
                导出备份
              </button>
              <button
                type="button"
                className="outline-button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
              >
                <Icon name="upload" size={15} />
                导入备份
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="visually-hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleImport(file);
                }}
              />
            </div>

            {!confirmingClear ? (
              <button
                type="button"
                className="danger-link"
                onClick={() => setConfirmingClear(true)}
                disabled={busy || attempts.length === 0}
              >
                <Icon name="trash" size={14} />
                清空笔迹与测字记录
              </button>
            ) : (
              <div className="confirm-inline">
                <p>确定清空全部笔迹、测字结果与评分记录吗？这个动作不可撤销，字体和笔种偏好会保留。</p>
                <div>
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => void confirmClear()}
                    disabled={busy}
                  >
                    确认清空
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setConfirmingClear(false)}
                    disabled={busy}
                  >
                    先留着
                  </button>
                </div>
              </div>
            )}
            <div className="data-foot">
              <span>
                <Icon name="lock" size={12} />
                无网络请求
              </span>
              <span>IndexedDB · 可离线</span>
            </div>
          </div>
        </aside>
      </div>

      <section className="history-records">
        <header className="section-heading">
          <div>
            <p className="eyebrow">字迹档案</p>
            <h2>最近的笔迹</h2>
          </div>
          <span className="section-note">共 {attempts.length} 条</span>
        </header>

        {attempts.length === 0 ? (
          <div className="records-empty">
            <span className="records-empty__mark" aria-hidden="true">
              迹
            </span>
            <div>
              <h3>这里还很安静</h3>
              <p>写完第一个字，它会带着形状、分数和当天的建议，出现在这里。</p>
              <a className="text-button" href="#/sheet">
                去习字
                <Icon name="arrow-right" size={14} />
              </a>
            </div>
          </div>
        ) : (
          <>
            <ol className="record-grid">
              {visibleRecords.map((attempt) => {
                const score = attempt.score;
                const font = getFont(attempt.fontId);
                const unusual = Boolean(score && attemptNeedsRewrite(attempt));
                return (
                  <li key={attempt.id} className="record">
                    <MiniStrokePreview
                      strokes={attempt.strokes}
                      label={`${attempt.char} 的笔迹缩略图`}
                    />
                    <div className="record__main">
                      <div className="record__top">
                        <span className="record__char">{attempt.char}</span>
                        <div>
                          <strong>
                            {attempt.source === 'match' ? '测字' : '习字'} · {score?.level ?? '已落笔'}
                          </strong>
                          <small>
                            {formatDateTimeShort(attempt.updatedAt)} · {font.name} ·{' '}
                            {attempt.mode === 'trace' ? '描红' : '默写'}
                          </small>
                        </div>
                      </div>
                      <p className="record__tip">
                        {score?.tips[0]?.text ?? '这一笔已经保存在本机。'}
                      </p>
                    </div>
                    <div
                      className={`record__score${unusual ? ' is-anomaly' : ''}`}
                      aria-label={
                        score
                          ? `${unusual ? '异常，建议重写；' : ''}规范分 ${score.total} 分`
                          : '未评分'
                      }
                    >
                      <strong>{score?.total ?? '—'}</strong>
                      <small className="record__score-label">
                        {unusual && (
                          <span
                            className="record__anomaly"
                            role="img"
                            aria-label="异常，建议重写"
                            title="异常，建议重写"
                            data-testid="history-anomaly"
                          >
                            <Icon name="alert" size={14} strokeWidth={1.8} />
                          </span>
                        )}
                        规范分
                      </small>
                    </div>
                  </li>
                );
              })}
            </ol>
            {visibleCount < sortedRecords.length && (
              <button
                type="button"
                className="load-more"
                onClick={() => setVisibleCount((count) => count + RECORDS_PAGE)}
              >
                再看一些
                <Icon name="chevron-down" size={14} />
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
