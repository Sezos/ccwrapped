import './style.css';
import { decodeFragment } from './decode.js';
import { showLanding } from './landing.js';
import { startPlayer } from './player.js';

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
    startPlayer(root, stats);
  } catch {
    showLanding(root, 'broken');
  }
}

window.addEventListener('hashchange', () => location.reload());
void start();
