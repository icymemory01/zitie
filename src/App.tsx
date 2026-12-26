import { useEffect, useState } from 'react';
import { CreditsModal } from './components/CreditsModal';
import { HelpModal } from './components/HelpModal';
import { MobileNav } from './components/MobileNav';
import { SiteHeader } from './components/SiteHeader';
import { useJianzi } from './context/JianziContext';
import { useHashRoute } from './hooks/useHashRoute';
import FontsPage from './pages/FontsPage';
import HistoryPage from './pages/HistoryPage';
import HomePage from './pages/HomePage';
import MatchPage from './pages/MatchPage';
import SheetPage from './pages/SheetPage';

export default function App() {
  const route = useHashRoute();
  const { ready } = useJianzi();
  const [helpOpen, setHelpOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [route]);

  if (!ready) {
    return (
      <div className="boot-screen" role="status" aria-live="polite">
        <span className="boot-screen__seal" aria-hidden="true">
          见
        </span>
        <span className="boot-screen__name">见字</span>
        <span className="boot-screen__hint">研墨中…</span>
      </div>
    );
  }

  return (
    <>
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <div className="site-shell">
        <SiteHeader route={route} onOpenHelp={() => setHelpOpen(true)} />
        <main id="main-content" className={`site-main site-main--${route}`} tabIndex={-1}>
          {route === 'home' && <HomePage />}
          {route === 'sheet' && <SheetPage />}
          {route === 'match' && <MatchPage />}
          {route === 'fonts' && <FontsPage onOpenCredits={() => setCreditsOpen(true)} />}
          {route === 'history' && <HistoryPage />}
        </main>
        <MobileNav route={route} />
      </div>

      <HelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onOpenCredits={() => {
          setHelpOpen(false);
          setCreditsOpen(true);
        }}
      />
      <CreditsModal open={creditsOpen} onClose={() => setCreditsOpen(false)} />
    </>
  );
}
