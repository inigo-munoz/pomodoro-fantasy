import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderMainScreen, FLAP_FRAME_MS } from './mainScreen.js';
import { assetUrl } from './art.js';
import { getDragon } from '../data/dragons.js';
import { resolveTheme } from './theme.js';

const dragon = getDragon('frost');
const base = {
  state: { coins: 30 },
  lairPrice: 50,
  xp: 150,
  dragon,
  onStart: vi.fn(), onPause: vi.fn(), onBreak: vi.fn(),
  onShop: vi.fn(), onSettings: vi.fn(), onToggleMute: vi.fn(),
};

describe('main screen', () => {
  it('shows a Back button that calls onBack when one is given', () => {
    const onBack = vi.fn();
    const el = renderMainScreen({ ...base, timerState: { mode: 'work', remaining: 900, workSeconds: 900 }, onBack });
    el.querySelector('.top-bar .back-btn').click();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('shows no Back button without onBack', () => {
    const el = renderMainScreen({ ...base, timerState: { mode: 'work', remaining: 900, workSeconds: 900 } });
    expect(el.querySelector('.back-btn')).toBeNull();
  });

  // The mute button is built from the save; a value that is not a boolean must not become markup.
  it('never turns the saved mute value into markup', () => {
    const el = renderMainScreen({ ...base, state: { coins: 3, muted: '"><img src=x onerror=alert(1)>' },
      timerState: { mode: 'work', remaining: 900, workSeconds: 900 } });
    expect(el.querySelector('img[src="x"]')).toBeNull();
    expect(el.querySelector('[data-action="mute"]').getAttribute('aria-pressed')).toBe('true');
  });

  it('puts a dot on Record when a quest was done and not yet seen', () => {
    const tState = { mode: 'work', remaining: 900, workSeconds: 900 };
    const fresh = renderMainScreen({ ...base, timerState: tState, questNews: true });
    const btn = fresh.querySelector('[data-action="record"]');
    expect(btn.querySelector('.news-dot')).not.toBeNull();
    expect(btn.getAttribute('aria-label')).toBe('Record, a quest is done');
    const quiet = renderMainScreen({ ...base, timerState: tState });
    expect(quiet.querySelector('.news-dot')).toBeNull();
  });

  // Emoji glyphs (▶ ⏸) are taller than the text, so the button grew and the label sat off
  // centre, and screen readers read the glyph aloud. The icons are drawn, and hidden from them.
  it.each([
    [{ mode: 'work', running: true, remaining: 600, workSeconds: 900 }, 'pause', 'Pause'],
    [{ mode: 'work', running: false, remaining: 900, workSeconds: 900 }, 'start', 'Start studying'],
  ])('labels the control with words and a hidden drawn icon (%#)', (timerState, action, label) => {
    const btn = renderMainScreen({ ...base, timerState }).querySelector(`[data-action="${action}"]`);
    expect(btn.textContent.trim()).toBe(label);
    const icon = btn.querySelector('.btn-icon');
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.querySelector('svg')).not.toBeNull();
  });

  it('shows coins and the current-level dragon image', () => {
    const el = renderMainScreen({
      ...base, timerState: { mode: 'work', remaining: 900, running: false },
    });
    expect(el.querySelector('.coin-counter').textContent).toContain('30');
    // xp 150 → level 2 → baby dragon image (egg=0, baby=100, young=300, adult=600)
    const img = el.querySelector('img.dragon-art.art-img');
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toContain('frost-baby.webp');
  });

  it('formats the remaining time as mm:ss', () => {
    const el = renderMainScreen({
      ...base, timerState: { mode: 'work', remaining: 65, running: true },
    });
    expect(el.querySelector('.timer-display').textContent).toBe('01:05');
  });

  it('shows the Break button only when a work block just completed', () => {
    const el = renderMainScreen({
      ...base, timerState: { mode: 'work', remaining: 0, running: false },
    });
    const breakBtn = el.querySelector('[data-action="break"]');
    expect(breakBtn).not.toBeNull();
    breakBtn.click();
    expect(base.onBreak).toHaveBeenCalled();
  });

  it('shows Pause while running and calls onPause', () => {
    const el = renderMainScreen({
      ...base, timerState: { mode: 'work', remaining: 800, running: true },
    });
    const pause = el.querySelector('[data-action="pause"]');
    expect(pause).not.toBeNull();
    pause.click();
    expect(base.onPause).toHaveBeenCalled();
  });

  it('renders themed UI icons from the theme', () => {
    const theme = { icons: { coin: '/art/icons/coin.webp', shop: '/art/icons/shop.webp',
      settings: '/art/icons/settings.webp', mute: '/art/icons/mute.webp', break: '☕' }, foods: {} };
    const el = renderMainScreen({
      ...base, theme, timerState: { mode: 'work', remaining: 900, running: false },
    });
    const shopIcon = el.querySelector('[data-action="shop"] img.art-img');
    expect(shopIcon).not.toBeNull();
    expect(shopIcon.getAttribute('src')).toBe(assetUrl('/art/icons/shop.webp'));
  });

  describe('idle control label', () => {
    const label = (timerState) => {
      const el = renderMainScreen({ ...base, timerState: { workSeconds: 900, ...timerState } });
      return el.querySelector('.controls');
    };

    it('offers Resume break for a paused break', () => {
      const controls = label({ mode: 'break', remaining: 100, running: false });
      expect(controls.textContent).toContain('Resume break');
      expect(controls.textContent).not.toContain('Start studying');
      expect(controls.querySelector('[data-action="start"]')).not.toBeNull();
    });

    it('offers Keep studying for a paused, partly-spent work block', () => {
      const controls = label({ mode: 'work', remaining: 500, running: false });
      expect(controls.textContent).toContain('Keep studying');
      expect(controls.querySelector('[data-action="start"]')).not.toBeNull();
    });

    it('still offers Start studying for a fresh work block', () => {
      const controls = label({ mode: 'work', remaining: 900, running: false });
      expect(controls.textContent).toContain('Start studying');
      expect(controls.querySelector('[data-action="start"]')).not.toBeNull();
    });
  });

  describe('session reward', () => {
    const render = (lastReward) => renderMainScreen({
      ...base, lastReward, timerState: { mode: 'work', remaining: 0, running: false },
    });

    it('shows the amount earned when lastReward is positive', () => {
      const reward = render(25).querySelector('.session-reward');
      expect(reward).not.toBeNull();
      expect(reward.textContent).toContain('+25');
    });

    it.each([null, undefined, 0])('renders nothing for lastReward %s', (value) => {
      expect(render(value).querySelector('.session-reward')).toBeNull();
    });
  });
  describe('layout order', () => {
    const order = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const render = (mode, lastReward = 0) => renderMainScreen({
      ...base, lastReward, timerState: { mode, remaining: 0, running: false },
    });

    it.each(['work', 'break'])('puts the timer before the dragon stage in %s mode', (mode) => {
      const el = render(mode);
      expect(order(el.querySelector('.timer-display'), el.querySelector('.dragon-stage'))).toBe(true);
    });

    it('puts the session reward before the dragon stage', () => {
      const el = render('work', 25);
      expect(order(el.querySelector('.timer-display'), el.querySelector('.session-reward'))).toBe(true);
      expect(order(el.querySelector('.session-reward'), el.querySelector('.dragon-stage'))).toBe(true);
    });

    it('keeps the XP bar right after the dragon stage', () => {
      const el = render('work');
      expect(el.querySelector('.dragon-stage').nextElementSibling).toBe(el.querySelector('.xp-bar'));
    });

    // Frost needs 100 XP for level 2 and 300 for level 3; the base context gives it 150.
    it('says under the bar how much XP this level has and how much is left', () => {
      const el = render('work');
      expect(el.querySelector('.xp-bar').nextElementSibling.textContent).toBe('50 / 200 XP · 150 to level 3');
      const bar = el.querySelector('.xp-bar');
      expect(bar.getAttribute('role')).toBe('progressbar');
      expect(bar.getAttribute('aria-valuenow')).toBe('50');
      expect(bar.getAttribute('aria-valuemax')).toBe('200');
    });

    it('says top level instead of numbers once the creature is grown', () => {
      const el = renderMainScreen({ ...base, xp: 900, timerState: { mode: 'work', remaining: 900, workSeconds: 900 } });
      expect(el.querySelector('.xp-label').textContent).toBe('Top level');
      expect(el.querySelector('.xp-fill').style.width).toBe('100%');
    });
  });

  describe('dragon stage art', () => {
    const theme = { icons: { break: '/art/icons/break.webp' }, foods: {} };
    const stage = (mode) => renderMainScreen({
      ...base, theme, timerState: { mode, remaining: 100, running: false },
    }).querySelector('.dragon-stage');

    it('keeps the player\'s own dragon on screen during a break, marked as resting', () => {
      // Swapping in the theme's sleeping-baby art made an egg look like it hatched when
      // the break began and reverted when it ended, and would show a baby to a player
      // who had raised an adult.
      const el = stage('break');
      const img = el.querySelector('img.dragon-art.alive.resting');
      expect(img).not.toBeNull();
      expect(img.getAttribute('src')).toBe(assetUrl('/art/dragons/frost-baby-sleep.webp'));
      expect(img.getAttribute('alt')).toBe(`${dragon.name} is resting`);
      expect(el.innerHTML).not.toContain('break.webp');
    });

    it('marks the stage as resting so the break can be shown without changing the art', () => {
      expect(stage('break').classList.contains('resting')).toBe(true);
      expect(stage('work').classList.contains('resting')).toBe(false);
    });

    it('shows the current level art, not the break art, while working', () => {
      const el = stage('work');
      expect(el.querySelector('img.dragon-art').getAttribute('src')).toContain('frost-baby.webp');
      expect(el.innerHTML).not.toContain('break.webp');
    });
  });
});

describe('mute button state', () => {
  const base = {
    state: { coins: 0, muted: false },
    lairPrice: 50,
    dragon: getDragon('frost'),
    xp: 0,
    timerState: { mode: 'work', remaining: 900, workSeconds: 900, running: false },
    lastReward: 0,
  };

  it('reads as not muted when sound is on', () => {
    const el = renderMainScreen({ ...base });
    const btn = el.querySelector('[data-action="mute"]');
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.getAttribute('aria-label')).toBe('Mute');
    expect(btn.classList.contains('is-muted')).toBe(false);
  });

  it('keeps the same speaker art in both states, because muted is a stroke over it', () => {
    const frost = { icons: { mute: '/art/icons/mute.webp', sound: '/art/icons/sound.webp' } };

    const on = renderMainScreen({ ...base, theme: frost });
    const off = renderMainScreen({ ...base, state: { coins: 0, muted: true }, theme: frost });

    // One symbol, not two: the separately drawn crossed-out art is never used for the
    // button any more, even for a theme that still ships it.
    expect(on.querySelector('[data-action="mute"] img').getAttribute('src'))
      .toBe(assetUrl('/art/icons/sound.webp'));
    expect(off.querySelector('[data-action="mute"] img').getAttribute('src'))
      .toBe(assetUrl('/art/icons/sound.webp'));

    // The muted state rides on the class, which is what .icon-btn.is-muted::after strokes.
    expect(off.querySelector('[data-action="mute"]').classList.contains('is-muted')).toBe(true);
  });

  it('falls back to the default emoji for a theme with no sound art, never the wrong symbol', () => {
    // A theme that only has the crossed-out speaker must not use it to mean "sound on".
    const partial = { icons: { mute: '/art/icons/blaze-mute.webp' } };
    const el = renderMainScreen({ ...base, theme: partial });
    const btn = el.querySelector('[data-action="mute"]');
    expect(btn.querySelector('img')).toBeNull();
    expect(btn.textContent).toContain('🔊');
  });

  it('reads as muted when sound is off, so the button shows its own state', () => {
    const el = renderMainScreen({ ...base, state: { coins: 0, muted: true } });
    const btn = el.querySelector('[data-action="mute"]');
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(btn.getAttribute('aria-label')).toBe('Unmute');
    expect(btn.classList.contains('is-muted')).toBe(true);
  });
});

