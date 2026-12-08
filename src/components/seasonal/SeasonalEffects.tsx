'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  getActiveSeasonalTheme,
  SEASONAL_STORAGE_KEY,
  type SeasonalTheme,
} from '@/lib/seasonal-theme';

// Lazy-loaded only when the seasonal theme is active (0 KB bundle cost off-season)
const FallingSnowEffect = dynamic(() => import('./snow/FallingSnowEffect'), {
  ssr: false,
});

export default function SeasonalEffects() {
  const [theme, setTheme] = useState<SeasonalTheme>('none');

  useEffect(() => {
    const active = getActiveSeasonalTheme();
    if (active === 'none') return;

    // Respect user opt-out via localStorage if set
    try {
      if (localStorage.getItem(SEASONAL_STORAGE_KEY) === 'off') return;
    } catch {
      // Ignore storage access errors in restricted contexts
    }

    // Respect OS-level reduced motion preference
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    setTheme(active);
  }, []);

  if (theme === 'snow') {
    return <FallingSnowEffect />;
  }

  return null;
}
