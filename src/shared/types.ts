// Shared with the browser site: no node: imports here.

export interface WrappedStats {
  year: number;
  /** First day with any data in the year. */
  since: string;
  /** First transcript day (prompts, hours, models, tools, projects). */
  detailFrom: string | null;
  /** First day with token data. */
  tokensFrom: string | null;
  messages: number;
  sessions: number;
  prompts: number;
  activeDays: number;
  longestStreak: number;
  busiestDay: { date: string; messages: number };
  /** 53 values: 0 = no data, 1..3 = activity tertile. Empty when the link dropped the strip. */
  weeks: number[];
  /** Weeks of the year with any data (0..53). Kept when `weeks` is dropped, for the outro's "N of 52 weeks tracked". */
  weeksTracked: number;
  /** 24 values. */
  hours: number[];
  models: { name: string; share: number }[];
  tools: { name: string; count: number }[];
  projects: { name: string; prompts: number }[];
  tokens: number;
}
