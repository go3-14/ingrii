import { useState } from 'react';
import { motion } from 'motion/react';
import { SPRING } from '../motion/config';
import { THEMES, applyTheme, loadTheme, saveTheme, type ThemeId } from '../theme/themes';

/** Round colour dots. The choice is applied at once and saved on this device. */
export function ThemePicker() {
  const [theme, setTheme] = useState<ThemeId>(loadTheme);
  function choose(id: ThemeId) {
    setTheme(id);
    applyTheme(id);
    saveTheme(id);
  }
  return (
    <div className="themes" role="group" aria-label="Theme">
      {THEMES.map((t) => {
        const on = t.id === theme;
        return (
          <button
            key={t.id}
            type="button"
            className="theme-dot"
            aria-pressed={on}
            aria-label={t.label}
            onClick={() => choose(t.id)}
          >
            {on && <motion.span layoutId="theme-ring" className="theme-ring" transition={SPRING.snap} />}
            <span
              className="theme-swatch"
              style={{ background: `linear-gradient(135deg, ${t.swatch[0]} 50%, ${t.swatch[1]} 50%)` }}
            />
            <span className="theme-name">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
