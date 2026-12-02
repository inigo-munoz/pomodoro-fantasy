import { english } from '../i18n/i18n.js';
import { currentLevel, levelProgress } from '../core/dragon.js';
import { art, assetUrl } from './art.js';
import { coinCounter } from './coinCounter.js';
import { themedIcon, localizeIcons } from './themedIcon.js';
import { backButton } from './backButton.js';
import { isBreak, isFreshRound } from '../core/timer.js';

const fmt = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const idleLabel = ({ mode, remaining, workSeconds, roundComplete }, t) => {
  if (isBreak(mode)) return t('main.resumeBreak');
  if (roundComplete) return t('main.newRound');
  return remaining < workSeconds ? t('main.keepStudying') : t('main.startStudying');
};

// During a break this shows the player's OWN dragon at its own level, resting — never a
// different creature. Swapping in the theme's sleeping-baby art made an egg appear to
// hatch when the break started and revert when it ended, and would have shown a baby to
// someone who had raised an adult. Rest is a state of your dragon, not another dragon: a
// level may carry a sleepImage of that same dragon at that same stage, and without one
// (the egg never has one) the awake art stays, dimmed by the resting classes.
const stageArt = ({ dragon, timerState }, level, t) => {
  const resting = isBreak(timerState.mode);
  const image = resting && level.sleepImage ? level.sleepImage : level.image;
  const node = art(image, dragon.name, level.fallback);
  if (resting && node.tagName === 'IMG') node.alt = t('main.resting', { name: dragon.name });
  node.classList.add('dragon-art', 'alive');
  if (resting) node.classList.add('resting');
  return node;
};

// One reaction per growth stage. A sleeping dragon only stirs, whatever its stage.
const PET_REACTIONS = { 1: 'pet-wobble', 2: 'pet-hop', 3: 'pet-roar', 4: 'pet-flap' };
const ALL_REACTIONS = [...Object.values(PET_REACTIONS), 'pet-stir'];
const FLAP_FRAME_MS = 120;
const FLAP_SWAPS = 4;

// The reaction animates the button, not the art inside it: the <img> already runs its
// float/breathe animation, and putting a second animation on it would replace those.
const petButton = (ctx, level, artNode, t) => {
  const resting = isBreak(ctx.timerState.mode);
  const reaction = resting ? 'pet-stir' : (PET_REACTIONS[level.level] ?? 'pet-wobble');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dragon-pet';
  btn.setAttribute('aria-label', t('main.pet', { name: ctx.dragon.name }));
  btn.appendChild(artNode);

  let timers = [];
  const baseSrc = artNode.tagName === 'IMG' ? artNode.getAttribute('src') : null;
  const restoreFrame = () => {
    timers.forEach(clearTimeout);
    timers = [];
    const img = btn.querySelector('img');
    if (img && baseSrc) img.src = baseSrc;
    btn.querySelector('.pet-breath')?.remove();
  };
  const flapFrames = () => {
    const img = btn.querySelector('img');
    if (!img || !baseSrc) return;
    const flapSrc = assetUrl(level.flapImage);
    for (let i = 1; i <= FLAP_SWAPS; i += 1) {
      timers.push(setTimeout(() => { img.src = i % 2 ? flapSrc : baseSrc; }, i * FLAP_FRAME_MS));
    }
  };

  btn.addEventListener('click', () => {
    ctx.onPet?.();
    // A tap mid-reaction restarts it: drop the class, force a reflow so the browser forgets
    // the running animation, and add it back.
    restoreFrame();
    btn.classList.remove(...ALL_REACTIONS);
    void btn.offsetWidth;
    btn.classList.add(reaction);
    if (reaction === 'pet-flap' && level.flapImage) flapFrames();
    if (reaction === 'pet-roar' && ctx.dragon.breath) {
      const breath = document.createElement('span');
      breath.className = 'pet-breath';
      breath.setAttribute('aria-hidden', 'true');
      breath.textContent = ctx.dragon.breath;
      btn.appendChild(breath);
    }
  });
  btn.addEventListener('animationend', (e) => {
    if (e.target !== btn) return;
    btn.classList.remove(...ALL_REACTIONS);
    restoreFrame();
  });
  return btn;
};

// The same names the Settings screen gives the durations (Focus Time, Break Time, Long Break
// Time), so the clock and the settings speak one language.
const PHASE_NAMES = { work: 'main.focus', break: 'main.break', longBreak: 'main.longBreak' };

// Progress through the current cycle. A non-zero multiple fills every dot rather than
// wrapping back to empty, but only while the long break is due or running: that is the long
// break itself, or the fourth work block parked at 0:00. A work block that is idle or running
// with a multiple count is the START of the next cycle (advance() leaves the count alone
// when the long break ends), so it shows none filled. With no usable cycle length there is
// nothing to count, so no row is drawn.
// A work block parked at 0:00 has been earned even though advance() has not run yet: it
// only runs when Break is tapped. The bell and the filled dot have to land together, or the
// dot looks like it belongs to the tap instead of to the work.
const earnedSessions = ({ mode, remaining, running, completedWork = 0 }) =>
  mode === 'work' && remaining === 0 && !running ? completedWork + 1 : completedWork;

