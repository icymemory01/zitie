import { getFont } from '../lib/fonts';
import { formatMonthDay } from '../lib/format';
import { MATCH_THRESHOLD, qualifiedMatches } from '../lib/scoring/matching';
import type { MatchReport } from '../lib/types';
import { Icon } from './Icon';

interface MatchResultProps {
  report: MatchReport;
  currentFontId: string;
  onChooseFont: (fontId: string) => void;
  onRestart: () => void;
}

export function MatchResult({ report, currentFontId, onChooseFont, onRestart }: MatchResultProps) {
  const qualified = qualifiedMatches(report.matches);
  const top = qualified[0] ?? null;
  const others = qualified.slice(1);
  const belowThreshold = report.matches.length - qualified.length;
  const highest = report.matches[0]?.similarity ?? 0;
  const topFont = top ? getFont(top.fontId) : null;

  if (!top || !topFont) {
    return (
      <article className="match-result page-enter" data-testid="match-result">
        <header className="result-hero result-hero--quiet">
          <p className="eyebrow">字风测评 · {formatMonthDay(report.createdAt)}</p>
          <h1>
            你的笔意，<em>还在成形。</em>
          </h1>
          <p className="result-hero__lede">
            这一轮没有字体越过 {MATCH_THRESHOLD}% 的推荐门槛。这不说明字不好，只说明这十个字里，笔形还没有稳定地靠近某一种字风。
            再写一轮，或者先回字帖练几个字，过一阵再来看看。
          </p>
        </header>

        <div className="no-match-grid">
          <div className="no-match-number">
            <span>本轮最高笔形匹配度</span>
            <strong>
              {Math.round(highest)}
              <small>%</small>
            </strong>
            <p>离 {MATCH_THRESHOLD}% 的推荐门槛还差一点。匹配度是笔形相近的参考，不是书法评价。</p>
          </div>
          <div className="no-match-structure">
            <div>
              <span>本轮结构均分</span>
              <strong>{report.avgStructure}</strong>
              <small>/ 100</small>
            </div>
            <p>规范度与字风是两把不同的尺。即使还没有找到相近的字体，也可以先把结构写稳。</p>
          </div>
        </div>

        <div className="result-actions result-actions--center">
          <button type="button" className="primary-button" onClick={onRestart}>
            再测一轮
            <Icon name="arrow-right" size={16} />
          </button>
          <a className="text-button" href="#/sheet">
            回字帖练字
            <Icon name="arrow-right" size={14} />
          </a>
        </div>
      </article>
    );
  }

  return (
    <article className="match-result page-enter" data-testid="match-result">
      <header className="result-hero">
        <p className="eyebrow">字风测评 · {formatMonthDay(report.createdAt)}</p>
        <h1>
          你的笔意，<em>近于{topFont.name}。</em>
        </h1>
        <p className="result-hero__lede">
          在十种开源字风里，它与你写下的十个字最相像。点开下方任何一款，都能把它带回字帖，成为下一张字帖的范字。
        </p>
      </header>

      <div className="result-grid">
        <section className="result-summary" aria-label="测评摘要">
          <div className="result-score">
            <div className="result-score__label">
              <span>最接近的字风</span>
              <strong>{topFont.name}</strong>
              <small>{topFont.category} · {topFont.enName}</small>
            </div>
            <div className="result-percent" aria-label={`笔形匹配度 ${Math.round(top.similarity)}%`}>
              {Math.round(top.similarity)}
              <small>%</small>
            </div>
          </div>

          <div className="structure-caveat">
            <div className="structure-caveat__score">
              <span>本轮结构均分</span>
              <strong>{report.avgStructure}</strong>
              <small>/ 100</small>
            </div>
            <p>
              像某种字体，不等于已经写得规范。结构分管的是字形是否稳、笔画是否到位；匹配度只说明你的用笔习惯更靠近哪一种风格。
            </p>
          </div>

          <div className="result-actions">
            <button type="button" className="primary-button" onClick={() => onChooseFont(topFont.id)}>
              {currentFontId === topFont.id ? '继续用它练' : '选它练'}
              <Icon name="arrow-right" size={16} />
            </button>
            <button type="button" className="text-button" onClick={onRestart}>
              重新测字
            </button>
          </div>
        </section>

        <aside className="result-specimen" aria-label={`${topFont.name} 字样`}>
          <span className="result-specimen__tag">TOP MATCH · {topFont.category}</span>
          <span
            className="result-specimen__glyph"
            style={{ fontFamily: `"${topFont.family}"` }}
            aria-hidden="true"
          >
            {topFont.previewChar}
          </span>
          <span
            className="result-specimen__phrase"
            style={{ fontFamily: `"${topFont.family}"` }}
            aria-hidden="true"
          >
            {topFont.specimen}
          </span>
          <p>{topFont.description}</p>
          <span className="result-specimen__seal" aria-hidden="true">
            见字
          </span>
        </aside>
      </div>

      {others.length > 0 && (
        <section className="other-matches" aria-label="其他相近的字风">
          <header className="section-heading">
            <div>
              <p className="eyebrow">同路字风</p>
              <h2>还有一些字风，也在你身边</h2>
            </div>
            <span className="section-note">匹配度超过 {MATCH_THRESHOLD}% 才会列出</span>
          </header>
          <div className="match-cards">
            {others.map((match) => {
              const font = getFont(match.fontId);
              return (
                <article key={match.fontId} className="match-card">
                  <header className="match-card__head">
                    <span className="match-card__cat">{font.category}</span>
                    <strong>{Math.round(match.similarity)}%</strong>
                  </header>
                  <div
                    className="match-card__glyph"
                    style={{ fontFamily: `"${font.family}"` }}
                    aria-hidden="true"
                  >
                    {font.previewChar}
                  </div>
                  <h3>
                    {font.name}
                    <small>{font.traits.join(' · ')}</small>
                  </h3>
                  <p>{font.description}</p>
                  <div className="match-card__bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(0, Math.min(100, match.similarity))}%` }} />
                  </div>
                  <button
                    type="button"
                    className="match-card__button"
                    onClick={() => onChooseFont(font.id)}
                  >
                    选它练
                    <Icon name="arrow-right" size={15} />
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <footer className="result-foot">
        <p>
          <Icon name="spark" size={14} />
          本轮共 {report.testChars.length} 字
          {belowThreshold > 0
            ? `；另有 ${belowThreshold} 种字风低于 ${MATCH_THRESHOLD}% 门槛，未列入推荐。`
            : '；十种字风都越过了推荐门槛。'}
        </p>
        <button type="button" className="text-button" onClick={onRestart}>
          重新测字
          <Icon name="arrow-right" size={14} />
        </button>
      </footer>
    </article>
  );
}