describe('lair navigation', () => {
  it('offers exactly one lair button in the nav bar, with an icon, that calls onLair', () => {
    const onLair = vi.fn();
    const el = renderMainScreen({
      ...base, onLair, timerState: { mode: 'work', remaining: 900, running: false },
    });
    const buttons = el.querySelectorAll('.nav-bar [data-action="lair"]');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent.trim()).not.toBe('');
    buttons[0].click();
    expect(onLair).toHaveBeenCalledTimes(1);

    // The existing destinations are untouched; the record sits after the lair.
    const actions = [...el.querySelectorAll('.nav-bar [data-action]')].map((b) => b.dataset.action);
    expect(actions).toEqual(['shop', 'lair', 'record', 'settings']);
  });

  describe('lock state', () => {
    const timerState = { mode: 'work', remaining: 900, running: false };

    it('shows a locked button with the price, and still calls onLair', () => {
      const onLair = vi.fn();
      const el = renderMainScreen({ ...base, onLair, timerState });
      const buttons = el.querySelectorAll('[data-action="lair"]');
      expect(buttons).toHaveLength(1);
      const btn = buttons[0];
      expect(btn.classList.contains('is-locked')).toBe(true);
      expect(btn.querySelector('.lock-price').textContent).toContain('50');
      expect(btn.getAttribute('aria-label')).toBe('Lair, locked, 50 coins');
      btn.click();
      expect(onLair).toHaveBeenCalledTimes(1);
      const actions = [...el.querySelectorAll('.nav-bar [data-action]')].map((b) => b.dataset.action);
      expect(actions).toEqual(['shop', 'lair', 'record', 'settings']);
    });

    it('shows no lock and no price once unlocked, and still calls onLair', () => {
      const onLair = vi.fn();
      const el = renderMainScreen({
        ...base, onLair, timerState, state: { ...base.state, lairUnlocked: true },
      });
      const buttons = el.querySelectorAll('[data-action="lair"]');
      expect(buttons).toHaveLength(1);
      const btn = buttons[0];
      expect(btn.classList.contains('is-locked')).toBe(false);
      expect(btn.querySelector('.lock-price')).toBeNull();
      expect(btn.textContent).not.toContain('50');
      expect(btn.getAttribute('aria-label')).toBe('Lair');
      btn.click();
      expect(onLair).toHaveBeenCalledTimes(1);
      const actions = [...el.querySelectorAll('.nav-bar [data-action]')].map((b) => b.dataset.action);
      expect(actions).toEqual(['shop', 'lair', 'record', 'settings']);
    });
  });
});

