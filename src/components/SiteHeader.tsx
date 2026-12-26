import { useTodayCount } from '../context/JianziContext';
import { NAV_ITEMS } from '../lib/navigation';
import type { PageId } from '../lib/types';
import { Icon } from './Icon';

interface SiteHeaderProps {
  route: PageId;
  onOpenHelp: () => void;
}

export function SiteHeader({ route, onOpenHelp }: SiteHeaderProps) {
  const todayCount = useTodayCount();

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a className="brand" href="#/home" aria-label="见字，回到主页">
          <span className="brand__seal" aria-hidden="true">
            见
          </span>
          <span className="brand__text">
            <span className="brand__name">见字</span>
            <span className="brand__tagline">一笔一画，照见自己</span>
          </span>
        </a>

        <nav className="primary-nav" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const active = route === item.id || (route === 'sheet' && item.id === 'practice');
            return (
              <a
                key={item.id}
                href={item.href}
                className={`primary-nav__link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <span>{item.label}</span>
                <small>{item.en}</small>
              </a>
            );
          })}
        </nav>

        <div className="header-tools">
          <span className="today-stat" title="今天留下笔迹的次数">
            <span>今日</span>
            <strong>{String(todayCount).padStart(2, '0')}</strong>
            <span>字</span>
          </span>
          <button
            className="icon-button"
            type="button"
            onClick={onOpenHelp}
            aria-label="打开使用帮助"
            title="使用帮助"
          >
            <Icon name="help" size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
