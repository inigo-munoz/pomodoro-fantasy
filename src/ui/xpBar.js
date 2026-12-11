import { english } from '../i18n/i18n.js';
import { currentLevel, levelProgress } from '../core/dragon.js';

// The creature's XP bar and, under it, the numbers: what this level already has, what it needs,
// and how much is left. The main screen and the shop share it, so a purchase can be seen filling
// the same bar the child knows from the timer. Returns [bar, label] to keep the bar a sibling of
// whatever sits before it.
export const xpBar = (dragon, xp = 0, t = english) => {
  const progress = levelProgress(dragon, xp);
  const bar = document.createElement('div');
  bar.className = 'xp-bar';
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  const fill = document.createElement('div');
  fill.className = 'xp-fill';
  // Set through the DOM, not as a style attribute: the content security policy allows no
  // inline styles.
  fill.style.width = `${Math.round(progress.ratio * 100)}%`;
  bar.appendChild(fill);

  const label = document.createElement('p');
  label.className = 'xp-label';
  if (progress.isMax) {
    label.textContent = t('xp.max');
    bar.setAttribute('aria-valuemax', '1');
    bar.setAttribute('aria-valuenow', '1');
  } else {
    const current = Math.floor(progress.current);
    // Two keys: the numbers read the same in every language, the "left" part is translated.
    label.textContent = `${t('xp.progress', { current, needed: progress.needed })} · ${
      t('xp.left', { left: progress.needed - current, next: currentLevel(dragon, xp).level + 1 })}`;
    bar.setAttribute('aria-valuemax', String(progress.needed));
    bar.setAttribute('aria-valuenow', String(current));
  }
  bar.setAttribute('aria-label', label.textContent);
  return [bar, label];
};
