import { useCallback, useEffect, useRef, useState } from 'react';
import { useOnClickOutside } from '../hooks/useOnClickOutside';
import { FONTS, getFont } from '../lib/fonts';
import { Icon } from './Icon';

interface FontPickerProps {
  fontId: string;
  onSelect: (fontId: string) => void;
  disabled?: boolean;
}

export function FontPicker({ fontId, onSelect, disabled = false }: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selected = getFont(fontId);

  const close = useCallback(() => setOpen(false), []);
  useOnClickOutside(rootRef, close);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <div className="font-picker" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="font-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        title={disabled ? '写完本页后再换范字' : undefined}
        onClick={() => {
          if (disabled) return;
          setOpen((value) => !value);
        }}
      >
        <span className="font-trigger__text">
          <small>范字</small>
          <strong>{selected.name}</strong>
        </span>
        <Icon name="chevron-down" size={15} />
      </button>

      {open && !disabled && (
        <div className="font-menu" role="listbox" aria-label="选择范字字体">
          <div className="font-menu__head">
            <span>换一种字风</span>
            <small>{FONTS.length} 种开源字体</small>
          </div>
          <div className="font-menu__scroll">
            {FONTS.map((font) => (
              <button
                key={font.id}
                type="button"
                role="option"
                aria-selected={font.id === fontId}
                className={`font-option${font.id === fontId ? ' is-active' : ''}`}
                onClick={() => {
                  onSelect(font.id);
                  setOpen(false);
                  window.requestAnimationFrame(() => triggerRef.current?.focus());
                }}
              >
                <span
                  className="font-option__glyph"
                  style={{ fontFamily: `"${font.family}"` }}
                  aria-hidden="true"
                >
                  永
                </span>
                <span className="font-option__meta">
                  <strong>{font.name}</strong>
                  <small>
                    {font.category} · {font.traits[0]}
                  </small>
                </span>
                {font.id === fontId && <Icon name="check" size={15} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
