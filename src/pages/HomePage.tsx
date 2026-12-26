import { useMemo } from 'react';
import { Icon } from '../components/Icon';
import { useJianzi, useTodayCount } from '../context/JianziContext';
import { getFont } from '../lib/fonts';
import { currentStreak } from '../lib/format';

const CARDS = [
  {
    href: '#/sheet',
    icon: 'grid' as const,
    seal: '习',
    title: '习字',
    en: 'PRACTICE',
    description: '一页多格，先选本页要写的字；写完再选剩下的。',
  },
  {
    href: '#/match',
    icon: 'spark' as const,
    seal: '测',
    title: '字风测评',
    en: 'MATCH',
    description: '十字测字，看看像哪一种字风。',
  },
  {
    href: '#/fonts',
    icon: 'book' as const,
    seal: '帖',
    title: '字库',
    en: 'SPECIMENS',
    description: '浏览十种开源字风，设为范字。',
  },
  {
    href: '#/history',
    icon: 'clock' as const,
    seal: '迹',
    title: '足迹',
    en: 'ARCHIVE',
    description: '回看笔迹与进步曲线，导出备份。',
  },
];

export default function HomePage() {
  const { prefs, attempts } = useJianzi();
  const todayCount = useTodayCount();
  const streak = useMemo(
    () => currentStreak(attempts.map((attempt) => attempt.createdAt)),
    [attempts],
  );
  const font = getFont(prefs.fontId);

  return (
    <div className="home-page page-enter" data-testid="home-page">
      <section className="home-hero">
        <div className="home-hero__copy">
          <p className="eyebrow">见字 · 书房工作台</p>
          <h1>
            提笔，<em>照见自己</em>
          </h1>
          <p className="home-hero__lead">
            一页多格，从这一课还没写过的字里选 1 到剩余字数；写完这一页，再选剩下的。
          </p>
          <div className="home-hero__actions">
            <a className="home-button home-button--primary" href="#/sheet">
              <Icon name="quill" size={15} />
              开始习字
              <Icon name="arrow-right" size={14} />
            </a>
          </div>
        </div>
        <div className="home-hero__mark" aria-hidden="true">
          <span className="home-hero__stamp">见字如面</span>
          <span className="home-hero__char" style={{ fontFamily: `"${font.family}"` }}>
            永
          </span>
          <span className="home-hero__caption">永字八法 · {font.name}</span>
        </div>
      </section>

      <section className="home-stats" aria-label="今日概况">
        <div className="home-stat">
          <strong>{String(todayCount).padStart(2, '0')}</strong>
          <span>今日落笔</span>
        </div>
        <div className="home-stat">
          <strong>{String(streak).padStart(2, '0')}</strong>
          <span>连续习字</span>
        </div>
        <div className="home-stat">
          <strong>{String(attempts.length).padStart(2, '0')}</strong>
          <span>本地记录</span>
        </div>
        <p className="home-stats__note">笔迹、评分与测字结果只保存在当前设备</p>
      </section>

      <nav className="home-grid" aria-label="功能入口">
        {CARDS.map((card) => (
          <a key={card.href} href={card.href} className="home-card">
            <span className="home-card__top">
              <span className="home-card__icon" aria-hidden="true">
                <Icon name={card.icon} size={20} />
              </span>
              <span className="home-card__seal" aria-hidden="true">
                {card.seal}
              </span>
            </span>
            <span className="home-card__title">{card.title}</span>
            <span className="home-card__en">{card.en}</span>
            <span className="home-card__desc">{card.description}</span>
            <span className="home-card__arrow" aria-hidden="true">
              <Icon name="arrow-right" size={15} />
            </span>
          </a>
        ))}
      </nav>
    </div>
  );
}
