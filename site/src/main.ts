import './style.css';
import { decodeFragment } from './decode.js';
import { showLanding } from './landing.js';

async function start(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) return;
  const hash = location.hash;
  if (hash.length <= 1) {
    showLanding(root, 'none');
    return;
  }
  try {
    const stats = await decodeFragment(hash);
    // Placeholder until the player lands (Task 12).
    const pre = document.createElement('pre');
    pre.textContent = JSON.stringify(stats, null, 2);
    root.replaceChildren(pre);
  } catch {
    showLanding(root, 'broken');
  }
}

window.addEventListener('hashchange', () => location.reload());
void start();
