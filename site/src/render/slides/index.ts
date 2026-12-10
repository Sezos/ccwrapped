import type { SlideId } from '@shared/slides.js';
import type { SlideLayout } from '../ops.js';
import { hours } from './hours.js';
import { intro } from './intro.js';
import { messages } from './messages.js';
import { models } from './models.js';
import { outro } from './outro.js';
import { personality } from './personality.js';
import { projects } from './projects.js';
import { streak } from './streak.js';
import { tokens } from './tokens.js';
import { tools } from './tools.js';

export const LAYOUTS: Record<SlideId, SlideLayout> = {
  intro,
  messages,
  streak,
  hours,
  models,
  tools,
  projects,
  tokens,
  personality,
  outro,
};