describe('record navigation', () => {
  it('offers exactly one record button in the nav bar, with an icon, that calls onRecord', () => {
    const onRecord = vi.fn();
    const el = renderMainScreen({
      ...base, onRecord, timerState: { mode: 'work', remaining: 900, running: false },
    });
    const buttons = el.querySelectorAll('.nav-bar [data-action="record"]');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent.trim()).not.toBe('');
    buttons[0].click();
    expect(onRecord).toHaveBeenCalledTimes(1);
  });
});

describe('long break and cycle progress', () => {
  const timer = (over) => ({
    mode: 'work', remaining: 100, running: false,
    sessionsBeforeLongBreak: 4, completedWork: 0, ...over,
  });
  const render = (over) => renderMainScreen({ ...base, timerState: timer(over) });
  const dots = (el) => [...el.querySelectorAll('.session-dot')];

  // The names match the Settings screen: Focus Time, Break Time, Long Break Time.
  const label = (over) => render(over).querySelector('.phase-label');

  it('names the phase above the clock with the settings names', () => {
    expect(label({ mode: 'work', completedWork: 0 }).textContent).toBe('Focus · Session 1 of 4');
    expect(label({ mode: 'break', completedWork: 1 }).textContent).toBe('Break');
    expect(label({ mode: 'longBreak', completedWork: 4 }).textContent).toBe('Long Break');
  });

  it('numbers the focus session the same way the dots do', () => {
    expect(label({ completedWork: 6 }).textContent).toBe('Focus · Session 3 of 4');
    expect(label({ completedWork: 8, running: true, remaining: 50 }).textContent)
      .toBe('Focus · Session 1 of 4');
  });

  it('just says Focus when there is no cycle to count', () => {
    expect(label({ sessionsBeforeLongBreak: 0 }).textContent).toBe('Focus');
    expect(label({ sessionsBeforeLongBreak: undefined }).textContent).toBe('Focus');
  });

  it('just says Focus once the round is complete: the banner says the rest', () => {
    expect(label({ completedWork: 4, roundComplete: true }).textContent).toBe('Focus');
  });

  it('marks each phase with its own class so breaks can look different', () => {
    expect(label({ mode: 'work' }).classList.contains('phase-work')).toBe(true);
    expect(label({ mode: 'break' }).classList.contains('phase-break')).toBe(true);
    expect(label({ mode: 'longBreak' }).classList.contains('phase-longBreak')).toBe(true);
  });

  it('sits directly above the clock, out of the top bar', () => {
    const el = render({});
    expect(el.querySelector('.timer-display').previousElementSibling.classList.contains('phase-label'))
      .toBe(true);
    expect(el.querySelector('.top-bar .phase-label, .top-bar .mode-label')).toBeNull();
    expect(el.querySelector('.top-bar').children).toHaveLength(2);
  });

  it('keeps the resting dragon during a long break', () => {
    const el = render({ mode: 'longBreak', completedWork: 4 });
    expect(el.querySelector('.dragon-stage').classList.contains('resting')).toBe(true);
    const img = el.querySelector('img.dragon-art.alive.resting');
    expect(img).not.toBeNull();
    expect(img.getAttribute('alt')).toBe(`${dragon.name} is resting`);
  });

  it('offers Resume break for a paused long break', () => {
    const el = render({ mode: 'longBreak', completedWork: 4 });
    expect(el.querySelector('.controls').textContent).toContain('Resume break');
  });

  it('shows one dot per session, none filled at the start of a cycle', () => {
    const el = render({ completedWork: 0 });
    expect(dots(el)).toHaveLength(4);
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(0);
    expect(el.querySelector('.session-dots').getAttribute('aria-label')).toBe('Session 1 of 4');
  });

  it('fills the dots for the work blocks finished in this cycle', () => {
    const el = render({ completedWork: 6 });
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(2);
    expect(el.querySelector('.session-dots').getAttribute('aria-label')).toBe('Session 3 of 4');
  });

  it('fills every dot when the long break is due or running', () => {
    expect(render({ mode: 'longBreak', completedWork: 8 })
      .querySelectorAll('.session-dot.is-done')).toHaveLength(4);
  });

  it('starts a new cycle after the long break: an idle work block shows no filled dots', () => {
    const el = render({ mode: 'work', completedWork: 4 });
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(0);
    expect(el.querySelector('.session-dots').getAttribute('aria-label')).toBe('Session 1 of 4');
  });

  it('starts a new cycle after the long break: a running work block shows no filled dots', () => {
    const el = render({ mode: 'work', completedWork: 8, running: true, remaining: 50 });
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(0);
    expect(el.querySelector('.session-dots').getAttribute('aria-label')).toBe('Session 1 of 4');
  });

  it('renders no dots when the cycle length is unknown or not positive', () => {
    expect(render({ sessionsBeforeLongBreak: 0 }).querySelector('.session-dots')).toBeNull();
    expect(render({ sessionsBeforeLongBreak: undefined }).querySelector('.session-dots')).toBeNull();
  });
});

