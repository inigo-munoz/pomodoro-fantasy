import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

// jsdom computes no layout, so the 48px touch floor is proven by reading the shipped rules.
const css = readFileSync('src/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const rulesFor = (selector) =>
  [...css.matchAll(/\s*([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].split(',').map((s) => s.trim()).includes(selector))
    .map((m) => m[2]);

describe('48px touch floor', () => {
  it('has one .back-btn rule, carrying the floor, and no per-screen override', () => {
    const rules = rulesFor('.back-btn');
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatch(/min-height:\s*48px/);
    expect(rules[0]).toMatch(/min-width:\s*48px/);
    expect(css).not.toMatch(/\.settings\s+\.back-btn/);
  });

  it('keeps the screen-bar alignment rule for Back', () => {
    expect(rulesFor('.screen-bar .back-btn').join(' ')).toMatch(/align-self:\s*auto/);
  });

  it('gives every dragon card a 48px minimum height', () => {
    const rules = rulesFor('.dragon-choice');
    expect(rules.some((r) => /min-height:\s*48px/.test(r))).toBe(true);
  });
});

describe('no dead rules', () => {
  it('keeps exactly one .screen.title justify-content, and no .shelf-tag', () => {
    const centred = rulesFor('.screen.title').filter((r) => /justify-content/.test(r));
    expect(centred).toHaveLength(1);
    expect(css).not.toMatch(/shelf-tag/);
  });
});

describe('the lair dragon stands clear of the floor slots', () => {
  // Geometry pinned from the stylesheet itself: the dragon's box must end above the top edge
  // of the floor slots, or its feet and tail hide whatever the child placed there. Earlier the
  // box ran 22% + 56% = 78% down a room whose floor slots start at 73%, and the bed, the
  // cushion and the pet were partly behind it. jsdom computes no layout; the CSS is the fact.
  const pct = (rule, prop) => Number(new RegExp(`${prop}:\\s*([\\d.]+)%`).exec(rule)?.[1]);
  const rule = (selector) => css.split('\n').find((line) => line.startsWith(selector)) ?? '';

  it('ends above the floor slots', () => {
    const dragon = rule('.lair-room > .dragon-art');
    const slot = rule('.lair-slot {');
    const floor = rule('.lair-slot[data-slot="floorLeft"]');
    const dragonBottom = pct(dragon, 'top') + pct(dragon, 'height');
    const floorTop = 100 - pct(floor, 'bottom') - pct(slot, 'height');
    expect(dragonBottom).toBeLessThanOrEqual(floorTop);
  });

  it('stays centred', () => {
    const dragon = rule('.lair-room > .dragon-art');
    expect(pct(dragon, 'left') * 2 + pct(dragon, 'width')).toBe(100);
  });

  // The slots come after the creature in the room, so without a stacking order they paint over
  // it wherever they overlap (the wall piece reaches into its box).
  it('paints the creature above every furniture slot', () => {
    const z = (r) => Number(/z-index:\s*(\d+)/.exec(r)?.[1]);
    expect(z(rule('.lair-room > .dragon-art'))).toBeGreaterThan(z(rule('.lair-slot {')));
  });
});

// Movement was too quick for a creature meant to look calm: the idle float and breathe are long
// and soft, and a pet reaction plays out slowly enough to be seen.
describe('calm motion', () => {
  const seconds = (selector, name) => {
    const m = new RegExp(`${name}\\s+([\\d.]+)s`).exec(rulesFor(selector).join(' '));
    return Number(m?.[1]);
  };

  it('floats and breathes slowly when idle, and slower still when resting', () => {
    expect(seconds('.dragon-art.alive', 'float')).toBeGreaterThanOrEqual(5);
    expect(seconds('.dragon-art.alive', 'breathe')).toBeGreaterThanOrEqual(4);
    expect(seconds('.dragon-art.resting.alive', 'float')).toBeGreaterThan(seconds('.dragon-art.alive', 'float'));
  });

  it.each(['pet-wobble', 'pet-hop', 'pet-roar', 'pet-flap', 'pet-stir'])('lets %s last long enough to read', (name) => {
    expect(seconds(`.dragon-pet.${name}`, name)).toBeGreaterThanOrEqual(0.9);
  });
});

describe('petting the dragon', () => {
  const reactions = ['pet-wobble', 'pet-hop', 'pet-roar', 'pet-flap', 'pet-stir'];

  it.each(reactions)('ships a keyframe set for %s', (name) => {
    expect(css).toMatch(new RegExp(`@keyframes\\s+${name}\\s*\\{`));
    expect(rulesFor(`.dragon-pet.${name}`).join(' ')).toMatch(new RegExp(`animation:[^;]*${name}`));
  });

  // The young dragon used to spin around, which read as a stunt, not a reaction. It roars
  // instead: it draws breath (shrinks), then bursts out bigger, all without turning.
  it('makes the young dragon roar in place: a breath in, then a burst', () => {
    const roar = /@keyframes\s+pet-roar\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    const scales = [...roar.matchAll(/scale\(([\d.]+)\)/g)].map((m) => Number(m[1]));
    const inhale = scales.findIndex((v) => v < 1);
    expect(inhale).toBeGreaterThanOrEqual(0);
    expect(scales.slice(inhale).some((v) => v > 1)).toBe(true);
    expect(roar).not.toMatch(/rotate/);
  });

  it('blows the breath out of the roaring dragon and hides it under reduced motion', () => {
    expect(css).toMatch(/@keyframes\s+pet-breath\s*\{/);
    expect(rulesFor('.pet-breath').join(' ')).toMatch(/animation:[^;]*pet-breath/);
    const block = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(block).toMatch(/\.pet-breath\s*\{\s*display:\s*none/);
  });

  it('calms every reaction under reduced motion', () => {
    const block = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    for (const name of reactions) expect(block).toContain(`.dragon-pet.${name}`);
  });

  it('strips the button chrome and keeps a visible focus ring', () => {
    const rule = rulesFor('.dragon-pet').join(' ');
    expect(rule).toMatch(/background:\s*none/);
    expect(rule).toMatch(/border:\s*(none|0)/);
    expect(rule).toMatch(/cursor:\s*pointer/);
    expect(rulesFor('.dragon-pet:focus-visible').join(' ')).toMatch(/outline:/);
  });
});

// A coin is taller than its number: on the text baseline the number sat at the coin's foot.
describe('coin amounts', () => {
  it.each(['.coin-counter', '.session-reward', '.quest-reward'])('centres the number on the coin in %s', (selector) => {
    const rule = rulesFor(selector).join(' ');
    expect(rule).toMatch(/display:\s*inline-flex/);
    expect(rule).toMatch(/align-items:\s*center/);
  });
});

describe('timer controls', () => {
  it('centre their icon and label on one line', () => {
    const rule = rulesFor('.controls .big-btn').join(' ');
    expect(rule).toMatch(/display:\s*inline-flex/);
    expect(rule).toMatch(/align-items:\s*center/);
  });
});

describe('installed app on a phone or tablet', () => {
  it('keeps content clear of the status bar and the gesture bar', () => {
    const rule = rulesFor('.screen').join(' ');
    expect(rule).toMatch(/env\(safe-area-inset-top\)/);
    expect(rule).toMatch(/env\(safe-area-inset-bottom\)/);
  });

  it('sizes screens to the visible height, not the height behind the browser bars', () => {
    expect(rulesFor('.screen').join(' ')).toMatch(/min-height:\s*100dvh/);
  });

  it('shows where keyboard focus is on every button', () => {
    expect(rulesFor('button:focus-visible').join(' ')).toMatch(/outline:/);
  });

  it('keeps lair shelf text readable for a young reader', () => {
    for (const sel of ['.shelf-label', '.shelf-item .food-name', '.shelf-item .food-price']) {
      const size = Number(rulesFor(sel).join(' ').match(/font-size:\s*([\d.]+)rem/)[1]);
      expect(size, sel).toBeGreaterThanOrEqual(0.85);
    }
  });
});

describe('index.html', () => {
  const html = readFileSync('index.html', 'utf8');
  it('colours the system bars to match the app', () => {
    expect(html).toMatch(/<meta name="theme-color" content="#[0-9a-f]{6}">/i);
  });
});

describe('reduced motion', () => {
  it('also stills the xp bar and the card press', () => {
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce) {'));
    expect(block).toMatch(/\.xp-fill[^{]*\{[^}]*transition:\s*none/);
    expect(block).toMatch(/\.food-card[^{]*\{[^}]*transition:\s*none/);
  });
});

describe('page structure', () => {
  it('puts the app in the main landmark', () => {
    expect(readFileSync('index.html', 'utf8')).toMatch(/<main id="app"><\/main>/);
  });
});
