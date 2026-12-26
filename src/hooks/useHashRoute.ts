import { useEffect, useState } from 'react';
import type { PageId } from '../lib/types';

const PAGES: PageId[] = ['home', 'practice', 'sheet', 'match', 'fonts', 'history'];

function rawRouteFromHash(): string {
  return window.location.hash.replace(/^#\/?/, '').split('?')[0];
}

function routeFromHash(): PageId {
  const raw = rawRouteFromHash();
  // The old standalone single-character practice is now the same page mode.
  const normalised = raw === 'practice' ? 'sheet' : raw;
  return PAGES.includes(normalised as PageId) ? (normalised as PageId) : 'home';
}

export function useHashRoute(): PageId {
  const [route, setRoute] = useState<PageId>(() => routeFromHash());

  useEffect(() => {
    const handleHashChange = () => {
      if (rawRouteFromHash() === 'practice') {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}#/sheet`,
        );
      }
      setRoute(routeFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    if (!window.location.hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/home`);
    } else if (rawRouteFromHash() === 'practice') {
      handleHashChange();
    }
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  return route;
}
