import type { SlideLayout } from '../ops.js';
import { chrome, commas, fromLabel, plural, rangeLine } from './kit.js';
import { rankedList } from './list.js';

/** Top five projects by prompt count. Shows no names at all when projects are hidden. */
export const projects: SlideLayout = (c, t) => {
  const s = c.stats;
  if (c.hideProjects) return chrome(c, 'Your projects stay private', t);
  const rows = s.projects.map((p) => ({
    name: p.name,
    detail: `${commas(p.prompts)} ${plural(p.prompts, 'prompt', 'prompts')}`,
  }));
  return [
    ...chrome(c, 'Your top projects', t),
    ...rankedList(c, rows, t),
    ...rangeLine(c, fromLabel(s.since, s.detailFrom), 1500, t),
  ];
};
