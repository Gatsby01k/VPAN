import type { Guide, ResearchSource } from './growth';

/* What the desk's traffic screen shows: the counters as the server keeps them, and the small sums
   the screen adds. A day is a day of UTC, as it is for the counters. */
export type Traffic = {
  days: number;
  since: string;
  totals: { views: number; clicks: number; partners: number; referrals: number };
  daily: { day: string; views: number }[];
  /** Views over the same number of days before; null when those are no longer kept. */
  before: number | null;
  sources: { source: string; views: number }[];
  pages: { path: string; views: number }[];
  clicks: { target: string; path: string; clicks: number }[];
  partners: { program: string; place: string; path: string; clicks: number; latest: string }[];
  partnerLog: { at: string; program: string; place: string; path: string; source: string }[];
  referrals: { code: string; visits: number; latest: string }[];
};
export type GrowthReport = {
  enabled: boolean;
  paused: boolean;
  lastRun: string | null;
  articles: Guide[];
  sources: ResearchSource[];
  traffic: Traffic;
};

/** Every day of the period in turn: a day when nobody came has no row on the server. */
export function everyDay({ daily, since, days }: Pick<Traffic, 'daily' | 'since' | 'days'>) {
  const views = new Map(daily.map((row) => [row.day, row.views]));
  const first = Date.parse(since + 'T00:00:00Z');
  return Array.from({ length: days }, (_, index) => {
    const day = new Date(first + index * 86400000).toISOString().slice(0, 10);
    return { day, views: views.get(day) ?? 0 };
  });
}

/** Round numbers for the lines behind the columns: nothing, the middle and the top. */
export function chartMarks(most: number) {
  const half = Math.max(most / 2, 1);
  const unit = 10 ** Math.floor(Math.log10(half));
  const middle = [1, 2, 3, 4, 5, 6, 8, 10].find((step) => step * unit >= half)! * unit;
  return [0, middle, middle * 2];
}

/** The change against the days before, in whole percent; null when there is nothing to compare. */
export const change = (views: number, before: number | null) =>
  before ? Math.round((views / before - 1) * 100) : null;

/** One line for each name, with its parts under it, the largest first. */
export function grouped<Row>(rows: Row[], name: (row: Row) => string, count: (row: Row) => number) {
  const groups = new Map<string, { name: string; count: number; rows: Row[] }>();
  for (const row of rows) {
    const group = groups.get(name(row)) ?? { name: name(row), count: 0, rows: [] };
    group.count += count(row);
    group.rows.push(row);
    groups.set(group.name, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}

/** The sources a prepared guide still waits for: it comes out once all of them have been read. */
export const waitsFor = (guide: Pick<Guide, 'sourceIds'>, sources: ResearchSource[]) =>
  sources.filter(({ id, status }) => guide.sourceIds.includes(id) && status !== 'ok');
