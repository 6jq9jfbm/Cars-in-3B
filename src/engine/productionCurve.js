/**
 * Historical global cumulative motor vehicle production curve (1886–2026).
 * Total historical pool: 3,000,000,000 vehicles.
 */

export const TOTAL_CARS = 3_000_000_000;
export const MIN_YEAR = 1886;
export const MAX_YEAR = 2026;

export const YEAR_KNOTS = [
  [1886, 1],
  [1900, 25_000],
  [1910, 900_000],
  [1919, 12_000_000],
  [1929, 55_000_000],
  [1939, 90_000_000],
  [1949, 120_000_000],
  [1959, 240_000_000],
  [1969, 450_000_000],
  [1979, 760_000_000],
  [1989, 1_110_000_000],
  [1999, 1_520_000_000],
  [2009, 1_950_000_000],
  [2019, 2_520_000_000],
  [2026, 3_000_000_000],
];

export function cumulativeAtYear(year) {
  if (year <= MIN_YEAR) return 1;
  if (year >= MAX_YEAR) return TOTAL_CARS;

  for (let i = 0; i < YEAR_KNOTS.length - 1; i++) {
    const [y0, c0] = YEAR_KNOTS[i];
    const [y1, c1] = YEAR_KNOTS[i + 1];
    if (year >= y0 && year <= y1) {
      const t = (year - y0) / (y1 - y0);
      return Math.round(c0 + t * (c1 - c0));
    }
  }
  return TOTAL_CARS;
}

export function yearFromSerial(serial) {
  const s = Math.max(1, Math.min(TOTAL_CARS, Math.round(serial)));
  for (let i = 0; i < YEAR_KNOTS.length - 1; i++) {
    const [y0, c0] = YEAR_KNOTS[i];
    const [y1, c1] = YEAR_KNOTS[i + 1];
    if (s >= c0 && s <= c1) {
      const t = (s - c0) / Math.max(1, c1 - c0);
      return Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.round(y0 + t * (y1 - y0))));
    }
  }
  return MAX_YEAR;
}

export function sampleYearAndSerial(rng, minYear = MIN_YEAR, maxYear = MAX_YEAR) {
  const yMin = Math.max(MIN_YEAR, minYear);
  const yMax = Math.min(MAX_YEAR, Math.max(yMin, maxYear));
  const cMin = yMin === MIN_YEAR ? 1 : cumulativeAtYear(yMin - 1) + 1;
  const cMax = cumulativeAtYear(yMax);
  const serial = Math.max(1, Math.min(TOTAL_CARS, Math.floor(rng.float(cMin, cMax + 0.9999))));
  const year = Math.max(yMin, Math.min(yMax, yearFromSerial(serial)));
  return { year, serial };
}

export function serialForYear(year, rng) {
  const y = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(year)));
  const cMin = y === MIN_YEAR ? 1 : cumulativeAtYear(y - 1) + 1;
  const cMax = Math.max(cMin, cumulativeAtYear(y));
  return Math.max(1, Math.min(TOTAL_CARS, Math.floor(rng.float(cMin, cMax + 0.9999))));
}

export function productionWeightForRange(minYear, maxYear) {
  const y0 = Math.max(MIN_YEAR, minYear);
  const y1 = Math.min(MAX_YEAR, Math.max(y0, maxYear));
  const c0 = y0 === MIN_YEAR ? 0 : cumulativeAtYear(y0 - 1);
  const c1 = cumulativeAtYear(y1);
  return Math.max(1, c1 - c0);
}

export function formatSerial(serial) {
  const s = Math.max(1, Math.min(TOTAL_CARS, Math.round(serial)));
  return `NO. ${String(s).padStart(10, '0')}`;
}