// The dots and the phase label both read from this, so "Session X of N" can never disagree
// with the row of dots under it. Null means there is no usable cycle length to count.
// A finished round counts as every session done until the next Start, so the dots match
// the banner instead of showing an empty row that reads as "nothing done".
const cycleProgress = (timerState) => {
  const total = timerState.sessionsBeforeLongBreak;
  if (!(total > 0)) return null;
  if (timerState.roundComplete) return { total, done: total, current: total, finished: true };
  const earned = earnedSessions(timerState);
  const inCycle = earned % total;
  const cycleComplete = timerState.mode === 'longBreak' || earned !== (timerState.completedWork ?? 0);
  const done = earned > 0 && inCycle === 0 && cycleComplete ? total : inCycle;
  return { total, done, current: Math.min(done + 1, total), finished: false };
};

const sessionDots = (cycle, t) => {
  if (!cycle) return '';
  const { total, done, current, finished } = cycle;
  const dots = Array.from({ length: total }, (_, i) =>
    `<span class="session-dot${i < done ? ' is-done' : ''}"></span>`).join('');
  const label = finished ? t('main.allSessions', { total }) : t('main.session', { current, total });
  // role="img": a label on a plain div is ignored by most screen readers.
  return `<div class="session-dots" role="img" aria-label="${label}">${dots}</div>`;
};

// What the running clock belongs to, big enough to read from across the room. The old label
// was small faded text in the top bar, and a child could not tell a focus block from a break.
// The session number only joins Focus: a break is not a session, and once the round is
// complete the banner says the rest.
const phaseLabel = (timerState, cycle, t) => {
  const mode = PHASE_NAMES[timerState.mode] ? timerState.mode : 'break';
  const session = mode === 'work' && cycle && !cycle.finished
    ? `<span class="phase-session"> · ${t('main.session', { current: cycle.current, total: cycle.total })}</span>`
    : '';
  return `<p class="phase-label phase-${mode}"><span class="phase-name">${t(PHASE_NAMES[mode])}</span>${session}</p>`;
};

// The bell alone was not enough: after the long break the clock just went back to session 1
// and the round looked endless. This stays until she starts again.
const roundBanner = ({ roundComplete, sessionsBeforeLongBreak: total }, t) => {
  if (!roundComplete) return '';
  const text = total > 0 ? t('main.roundComplete', { total }) : t('main.roundCompleteAny');
  return `<p class="round-complete" role="status">${text}</p>`;
};

