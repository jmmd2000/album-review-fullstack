export interface TimelineRelease {
  score: number;
  year: number;
}

export interface TimelinePoint {
  /** Distance from the left edge, as a percentage of the chart's width */
  x: number;
  /** Distance from the bottom edge, as a percentage of the chart's height */
  y: number;
  /** The chart sizes that show the release's year */
  yearShownOn: ChartSize[];
}

/** The chart's size, by the screen it's on */
export type ChartSize = "phone" | "tablet" | "desktop";

/** The narrowest the chart gets at each size, in pixels. ScoreTimeline.module.css has the screen widths they start at. */
const NARROWEST_CHART: Record<ChartSize, number> = { phone: 288, tablet: 520, desktop: 930 };

/** The space a year takes up, with the gap to the next one, in pixels */
const YEAR_WIDTH = 42;

/** The most space between two releases, as a percentage of the chart's width */
const MAX_STEP = 30;

/**
 * Places releases on the score over time chart, oldest first. The releases spread
 * evenly from 4% to 96% of the width, but never more than 30% apart, so a few releases
 * sit together in the middle. The scale runs from 12 below the lowest score up to 100,
 * so the line uses the whole height. A single release sits in the middle.
 */
export function timelinePoints(releases: TimelineRelease[]): TimelinePoint[] {
  const lowest = Math.max(0, Math.min(...releases.map(release => release.score)) - 12);
  const step = releases.length > 1 ? Math.min(92 / (releases.length - 1), MAX_STEP) : 0;
  const start = 50 - (step * (releases.length - 1)) / 2;

  const years = releases.map((release, index) => ({ year: release.year, x: start + index * step }));
  const sizes = Object.keys(NARROWEST_CHART) as ChartSize[];
  const shownBySize = new Map(sizes.map(size => [size, findYearsThatFit(years, NARROWEST_CHART[size])]));

  return releases.map((release, index) => ({
    x: start + index * step,
    y: 6 + ((release.score - lowest) / (100 - lowest)) * 80,
    yearShownOn: sizes.filter(size => shownBySize.get(size)?.has(index)),
  }));
}

/** The positions of the years that show on a chart this wide: each year once, skipping one that would touch the last one shown. */
function findYearsThatFit(years: { year: number; x: number }[], chartWidth: number): Set<number> {
  const shown = new Set<number>();
  let lastShownX = -Infinity;
  years.forEach(({ year, x }, index) => {
    const isRepeat = index > 0 && years[index - 1].year === year;
    const distance = ((x - lastShownX) / 100) * chartWidth;
    if (isRepeat || distance < YEAR_WIDTH) return;
    shown.add(index);
    lastShownX = x;
  });
  return shown;
}
