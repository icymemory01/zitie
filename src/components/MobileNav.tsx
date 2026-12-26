import { NAV_ITEMS } from '../lib/navigation';
import type { PageId } from '../lib/types';

export function MobileNav({ route }: { route: PageId }) {
  return (
    <nav className="mobile-nav" aria-label="移动端主导航">
      {NAV_ITEMS.map((item) => {
        const active = route === item.id || (route === 'sheet' && item.id === 'practice');
        return (
          <a
            key={item.id}
            href={item.href}
            className={`mobile-nav__item${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className="mobile-nav__glyph" aria-hidden="true">
              {item.glyph}
            </span>
            <span>{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