describe('a complete round', () => {
  const timer = (over) => ({
    mode: 'work', remaining: 100, running: false, workSeconds: 100,
    sessionsBeforeLongBreak: 4, completedWork: 4, ...over,
  });
  const render = (over) => renderMainScreen({ ...base, timerState: timer(over) });

  it('announces the finished round beside the clock', () => {
    const banner = render({ roundComplete: true }).querySelector('.round-complete');
    expect(banner).not.toBeNull();
    expect(banner.getAttribute('role')).toBe('status');
    expect(banner.textContent).toBe('Round complete! You finished all 4 sessions.');
  });

  it('shows the finished round as every dot filled', () => {
    const el = render({ roundComplete: true });
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(4);
    expect(el.querySelector('.session-dots').getAttribute('aria-label')).toBe('All 4 sessions done');
  });

  it('offers to start a new round', () => {
    const controls = render({ roundComplete: true }).querySelector('.controls');
    expect(controls.textContent).toContain('Start a new round');
  });

  it('shows no banner in the middle of a round', () => {
    const el = render({ roundComplete: false });
    expect(el.querySelector('.round-complete')).toBeNull();
    expect(el.querySelector('.controls').textContent).toContain('Start studying');
  });
});

describe('a finished work block counts the moment the bell rings', () => {
  const timer = (over) => ({
    mode: 'work', remaining: 100, running: false,
    sessionsBeforeLongBreak: 4, completedWork: 0, ...over,
  });
  const render = (over) => renderMainScreen({ ...base, timerState: timer(over) });
  const parked = (over) => render({ remaining: 0, running: false, ...over });

  it('fills the dot while the block waits at zero, before Break is tapped', () => {
    const el = parked({ completedWork: 0 });
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(1);
    expect(el.querySelector('.session-dots').getAttribute('aria-label')).toBe('Session 2 of 4');
  });

  it('fills every dot when the last block of the cycle waits at zero', () => {
    const el = parked({ completedWork: 3 });
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(4);
    expect(el.querySelector('.session-dots').getAttribute('aria-label')).toBe('Session 4 of 4');
  });

  it('does not count a running work block that merely shows zero seconds left', () => {
    const el = render({ completedWork: 1, remaining: 0, running: true });
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(1);
  });

  it('does not count a break parked at zero', () => {
    const el = parked({ mode: 'break', completedWork: 1 });
    expect(el.querySelectorAll('.session-dot.is-done')).toHaveLength(1);
  });

  it('has no screen title: the top bar and the dragon already say where you are', () => {
    const el = renderMainScreen({
      ...base, timerState: { mode: 'work', remaining: 900, running: false },
    });
    expect(el.querySelector('.screen-title')).toBeNull();
  });
});

