import type { SlideLayout } from '../ops.js';
import { chrome, commas, fromLabel, plural, rangeLine } from './kit.js';
import { rankedList } from './list.js';

/** Top five tools by call count. */
export const tools: SlideLayout = (c, t) => {
  const s = c.stats;
  const rows = s.tools.map((tool) => ({
    name: tool.name,
    detail: `${commas(tool.count)} ${plural(tool.count, 'call', 'calls')}`,
  }));
  return [
    ...chrome(c, 'Your top tools', t),
    ...rankedList(c, rows, t),
    ...rangeLine(c, fromLabel(s.since, s.detailFrom), 1500, t),
  ];
};