export const renderMainScreen = (ctx) => {
  // Every string below is a fixed dictionary value with numbers filled in: none comes from
  // the save, so the markup stays as safe as it was with literals.
  const { state, dragon, timerState, theme, t = english } = ctx;
  const reward = ctx.lastReward > 0 ? ctx.lastReward : 0;
  const xp = ctx.xp ?? 0;
  const level = currentLevel(dragon, xp);
  const progress = levelProgress(dragon, xp);
  const cycle = cycleProgress(timerState);
  // The button is always rendered and always calls onLair; whether it opens the room or
  // the offer is routed in app.js. Locked is only presentation, so no second callback.
  const lairLocked = !state.lairUnlocked;
  const justFinishedWork =
    timerState.mode === 'work' && timerState.remaining === 0 && !timerState.running;

  const muted = Boolean(state.muted);
  const section = document.createElement('section');
  section.className = 'screen main';
  section.innerHTML =
    `<header class="top-bar">` +
      `<span class="coin-slot"></span>` +
      // Only fixed strings reach the markup: `muted` comes from the save, so it is read as a
      // boolean here and never interpolated as it is.
      `<button class="icon-btn${muted ? ' is-muted' : ''}" data-action="mute"` +
        ` aria-pressed="${muted ? 'true' : 'false'}"` +
        ` aria-label="${muted ? t('main.unmute') : t('main.mute')}"></button>` +
    `</header>` +
    sessionDots(cycle, t) +
    phaseLabel(timerState, cycle, t) +
    `<p class="timer-display">${fmt(timerState.remaining)}</p>` +
    roundBanner(timerState, t) +
    (reward ? `<p class="session-reward">+${reward} <span class="coin-icon"></span></p>` : '') +
    `<div class="dragon-stage${isBreak(timerState.mode) ? ' resting' : ''}"></div>` +
    `<div class="xp-bar"><div class="xp-fill"></div></div>` +
    `<div class="controls"></div>` +
    `<footer class="nav-bar">` +
      `<button class="icon-btn" data-action="shop" aria-label="${t('main.shop')}"></button>` +
      `<button class="icon-btn${lairLocked ? ' is-locked' : ''}" data-action="lair"` +
        ` aria-label="${lairLocked ? t('main.lairLocked', { price: ctx.lairPrice }) : t('main.lair')}">` +
        // lairPrice is the one new interpolation: a numeric literal from config, never the save.
        (lairLocked ? `<span class="lock-price"><span class="price-coin"></span> ${ctx.lairPrice}</span>` : '') +
      `</button>` +
      `<button class="icon-btn" data-action="record" aria-label="${ctx.questNews ? t('main.recordNews') : t('main.record')}">` +
        (ctx.questNews ? '<span class="news-dot" aria-hidden="true"></span>' : '') +
      `</button>` +
      `<button class="icon-btn" data-action="settings" aria-label="${t('main.settings')}"></button>` +
    `</footer>`;

  section.querySelector('.dragon-stage').appendChild(petButton(ctx, level, stageArt(ctx, level, t), t));

  // Set through the DOM, not as a style attribute in the markup: the content security policy
  // allows no inline styles.
  section.querySelector('.xp-fill').style.width = `${Math.round(progress.ratio * 100)}%`;
  section.querySelector('.coin-slot').replaceWith(coinCounter(state.coins, theme));
  // Back leads to the chooser the child came through; the timer keeps its state meanwhile.
  if (ctx.onBack) section.querySelector('.top-bar').prepend(backButton(ctx.onBack, t));
  section.querySelector('.session-reward .coin-icon')?.appendChild(themedIcon(theme, 'coin'));
  // Always the sound icon: muted is the same speaker with a CSS stroke through it
  // (.icon-btn.is-muted::after), so the symbol stays one thing the child recognises
  // and a theme only has to supply one piece of art for the button.
  section.querySelector('[data-action="mute"]')
    .appendChild(themedIcon(theme, 'sound'));
  section.querySelector('[data-action="shop"]').appendChild(themedIcon(theme, 'shop'));
  section.querySelector('[data-action="lair"]').appendChild(themedIcon(theme, 'lair'));
  section.querySelector('[data-action="record"]').appendChild(themedIcon(theme, 'record'));
  section.querySelector('[data-action="settings"]').appendChild(themedIcon(theme, 'settings'));
  section.querySelector('.lock-price .price-coin')?.appendChild(themedIcon(theme, 'coin'));

  const controls = section.querySelector('.controls');
  if (justFinishedWork) {
    controls.appendChild(button(t('main.breakButton'), 'break', ctx.onBreak, 'primary', themedIcon(theme, 'break')));
  } else if (timerState.running) {
    controls.appendChild(button(t('main.pause'), 'pause', ctx.onPause, 'primary', drawnIcon(PAUSE)));
  } else {
    controls.appendChild(button(idleLabel(timerState, t), 'start', ctx.onStart, 'primary', drawnIcon(PLAY)));
  }
  // A round left half done can be started over, but never by one stray tap: it asks first.
  if (ctx.onReset && !isFreshRound(timerState)) {
    controls.appendChild(button(t('main.reset'), 'reset',
      () => confirmReset(section, ctx.onReset, t), 'secondary', drawnIcon(RESTART)));
  }

  section.querySelector('[data-action="mute"]').addEventListener('click', ctx.onToggleMute);
  section.querySelector('[data-action="shop"]').addEventListener('click', ctx.onShop);
  section.querySelector('[data-action="lair"]').addEventListener('click', ctx.onLair);
  section.querySelector('[data-action="record"]').addEventListener('click', ctx.onRecord);
  section.querySelector('[data-action="settings"]').addEventListener('click', ctx.onSettings);
  return localizeIcons(section, t);
};

// A plain tick only changes the clock. Patching it in place (rather than rebuilding the
// screen) keeps the dragon <img> mounted, so its float/breathe animation is not restarted
// at 0% every second, which read as a jump.
export const updateMainScreen = (section, { timerState }) => {
  const display = section?.querySelector('.timer-display');
  if (display) display.textContent = fmt(timerState.remaining);
};

// Play and pause, drawn rather than typed: the emoji glyphs were taller than the label, which
// pushed the button out of shape, and screen readers read them aloud.
const PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" focusable="false"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22" focusable="false"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
const RESTART = '<svg viewBox="0 0 24 24" width="22" height="22" focusable="false"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" fill="currentColor"/></svg>';

// The same card as the exact-alarms prompt: a title, one line, Yes and No.
const confirmReset = (section, onReset, t) => {
  const overlay = document.createElement('div');
  overlay.className = 'level-up-overlay confirm-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('main.resetTitle'));
  const card = document.createElement('div');
  card.className = 'unlock-card';
  const heading = document.createElement('p');
  heading.className = 'unlock-title';
  heading.textContent = t('main.resetTitle');
  const body = document.createElement('p');
  body.textContent = t('main.resetBody');
  const close = () => overlay.remove();
  card.append(
    heading, body,
    button(t('main.resetYes'), 'confirm-reset', () => { close(); onReset(); }),
    button(t('main.resetNo'), 'cancel-reset', close, 'secondary'),
  );
  overlay.appendChild(card);
  section.appendChild(overlay);
};

const drawnIcon = (svg) => {
  const icon = document.createElement('span');
  icon.className = 'btn-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = svg;
  return icon;
};

const button = (label, action, handler, cls = '', iconNode = null) => {
  const b = document.createElement('button');
  b.className = `big-btn ${cls}`.trim();
  b.dataset.action = action;
  b.textContent = label;
  if (iconNode) b.prepend(iconNode);
  b.addEventListener('click', handler);
  return b;
};
