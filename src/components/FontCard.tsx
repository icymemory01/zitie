import type { FontMeta } from '../lib/types';
import { Icon } from './Icon';

interface FontCardProps {
  font: FontMeta;
  selected: boolean;
  onSelect: (fontId: string) => void;
}

export function FontCard({ font, selected, onSelect }: FontCardProps) {
  return (
    <article className={`font-card${selected ? ' is-selected' : ''}`}>
      <header className="font-card__head">
        <span className="font-card__index">{font.index}</span>
        <div className="font-card__tags">
          <span>{font.category}</span>
          <span>OFL</span>
        </div>
      </header>

      <div className="font-card__specimen">
        <span className="font-card__grid" aria-hidden="true" />
        <span className="font-card__glyph" style={{ fontFamily: `"${font.family}"` }} aria-hidden="true">
          {font.previewChar}
        </span>
        <span className="font-card__phrase" style={{ fontFamily: `"${font.family}"` }}>
          {font.specimen}
        </span>
      </div>

      <div className="font-card__body">
        <div className="font-card__name-row">
          <h2>{font.name}</h2>
          <span>{font.enName}</span>
        </div>
        <p className="font-card__desc">{font.description}</p>
        <div className="font-card__traits" aria-label="字风特征">
          {font.traits.map((trait) => (
            <span key={trait}>{trait}</span>
          ))}
        </div>
      </div>

      <footer className="font-card__foot">
        {selected ? (
          <span className="font-card__current">
            <Icon name="check" size={15} />
            当前范字
          </span>
        ) : (
          <button type="button" className="font-card__choose" onClick={() => onSelect(font.id)}>
            设为范字
            <Icon name="arrow-right" size={15} />
          </button>
        )}
        <a
          className="font-card__source"
          href={font.sourceUrl}
          target="_blank"
          rel="noreferrer noopener"
          title="查看字体来源"
        >
          来源
          <Icon name="arrow-up-right" size={12} />
        </a>
      </footer>
    </article>
  );
}
