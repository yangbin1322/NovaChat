'use client';

import { useEffect } from 'react';
import { useSettingsStore } from '@/stores/settingsStore';

const FONT_PX: Record<string, string> = {
  small: '14px',
  medium: '16px',
  large: '18px',
};

export function useThemeEffect() {
  const theme = useSettingsStore((s) => s.theme);
  const fontSize = useSettingsStore((s) => s.fontSize);

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const dark =
        theme === 'dark' ||
        (theme === 'system' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.classList.toggle('dark', dark);
    };
    apply();

    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--nova-font-size',
      FONT_PX[fontSize] || FONT_PX.medium,
    );
  }, [fontSize]);
}