describe('main screen nav bar names', () => {
  const timerState = { mode: 'work', remaining: 900, running: false };

  // An icon-only button is announced as "button" unless it carries a name; art or emoji alike.
  it.each([
    ['themed art', resolveTheme(dragon.themeId)],
    ['the emoji fallback', undefined],
  ])('gives every nav button a non-empty accessible name with %s', (_label, theme) => {
    const el = renderMainScreen({ ...base, theme, timerState });
    const buttons = [...el.querySelectorAll('.nav-bar [data-action]')];
    expect(buttons.map((b) => b.dataset.action)).toEqual(['shop', 'lair', 'record', 'settings']);
    for (const b of buttons) {
      expect((b.getAttribute('aria-label') ?? '').trim()).not.toBe('');
    }
    expect(el.querySelector('[data-action="shop"]').getAttribute('aria-label')).toBe('Shop');
    expect(el.querySelector('[data-action="settings"]').getAttribute('aria-label')).toBe('Settings');
  });
});

describe('petting the dragon', () => {
  const XP = { 1: 0, 2: 100, 3: 300, 4: 600 };
  // Pinned to the derived paths so these tests do not depend on the shipped data, plus a
  // dragon with no sleep or flap art for the fallbacks.
  const bare = {
    ...dragon,
    levels: dragon.levels.map(({ sleepImage, flapImage, ...lvl }) => lvl),
  };
  const artful = {
    ...dragon,
    levels: dragon.levels.map((lvl) => ({
      ...lvl,
      ...(lvl.level > 1 ? { sleepImage: lvl.image.replace('.webp', '-sleep.webp') } : {}),
      ...(lvl.level === 4 ? { flapImage: lvl.image.replace('.webp', '-flap.webp') } : {}),
    })),
  };
  const render = ({ level, mode = 'work', d = dragon }) => renderMainScreen({
    ...base, dragon: d, xp: XP[level], timerState: { mode, remaining: 100, running: false },
  });
  const pet = (el) => el.querySelector('.dragon-stage button.dragon-pet');
  const end = (node) => node.dispatchEvent(new Event('animationend', { bubbles: true }));

  it('makes the dragon a button named for petting it', () => {
    const btn = pet(render({ level: 2 }));
    expect(btn).not.toBeNull();
    expect(btn.getAttribute('type')).toBe('button');
    expect(btn.getAttribute('aria-label')).toBe(`Pet ${dragon.name}`);
    expect(btn.querySelector('img.dragon-art.alive')).not.toBeNull();
  });

  it.each([
    [1, 'pet-wobble'], [2, 'pet-hop'], [3, 'pet-roar'], [4, 'pet-flap'],
  ])('reacts at level %i with %s', (level, cls) => {
    const btn = pet(render({ level }));
    btn.click();
    expect(btn.classList.contains(cls)).toBe(true);
  });

  describe('the roar breath', () => {
    const fiery = { ...dragon, breath: '🔥' };
    const breath = (btn) => btn.querySelectorAll('.pet-breath');

    it('spits the dragon\'s own breath when the young dragon roars', () => {
      const btn = pet(render({ level: 3, d: fiery }));
      btn.click();
      expect(breath(btn)).toHaveLength(1);
      expect(breath(btn)[0].textContent).toBe('🔥');
      expect(breath(btn)[0].getAttribute('aria-hidden')).toBe('true');
    });

    it('clears the breath when the roar ends', () => {
      const btn = pet(render({ level: 3, d: fiery }));
      btn.click();
      end(btn);
      expect(breath(btn)).toHaveLength(0);
    });

    it('keeps a single breath when tapped mid-roar', () => {
      const btn = pet(render({ level: 3, d: fiery }));
      btn.click();
      btn.click();
      expect(breath(btn)).toHaveLength(1);
    });

    it.each([[2, 'work'], [4, 'work'], [3, 'break']])(
      'spits nothing at level %i during %s', (level, mode) => {
        const btn = pet(render({ level, mode, d: fiery }));
        btn.click();
        expect(breath(btn)).toHaveLength(0);
      },
    );

    it('roars without a breath for a dragon that has none', () => {
      const btn = pet(render({ level: 3, d: { ...dragon, breath: undefined } }));
      btn.click();
      expect(btn.classList.contains('pet-roar')).toBe(true);
      expect(breath(btn)).toHaveLength(0);
    });
  });

  it('removes the reaction when its animation ends, so it can play again', () => {
    const btn = pet(render({ level: 2 }));
    btn.click();
    end(btn);
    expect(btn.classList.contains('pet-hop')).toBe(false);
    btn.click();
    expect(btn.classList.contains('pet-hop')).toBe(true);
  });

  it('ignores animationend bubbling up from the art inside', () => {
    const btn = pet(render({ level: 2 }));
    btn.click();
    end(btn.querySelector('img'));
    expect(btn.classList.contains('pet-hop')).toBe(true);
  });

  it('restarts cleanly when tapped mid-reaction', () => {
    const btn = pet(render({ level: 3 }));
    btn.click();
    btn.click();
    expect([...btn.classList].filter((c) => c.startsWith('pet-'))).toEqual(['pet-roar']);
  });

  it('shows the sleeping art of the same stage during a break', () => {
    const img = render({ level: 3, mode: 'break', d: artful }).querySelector('.dragon-stage img');
    expect(img.getAttribute('src')).toBe(assetUrl('/art/dragons/frost-young-sleep.webp'));
    expect(img.classList.contains('resting')).toBe(true);
    expect(img.getAttribute('alt')).toBe(`${dragon.name} is resting`);
  });

  it('keeps the awake art while working even when sleeping art exists', () => {
    const img = render({ level: 3, d: artful }).querySelector('.dragon-stage img');
    expect(img.getAttribute('src')).toBe(assetUrl('/art/dragons/frost-young.webp'));
  });

  it('falls back to the normal art in a break when there is no sleeping art', () => {
    const img = render({ level: 3, mode: 'break', d: bare }).querySelector('.dragon-stage img');
    expect(img.getAttribute('src')).toBe(assetUrl('/art/dragons/frost-young.webp'));
  });

  it('only stirs a sleeping dragon, whatever its stage', () => {
    const btn = pet(render({ level: 4, mode: 'break', d: artful }));
    btn.click();
    expect(btn.classList.contains('pet-stir')).toBe(true);
    expect(btn.classList.contains('pet-flap')).toBe(false);
  });

  describe('the adult wing flap', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const adult = assetUrl('/art/dragons/frost-adult.webp');
    const flap = assetUrl('/art/dragons/frost-adult-flap.webp');

    it('alternates the wings-up frame and lands on the normal art', () => {
      const btn = pet(render({ level: 4, d: artful }));
      const img = btn.querySelector('img');
      btn.click();
      const seen = [];
      for (let i = 0; i < 6; i += 1) {
        vi.advanceTimersByTime(FLAP_FRAME_MS);
        seen.push(img.getAttribute('src'));
      }
      expect(seen.slice(0, 4)).toEqual([flap, adult, flap, adult]);
      expect(img.getAttribute('src')).toBe(adult);
    });

    it('restores the normal art when the animation ends mid-flap', () => {
      const btn = pet(render({ level: 4, d: artful }));
      const img = btn.querySelector('img');
      btn.click();
      vi.advanceTimersByTime(FLAP_FRAME_MS);
      expect(img.getAttribute('src')).toBe(flap);
      end(btn);
      expect(img.getAttribute('src')).toBe(adult);
      vi.advanceTimersByTime(1000);
      expect(img.getAttribute('src')).toBe(adult);
    });

    it('only lifts when there is no wings-up frame', () => {
      const btn = pet(render({ level: 4, d: bare }));
      const img = btn.querySelector('img');
      btn.click();
      vi.advanceTimersByTime(1000);
      expect(btn.classList.contains('pet-flap')).toBe(true);
      expect(img.getAttribute('src')).toBe(adult);
    });

    it('never swaps frames on a sleeping adult', () => {
      const btn = pet(render({ level: 4, mode: 'break', d: artful }));
      const img = btn.querySelector('img');
      const before = img.getAttribute('src');
      btn.click();
      vi.advanceTimersByTime(FLAP_FRAME_MS);
      expect(img.getAttribute('src')).toBe(before);
    });
  });
});

