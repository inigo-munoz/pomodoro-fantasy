import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderSettingsScreen } from './settingsScreen.js';
import { config } from '../data/config.js';
import { createTranslator } from '../i18n/i18n.js';

const full = {
  workMinutes: 15, breakMinutes: 5, longBreakMinutes: 15, sessionsBeforeLongBreak: 4, musicStyle: 'cozy',
};
const { customRange, sessionsRange } = config.durations;

const render = (overrides = {}, handlers = {}) =>
  renderSettingsScreen({
    settings: { ...full, ...overrides }, config, onSave: vi.fn(), onBack: vi.fn(), ...handlers,
  });
const shown = (el, hook) => el.querySelector(`[data-step="${hook}-plus"]`)
  .closest('.setting-row').querySelector('.value').textContent;
const save = (el) => el.querySelector('[data-action="save-settings"]');

afterEach(() => vi.useRealTimers());

describe('settings screen', () => {
  it('a work preset moves the draft, and nothing is reported until SAVE', () => {
    const onSave = vi.fn();
    const el = render({}, { onSave });
    el.querySelector('[data-work-preset="25"]').click();
    expect(shown(el, 'work')).toBe('25 min');
    expect(onSave).not.toHaveBeenCalled();
    save(el).click();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({ ...full, workMinutes: 25 });
  });

  it('the + stepper moves the draft by one and SAVE reports the full object', () => {
    const onSave = vi.fn();
    const el = render({}, { onSave });
    el.querySelector('[data-step="work-plus"]').click();
    expect(shown(el, 'work')).toBe('16 min');
    expect(onSave).not.toHaveBeenCalled();
    save(el).click();
    expect(onSave).toHaveBeenCalledWith({ ...full, workMinutes: 16 });
  });

  it('does not step below the minimum of the range', () => {
    const el = render({ workMinutes: customRange.min });
    el.querySelector('[data-step="work-minus"]').click();
    expect(shown(el, 'work')).toBe(`${customRange.min} min`);
    expect(save(el).disabled).toBe(true);
  });

  it('renders a Change Creature button that invokes onChangeDragon', () => {
    const onChangeDragon = vi.fn();
    const el = render({}, { onChangeDragon });
    const btn = el.querySelector('[data-action="change-dragon"]');
    expect(btn.textContent).toBe('Change Creature');
    btn.click();
    expect(onChangeDragon).toHaveBeenCalled();
  });

  describe('music style', () => {
    const withStyle = (musicStyle, handlers) => render({ musicStyle }, handlers);

    it('renders one button per style: Cozy, Lofi, Enchanted, Nature and Noise', () => {
      const el = withStyle('cozy');
      const labels = [...el.querySelectorAll('[data-music-preset]')].map((b) => b.textContent);
      expect(labels).toEqual(['Cozy', 'Lofi', 'Enchanted', 'Nature', 'Noise']);
    });

    it('marks only the current style active, with the shared preset classes', () => {
      const el = withStyle('lofi');
      const cozy = el.querySelector('[data-music-preset="cozy"]');
      const lofi = el.querySelector('[data-music-preset="lofi"]');
      expect(lofi.classList.contains('preset')).toBe(true);
      expect(lofi.classList.contains('active')).toBe(true);
      expect(cozy.classList.contains('active')).toBe(false);
    });

    it('choosing a style moves the draft, and SAVE reports it with the durations', () => {
      const onSave = vi.fn();
      const el = withStyle('cozy', { onSave });
      el.querySelector('[data-music-preset="lofi"]').click();
      expect(onSave).not.toHaveBeenCalled();
      expect(el.querySelector('[data-music-preset="lofi"]').classList.contains('active')).toBe(true);
      save(el).click();
      expect(onSave).toHaveBeenCalledWith({ ...full, musicStyle: 'lofi' });
    });

    it('has no steppers for music', () => {
      expect(withStyle('cozy').querySelector('[data-step^="music"]')).toBeNull();
    });
  });

  it('names the screen "Settings" once, with the back button above it', () => {
    const el = render();
    const titles = el.querySelectorAll('.screen-title');
    expect(titles).toHaveLength(1);
    expect(titles[0].textContent).toBe('Settings');
    const back = el.querySelector('.back-btn');
    expect(back.compareDocumentPosition(titles[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(el.children[0]).toBe(back);
  });
});


describe('settings rows', () => {
  it('has one row per setting, in order', () => {
    const labels = [...render().querySelectorAll('.setting-row .setting-label')].map((n) => n.textContent);
    expect(labels).toEqual(['Focus Time', 'Break Time', 'Long Break Time', 'Number of Sessions', 'Music', 'Language']);
  });

  it('shows each value with its unit, and no unit for sessions', () => {
    const values = [...render().querySelectorAll('.setting-row .value')].map((n) => n.textContent);
    expect(values).toEqual(['15 min', '5 min', '15 min', '4']);
  });

  it('uses arrow glyphs on the steppers', () => {
    const el = render();
    expect(el.querySelector('[data-step="sessions-minus"]').textContent).toBe('◀');
    expect(el.querySelector('[data-step="sessions-plus"]').textContent).toBe('▶');
  });

  it.each([
    ['work', 'workMinutes', customRange, '16 min', '14 min', (n) => `${n} min`],
    ['break', 'breakMinutes', customRange, '6 min', '4 min', (n) => `${n} min`],
    ['longBreak', 'longBreakMinutes', customRange, '16 min', '14 min', (n) => `${n} min`],
    ['sessions', 'sessionsBeforeLongBreak', sessionsRange, '5', '3', String],
  ])('steps %s by one and clamps at both ends', (prefix, key, range, up, down, fmt) => {
    const onSave = vi.fn();
    const el = render({}, { onSave });
    el.querySelector(`[data-step="${prefix}-plus"]`).click();
    expect(shown(el, prefix)).toBe(up);
    el.querySelector(`[data-step="${prefix}-minus"]`).click();
    el.querySelector(`[data-step="${prefix}-minus"]`).click();
    expect(shown(el, prefix)).toBe(down);

    const top = render({ [key]: range.max });
    top.querySelector(`[data-step="${prefix}-plus"]`).click();
    expect(shown(top, prefix)).toBe(fmt(range.max));
    expect(save(top).disabled).toBe(true);

    const bottom = render({ [key]: range.min });
    bottom.querySelector(`[data-step="${prefix}-minus"]`).click();
    expect(shown(bottom, prefix)).toBe(fmt(range.min));
    expect(save(bottom).disabled).toBe(true);
  });

  it('keeps presets for the three durations and none for sessions', () => {
    const el = render();
    expect(el.querySelectorAll('[data-work-preset]')).toHaveLength(3);
    expect(el.querySelectorAll('[data-break-preset]')).toHaveLength(3);
    expect(el.querySelectorAll('[data-longBreak-preset]')).toHaveLength(3);
    expect(el.querySelector('[data-sessions-preset]')).toBeNull();
  });

  it('a long break preset moves the draft and marks itself active', () => {
    const el = render();
    el.querySelector('[data-longBreak-preset="20"]').click();
    expect(shown(el, 'longBreak')).toBe('20 min');
    expect(el.querySelector('[data-longBreak-preset="20"]').classList.contains('active')).toBe(true);
    expect(el.querySelector('[data-longBreak-preset="15"]').classList.contains('active')).toBe(false);
  });
});

describe('save and reset', () => {
  it('SAVE is dimmed and inert while the draft matches what is saved', () => {
    const onSave = vi.fn();
    const el = render({}, { onSave });
    expect(save(el).disabled).toBe(true);
    expect(save(el).classList.contains('dimmed')).toBe(true);
    save(el).click();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('SAVE goes live when the draft differs, and dims again when it is put back', () => {
    const el = render();
    el.querySelector('[data-step="sessions-plus"]').click();
    expect(save(el).disabled).toBe(false);
    expect(save(el).classList.contains('dimmed')).toBe(false);
    el.querySelector('[data-step="sessions-minus"]').click();
    expect(save(el).disabled).toBe(true);
  });

  it('SAVE emits once, becomes the clean baseline and says Saved', () => {
    vi.useFakeTimers();
    const onSave = vi.fn();
    const el = render({}, { onSave });
    el.querySelector('[data-step="longBreak-plus"]').click();
    save(el).click();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({ ...full, longBreakMinutes: 16 });
    expect(save(el).disabled).toBe(true);
    save(el).click();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(el.querySelector('.saved-note').textContent).toBe('Saved');
    vi.advanceTimersByTime(3000);
    expect(el.querySelector('.saved-note').textContent).toBe('');
  });

  it('the Saved note goes away as soon as the child changes something else', () => {
    vi.useFakeTimers();
    const el = render();
    el.querySelector('[data-step="work-plus"]').click();
    save(el).click();
    el.querySelector('[data-step="work-plus"]').click();
    expect(el.querySelector('.saved-note').textContent).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('RESET restores every default in the draft and does not emit', () => {
    const onSave = vi.fn();
    const el = render({
      workMinutes: 40, breakMinutes: 9, longBreakMinutes: 30, sessionsBeforeLongBreak: 7, musicStyle: 'lofi',
    }, { onSave });
    el.querySelector('[data-action="reset-settings"]').click();
    expect(shown(el, 'work')).toBe('15 min');
    expect(shown(el, 'break')).toBe('5 min');
    expect(shown(el, 'longBreak')).toBe('15 min');
    expect(shown(el, 'sessions')).toBe('4');
    expect(el.querySelector('[data-music-preset="cozy"]').classList.contains('active')).toBe(true);
    expect(onSave).not.toHaveBeenCalled();
    expect(save(el).disabled).toBe(false);
    save(el).click();
    expect(onSave).toHaveBeenCalledWith(full);
  });

  it('RESET on already-default values leaves SAVE dimmed', () => {
    const el = render();
    el.querySelector('[data-action="reset-settings"]').click();
    expect(save(el).disabled).toBe(true);
  });
});

describe('the unsaved-changes guard', () => {
  const dirty = (handlers) => {
    const el = render({}, handlers);
    el.querySelector('[data-step="work-plus"]').click();
    return el;
  };
  const back = (el) => el.querySelector('.back-btn').click();
  const card = (el) => el.querySelector('.confirm-overlay');

  it('leaves at once, with no card, when nothing changed', () => {
    const onBack = vi.fn();
    const el = render({}, { onBack });
    back(el);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(card(el)).toBeNull();
  });

  it('asks before leaving with unsaved changes, and does not leave yet', () => {
    const onBack = vi.fn();
    const onSave = vi.fn();
    const el = dirty({ onBack, onSave });
    back(el);
    expect(card(el)).not.toBeNull();
    expect(card(el).textContent).toContain('Save your changes?');
    expect(onBack).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps the card inside the screen and reuses the existing overlay and card styles', () => {
    const el = dirty();
    back(el);
    expect(el.contains(card(el))).toBe(true);
    expect(card(el).classList.contains('level-up-overlay')).toBe(true);
    expect(card(el).querySelector('.unlock-card')).not.toBeNull();
  });

  it('Save applies the draft, then leaves', () => {
    const calls = [];
    const onSave = vi.fn((s) => calls.push(['save', s]));
    const onBack = vi.fn(() => calls.push(['back']));
    const el = dirty({ onSave, onBack });
    back(el);
    el.querySelector('[data-action="confirm-save"]').click();
    expect(calls).toEqual([['save', { ...full, workMinutes: 16 }], ['back']]);
  });

  it("Don't save leaves without applying", () => {
    const onSave = vi.fn();
    const onBack = vi.fn();
    const el = dirty({ onSave, onBack });
    back(el);
    const discard = el.querySelector('[data-action="confirm-discard"]');
    expect(discard.textContent).toBe("Don't save");
    discard.click();
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  describe('Change Dragon goes through the same guard', () => {
    const changeDragon = (el) => el.querySelector('[data-action="change-dragon"]').click();

    it('asks first with a dirty draft, and does not change dragon yet', () => {
      const onChangeDragon = vi.fn();
      const el = dirty({ onChangeDragon });
      changeDragon(el);
      expect(card(el)).not.toBeNull();
      expect(onChangeDragon).not.toHaveBeenCalled();
    });

    it('Save applies the draft, then changes dragon', () => {
      const calls = [];
      const onSave = vi.fn((s) => calls.push(['save', s]));
      const onChangeDragon = vi.fn(() => calls.push(['dragon']));
      const onBack = vi.fn();
      const el = dirty({ onSave, onChangeDragon, onBack });
      changeDragon(el);
      el.querySelector('[data-action="confirm-save"]').click();
      expect(calls).toEqual([['save', { ...full, workMinutes: 16 }], ['dragon']]);
      expect(onBack).not.toHaveBeenCalled();
    });

    it("Don't save changes dragon without applying the draft", () => {
      const onSave = vi.fn();
      const onChangeDragon = vi.fn();
      const el = dirty({ onSave, onChangeDragon });
      changeDragon(el);
      el.querySelector('[data-action="confirm-discard"]').click();
      expect(onChangeDragon).toHaveBeenCalledTimes(1);
      expect(onSave).not.toHaveBeenCalled();
    });

    it('changes dragon at once, with no card, when nothing changed', () => {
      const onChangeDragon = vi.fn();
      const el = render({}, { onChangeDragon });
      changeDragon(el);
      expect(onChangeDragon).toHaveBeenCalledTimes(1);
      expect(card(el)).toBeNull();
    });
  });

  it('a second Back while the card is open does not stack another card', () => {
    const el = dirty();
    back(el);
    back(el);
    expect(el.querySelectorAll('.confirm-overlay')).toHaveLength(1);
  });

  it('after SAVE the screen is clean again, so Back leaves with no card', () => {
    const onBack = vi.fn();
    const el = dirty({ onBack });
    save(el).click();
    back(el);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(card(el)).toBeNull();
  });

  it('putting the values back by hand makes the screen clean again', () => {
    const onBack = vi.fn();
    const el = dirty({ onBack });
    el.querySelector('[data-step="work-minus"]').click();
    back(el);
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('backup section', () => {
  it('shows Save and Restore when backup handlers are given', () => {
    const el = render({}, { onBackup: () => {}, onRestore: () => {} });
    expect(el.querySelector('[data-action="save-backup"]')).not.toBeNull();
    expect(el.querySelector('[data-action="restore-backup"]')).not.toBeNull();
  });

  it('shows no backup section without them', () => {
    expect(render().querySelector('[data-action="save-backup"]')).toBeNull();
  });
});

describe('language', () => {
  const langs = (el) => [...el.querySelectorAll('[data-language]')];

  it('offers English and Español, each named in its own language', () => {
    const el = render({ language: 'en' });
    expect(langs(el).map((b) => [b.dataset.language, b.textContent])).toEqual([['en', 'English'], ['es', 'Español']]);
    // Also in Spanish: a language name never changes with the language shown.
    const es = renderSettingsScreen({ settings: { ...full, language: 'es' }, config,
      onSave: vi.fn(), onBack: vi.fn(), t: createTranslator('es') });
    expect(langs(es).map((b) => b.textContent)).toEqual(['English', 'Español']);
  });

  it('marks the saved language pressed, with the shared preset classes', () => {
    const el = render({ language: 'es' });
    const [en, es] = langs(el);
    expect(es.classList.contains('preset')).toBe(true);
    expect(es.classList.contains('active')).toBe(true);
    expect(es.getAttribute('aria-pressed')).toBe('true');
    expect(en.getAttribute('aria-pressed')).toBe('false');
  });

  it('choosing a language moves the draft, and SAVE reports it with the rest', () => {
    const onSave = vi.fn();
    const el = render({ language: 'en' }, { onSave });
    el.querySelector('[data-language="es"]').click();
    expect(onSave).not.toHaveBeenCalled();
    expect(el.querySelector('[data-language="es"]').getAttribute('aria-pressed')).toBe('true');
    el.querySelector('[data-work-preset="25"]').click();
    save(el).click();
    expect(onSave).toHaveBeenCalledWith({ ...full, workMinutes: 25, language: 'es' });
  });

  it('RESET leaves the language alone: it is not a timer default', () => {
    const el = render({ language: 'es', workMinutes: 40 });
    el.querySelector('[data-action="reset-settings"]').click();
    expect(el.querySelector('[data-language="es"]').getAttribute('aria-pressed')).toBe('true');
  });

  it('a save without a language still reports exactly what it had (unchanged behaviour)', () => {
    const onSave = vi.fn();
    const el = render({}, { onSave });
    el.querySelector('[data-music-preset="lofi"]').click();
    save(el).click();
    expect(onSave).toHaveBeenCalledWith({ ...full, musicStyle: 'lofi' });
  });

  it('speaks Spanish when given a Spanish translator', () => {
    const el = renderSettingsScreen({ settings: { ...full, language: 'es' }, config,
      onSave: vi.fn(), onBack: vi.fn(), t: createTranslator('es') });
    expect(el.querySelector('.screen-title').textContent).toBe('Ajustes');
    const labels = [...el.querySelectorAll('.setting-label')].map((n) => n.textContent);
    expect(labels).toContain('Idioma');
    expect(labels).toContain('Música');
  });
});

describe('settings presets for screen readers', () => {
  it('say which duration and which music style are chosen', () => {
    const el = render();
    for (const btn of el.querySelectorAll('.preset')) {
      expect(btn.getAttribute('aria-pressed'), btn.textContent).toBe(String(btn.classList.contains('active')));
    }
  });
});

// Android only: when exact alarms are denied, Settings offers the system setting again.
describe('settings screen: exact reminders', () => {
  const flush = () => new Promise((r) => setTimeout(r, 0));
  const allowBtn = (el) => el.querySelector('[data-action="allow-exact-alarms"]');

  it.each(['granted', 'unsupported', undefined])('shows no row when exact alarms are %s', async (status) => {
    const el = render({}, { exactAlarms: Promise.resolve(status), onAllowExactAlarms: vi.fn() });
    await flush();
    expect(allowBtn(el)).toBeNull();
  });

  it('renders at once without the row, and adds it when the status comes back denied', async () => {
    const el = render({}, { exactAlarms: Promise.resolve('denied'), onAllowExactAlarms: vi.fn() });
    expect(allowBtn(el)).toBeNull();
    expect(save(el)).not.toBeNull();
    await flush();
    expect(allowBtn(el).textContent).toBe('Allow exact reminders');
  });

  it('the button opens the setting and the row goes once they are allowed', async () => {
    const onAllowExactAlarms = vi.fn(async () => 'granted');
    const el = render({}, { exactAlarms: Promise.resolve('denied'), onAllowExactAlarms });
    await flush();
    allowBtn(el).click();
    expect(onAllowExactAlarms).toHaveBeenCalledTimes(1);
    await flush();
    expect(allowBtn(el)).toBeNull();
  });

  it('keeps the row while they are still denied', async () => {
    const el = render({}, { exactAlarms: Promise.resolve('denied'), onAllowExactAlarms: vi.fn(async () => 'denied') });
    await flush();
    allowBtn(el).click();
    await flush();
    expect(allowBtn(el)).not.toBeNull();
  });

  it('keeps an unsaved draft when the row arrives', async () => {
    const el = render({}, { exactAlarms: Promise.resolve('denied'), onAllowExactAlarms: vi.fn() });
    el.querySelector('[data-work-preset="25"]').click();
    await flush();
    expect(shown(el, 'work')).toBe('25 min');
    expect(save(el).disabled).toBe(false);
  });

  it('speaks Spanish', async () => {
    const el = render({}, {
      exactAlarms: Promise.resolve('denied'), onAllowExactAlarms: vi.fn(), t: createTranslator('es'),
    });
    await flush();
    expect(allowBtn(el).textContent).toBe('Permitir recordatorios exactos');
  });
});
