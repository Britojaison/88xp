'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  getActiveSeasonalTheme,
  SEASONAL_STORAGE_KEY,
  SEASONAL_CHANGE_EVENT,
  type SeasonalTheme,
} from '@/lib/seasonal-theme';

// Lazy-loaded only when the seasonal theme is active (0 KB bundle cost off-season)
const FallingSnowEffect = dynamic(() => import('./snow/FallingSnowEffect'), {
  ssr: false,
});

export default function SeasonalEffects() {
  const [theme, setTheme] = useState<SeasonalTheme>('none');

  useEffect(() => {
    const syncTheme = () => {
      const active = getActiveSeasonalTheme();
      if (active === 'none') {
        setTheme('none');
        return;
      }

      try {
        if (localStorage.getItem(SEASONAL_STORAGE_KEY) === 'off') {
          setTheme('none');
          return;
        }
      } catch {
        // Ignore storage access errors in restricted contexts
      }

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        setTheme('none');
        return;
      }

      setTheme(active);
    };

    syncTheme();

    window.addEventListener(SEASONAL_CHANGE_EVENT, syncTheme);
    window.addEventListener('storage', syncTheme);
    return () => {
      window.removeEventListener(SEASONAL_CHANGE_EVENT, syncTheme);
      window.removeEventListener('storage', syncTheme);
    };
  }, []);

  if (theme === 'snow') {
    return <FallingSnowEffect />;
  }

  return null;
}