describe('main screen for screen readers', () => {
  it('names the session dots as one picture', () => {
    const el = renderMainScreen({ ...base, timerState: { mode: 'work', remaining: 900, workSeconds: 900, sessionsBeforeLongBreak: 4, completedWork: 1 } });
    expect(el.querySelector('.session-dots').getAttribute('role')).toBe('img');
  });

  describe('start the round over', () => {
    const longBreak = {
      mode: 'longBreak', running: false, remaining: 400, workSeconds: 900,
      completedWork: 4, sessionsBeforeLongBreak: 4,
    };
    const render = (timerState, onReset = vi.fn()) => renderMainScreen({ ...base, timerState, onReset });

    it('offers no reset on a fresh round', () => {
      const el = render({ mode: 'work', running: false, remaining: 900, workSeconds: 900,
        completedWork: 0, sessionsBeforeLongBreak: 4 });
      expect(el.querySelector('[data-action="reset"]')).toBeNull();
    });

    it('offers it for a round left in the long break, while running too', () => {
      expect(render(longBreak).querySelector('[data-action="reset"]')).not.toBeNull();
      expect(render({ ...longBreak, mode: 'work', running: true, completedWork: 2 })
        .querySelector('[data-action="reset"]')).not.toBeNull();
    });

    it('asks first, and only Yes starts over', () => {
      const onReset = vi.fn();
      const el = render(longBreak, onReset);
      el.querySelector('[data-action="reset"]').click();
      const dialog = el.querySelector('[role="dialog"]');
      expect(dialog.textContent).toContain('Start again from session 1?');
      expect(onReset).not.toHaveBeenCalled();

      dialog.querySelector('[data-action="cancel-reset"]').click();
      expect(el.querySelector('[role="dialog"]')).toBeNull();
      expect(onReset).not.toHaveBeenCalled();

      el.querySelector('[data-action="reset"]').click();
      el.querySelector('[data-action="confirm-reset"]').click();
      expect(onReset).toHaveBeenCalledOnce();
      expect(el.querySelector('[role="dialog"]')).toBeNull();
    });
  });
});

