import type { PageId } from './types';

export interface NavItem {
  id: PageId;
  label: string;
  en: string;
  glyph: string;
  href: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: '主页', en: 'HOME', glyph: '家', href: '#/home' },
  { id: 'practice', label: '习字', en: 'PRACTICE', glyph: '习', href: '#/sheet' },
  { id: 'match', label: '测字', en: 'MATCH', glyph: '测', href: '#/match' },
  { id: 'fonts', label: '字库', en: 'SPECIMENS', glyph: '帖', href: '#/fonts' },
  { id: 'history', label: '足迹', en: 'ARCHIVE', glyph: '迹', href: '#/history' },
];
