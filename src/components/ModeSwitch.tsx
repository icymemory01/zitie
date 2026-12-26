import type { PracticeMode } from '../lib/types';

interface ModeSwitchProps {
  mode: PracticeMode;
  onChange: (mode: PracticeMode) => void;
}

export function ModeSwitch({ mode, onChange }: ModeSwitchProps) {
  return (
    <div className="mode-switch" role="group" aria-label="练习模式">
      <button
        type="button"
        className={`mode-switch__button${mode === 'trace' ? ' is-active' : ''}`}
        aria-pressed={mode === 'trace'}
        onClick={() => onChange('trace')}
        title="描红：范字在纸下作为参照"
      >
        描红
      </button>
      <button
        type="button"
        className={`mode-switch__button${mode === 'dictation' ? ' is-active' : ''}`}
        aria-pressed={mode === 'dictation'}
        onClick={() => onChange('dictation')}
        title="默写：先凭记忆写，再叠看范字"
      >
        默写
      </button>
    </div>
  );
}
