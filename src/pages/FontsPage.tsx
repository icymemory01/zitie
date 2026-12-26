import { useMemo, useState } from 'react';
import { FontCard } from '../components/FontCard';
import { Icon } from '../components/Icon';
import { useJianzi } from '../context/JianziContext';
import { useToast } from '../context/ToastContext';
import { FONTS, FONT_GROUPS, getFont } from '../lib/fonts';
import type { FontStyleGroup } from '../lib/types';

interface FontsPageProps {
  onOpenCredits: () => void;
}

export default function FontsPage({ onOpenCredits }: FontsPageProps) {
  const { prefs, updatePrefs } = useJianzi();
  const { notify } = useToast();
  const [filter, setFilter] = useState<FontStyleGroup | 'all'>('all');
  const currentFont = getFont(prefs.fontId);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: FONTS.length };
    for (const font of FONTS) result[font.style] = (result[font.style] ?? 0) + 1;
    return result;
  }, []);

  const filtered = filter === 'all' ? FONTS : FONTS.filter((font) => font.style === filter);

  function chooseFont(fontId: string): void {
    if (fontId === prefs.fontId) return;
    updatePrefs({ fontId });
    const font = getFont(fontId);
    notify(`已把《${font.name}》设为范字。`, 'success');
  }

  return (
    <div className="fonts-page page-enter" data-testid="fonts-page">
      <header className="fonts-hero">
        <div className="fonts-hero__copy">
          <p className="eyebrow">字库 · TYPE SPECIMENS</p>
          <h1>
            字有百体，<em>各有性情。</em>
          </h1>
          <p className="fonts-hero__lede">
            十种可商用的开源字风，从端正的楷书到松快的行草。它们既是字帖的范字，也是十面镜子——照见你的笔意更靠近哪一种。
          </p>
          <div className="fonts-hero__stats">
            <div>
              <strong>10</strong>
              <span>种开源字风</span>
            </div>
            <div>
              <strong>100%</strong>
              <span>本地运算</span>
            </div>
            <div>
              <strong>0</strong>
              <span>个第三方 UI 模板</span>
            </div>
          </div>
        </div>

        <aside
          className="hero-specimen"
          aria-label={`当前范字：${currentFont.name}`}
        >
          <span className="hero-specimen__tag">当前范字</span>
          <span
            className="hero-specimen__glyph"
            style={{ fontFamily: `"${currentFont.family}"` }}
            aria-hidden="true"
          >
            {currentFont.previewChar}
          </span>
          <span
            className="hero-specimen__phrase"
            style={{ fontFamily: `"${currentFont.family}"` }}
            aria-hidden="true"
          >
            {currentFont.specimen}
          </span>
          <div className="hero-specimen__meta">
            <strong>{currentFont.name}</strong>
            <small>{currentFont.category}</small>
          </div>
          <span className="hero-specimen__seal" aria-hidden="true">
            见字
          </span>
        </aside>
      </header>

      <div className="font-filters" role="group" aria-label="按字风筛选">
        {FONT_GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            className={`font-filter${filter === group.id ? ' is-active' : ''}`}
            aria-pressed={filter === group.id}
            onClick={() => setFilter(group.id)}
          >
            <span>{group.label}</span>
            <small>{group.note}</small>
            <em>{counts[group.id] ?? 0}</em>
          </button>
        ))}
      </div>

      <div className="fonts-grid">
        {filtered.map((font) => (
          <FontCard
            key={font.id}
            font={font}
            selected={font.id === prefs.fontId}
            onSelect={chooseFont}
          />
        ))}
      </div>

      <section className="rights-note">
        <div className="rights-note__copy">
          <p className="eyebrow">版权与致谢</p>
          <h2>好字，来自开放的字库。</h2>
          <p>
            十种字风均采用 SIL Open Font License 1.1，可免费用于学习、研究与再分发。笔画笔顺数据来自 Make Me a Hanzi，遵循
            Arphic Public License。站内只打包了必要的字形子集，完整授权文本随项目一同保存。
          </p>
        </div>
        <div className="rights-note__actions">
          <button type="button" className="outline-button" onClick={onOpenCredits}>
            查看字体与第三方清单
            <Icon name="arrow-right" size={15} />
          </button>
          <a className="quiet-link" href={`${import.meta.env.BASE_URL}licenses/arphic-public-license.txt`} target="_blank" rel="noreferrer noopener">
            Arphic Public License
            <Icon name="arrow-up-right" size={13} />
          </a>
        </div>
      </section>
    </div>
  );
}
