export const COMMAND = 'npx ccwrapped';
export const BROKEN_MESSAGE = 'This link looks cut off. Run `npx ccwrapped` to get a fresh one.';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

export function showLanding(root: HTMLElement, reason: 'none' | 'broken'): void {
  root.replaceChildren();
  const main = el('main', undefined, 'landing');

  if (reason === 'broken') {
    const note = el('p', undefined, 'notice');
    // Backtick-quoted spans become <code> nodes (DOM only, no innerHTML).
    BROKEN_MESSAGE.split('`').forEach((part, i) => {
      note.append(i % 2 === 1 ? el('code', part) : document.createTextNode(part));
    });
    note.setAttribute('role', 'alert');
    main.append(note);
  }

  main.append(el('h1', 'Your year with Claude Code'));
  main.append(el('p', 'A Wrapped-style story from your own Claude Code history. One command, one link.', 'lede'));

  const row = el('div', undefined, 'command');
  const code = el('code', COMMAND);
  const btn = el('button', 'Copy');
  btn.type = 'button';
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(COMMAND);
      btn.textContent = 'Copied';
    } catch {
      btn.textContent = 'Press Ctrl+C';
    }
    setTimeout(() => {
      btn.textContent = 'Copy';
    }, 1500);
  });
  row.append(code, btn);
  main.append(row);

  const about = el('section', undefined, 'about');
  about.append(el('h2', "What's counted, and privacy"));
  const list = el('ul');
  for (const t of [
    'Everything is computed on your computer, from the logs Claude Code already keeps there.',
    'The link carries only totals: counts, dates, top model, tool and project names. No prompts, no code.',
    'The part after # never reaches the server. This page decodes it in your browser.',
  ]) {
    list.append(el('li', t));
  }
  about.append(list);
  main.append(about);

  main.append(el('footer', 'Unofficial. Not affiliated with Anthropic or Spotify.'));
  root.append(main);
}
