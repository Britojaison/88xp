'use client';

import { useEffect, useState } from 'react';
import { Snowflake } from 'lucide-react';
import {
  getActiveSeasonalTheme,
  SEASONAL_CHANGE_EVENT,
  SEASONAL_STORAGE_KEY,
  type SeasonalTheme,
} from '@/lib/seasonal-theme';

interface Props {
  className?: string;
}

export default function SeasonalToggleButton({ className = '' }: Props) {
  const [availableTheme, setAvailableTheme] = useState<SeasonalTheme>('none');
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    const active = getActiveSeasonalTheme();
    setAvailableTheme(active);
    if (active === 'none') return;

    const syncState = () => {
      try {
        setEnabled(localStorage.getItem(SEASONAL_STORAGE_KEY) !== 'off');
      } catch {
        setEnabled(true);
      }
    };

    syncState();
    window.addEventListener(SEASONAL_CHANGE_EVENT, syncState);
    window.addEventListener('storage', syncState);
    return () => {
      window.removeEventListener(SEASONAL_CHANGE_EVENT, syncState);
      window.removeEventListener('storage', syncState);
    };
  }, []);

  // Hide button completely off-season
  if (availableTheme === 'none') return null;

  const handleToggle = () => {
    const nextEnabled = !enabled;
    setEnabled(nextEnabled);
    try {
      localStorage.setItem(SEASONAL_STORAGE_KEY, nextEnabled ? 'on' : 'off');
    } catch {
      // Ignore storage access errors
    }
    window.dispatchEvent(new Event(SEASONAL_CHANGE_EVENT));
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={enabled}
      title={enabled ? 'Turn off snow theme' : 'Turn on snow theme'}
      aria-label={enabled ? 'Turn off snow theme' : 'Turn on snow theme'}
      className={`flex items-center justify-center rounded-full border transition-all duration-200 ${
        enabled
          ? 'bg-sky-400/15 border-sky-300/40 text-sky-200 hover:bg-sky-400/25 shadow-sm shadow-sky-500/10'
          : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
      } ${className}`}
    >
      <Snowflake className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.75} />
    </button>
  );
}
