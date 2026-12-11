export type SeasonalTheme = 'snow' | 'none';

export const SEASONAL_STORAGE_KEY = '88xp-seasonal-effects';
export const SEASONAL_CHANGE_EVENT = '88xp-seasonal-change';
export const SNOWMAN_HIT_EVENT = '88xp-snowman-hit';

interface SeasonalWindow {
  theme: Exclude<SeasonalTheme, 'none'>;
  /** 0-indexed month (0 = Jan, 11 = Dec) */
  months: number[];
}

/**
 * Central schedule for seasonal UI themes.
 * Add future seasonal themes here without touching app layout code.
 */
const SEASONAL_SCHEDULE: SeasonalWindow[] = [
  {
    theme: 'snow',
    months: [11], // December
  },
];

/**
 * Resolves the active seasonal theme.
 *
 * Priority:
 * 1. `NEXT_PUBLIC_SEASONAL_THEME` env override (`'off' | 'none' | 'snow' | 'auto'`)
 *    - Acts as an instant kill switch (`off`) or preview flag (`snow`) without code changes.
 * 2. Date-window schedule (`SEASONAL_SCHEDULE`).
 */
export function getActiveSeasonalTheme(date: Date = new Date()): SeasonalTheme {
  const override = process.env.NEXT_PUBLIC_SEASONAL_THEME?.trim().toLowerCase();

  if (override === 'off' || override === 'none' || override === 'false') {
    return 'none';
  }

  if (override === 'snow') {
    return 'snow';
  }

  const month = date.getMonth();
  const match = SEASONAL_SCHEDULE.find((entry) => entry.months.includes(month));
  return match ? match.theme : 'none';
}
