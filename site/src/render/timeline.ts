import type { SlideId } from '@shared/slides.js';

export const SLIDE_SECONDS: Record<SlideId, number> = {
  intro: 2.5,
  messages: 3,
  streak: 3,
  hours: 3,
  models: 3,
  tools: 3,
  projects: 3,
  tokens: 3,
  personality: 3,
  outro: 4,
};

export interface Timeline {
  /** Seconds. */
  total: number;
  /** The slide on screen at `sec`, with progress `t` in 0..1. Clamps outside 0..total. */
  at(sec: number): { id: SlideId; index: number; t: number };
}

export function timeline(ids: SlideId[]): Timeline {
  if (ids.length === 0) throw new Error('timeline needs at least one slide');
  const starts: number[] = [];
  let total = 0;
  for (const id of ids) {
    starts.push(total);
    total += SLIDE_SECONDS[id];
  }
  return {
    total,
    at(sec) {
      const last = ids.length - 1;
      if (!(sec > 0)) return { id: ids[0], index: 0, t: 0 };
      if (sec >= total) return { id: ids[last], index: last, t: 1 };
      let i = last;
      while (i > 0 && starts[i] > sec) i--;
      const t = Math.min(1, (sec - starts[i]) / SLIDE_SECONDS[ids[i]]);
      return { id: ids[i], index: i, t };
    },
  };
}
