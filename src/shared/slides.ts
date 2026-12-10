// Shared with the browser site: no node: imports here.
import type { WrappedStats } from './types.js';

export type SlideId =
  | 'intro'
  | 'messages'
  | 'streak'
  | 'hours'
  | 'models'
  | 'tools'
  | 'projects'
  | 'tokens'
  | 'personality'
  | 'outro';

export function planSlides(s: WrappedStats, o: { hideProjects: boolean }): SlideId[] {
  const toolTotal = s.tools.reduce((sum, t) => sum + t.count, 0);
  const slides: SlideId[] = ['intro', 'messages'];
  if (s.activeDays >= 3) slides.push('streak');
  slides.push('hours');
  if (s.models.length > 0) slides.push('models');
  if (toolTotal >= 5) slides.push('tools');
  if (!o.hideProjects && s.projects.length >= 2) slides.push('projects');
  slides.push('tokens', 'personality', 'outro');
  return slides;
}
