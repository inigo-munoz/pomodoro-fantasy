import { describe, it, expect, vi } from 'vitest';
import { renderBackupPanel } from './backupPanel.js';
import { makeBackup } from '../core/backup.js';

const save = { version: 6, dragonId: 'frost', coins: 120 };
const fileOf = (text) => new File([text], 'backup.json', { type: 'application/json' });
const flush = () => new Promise((r) => setTimeout(r, 30));

const setup = () => {
  const onBackup = vi.fn();
  const onRestore = vi.fn();
  const el = renderBackupPanel({ onBackup, onRestore });
  document.body.appendChild(el);
  const pick = async (text) => {
    const input = el.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: [fileOf(text)], configurable: true });
    input.dispatchEvent(new Event('change'));
    await flush();
  };
  return { el, onBackup, onRestore, pick };
};

describe('backup panel', () => {
  it('saves a backup when asked', () => {
    const { el, onBackup } = setup();
    el.querySelector('[data-action="save-backup"]').click();
    expect(onBackup).toHaveBeenCalledOnce();
  });

  it('opens the file picker for a restore, for JSON files only', () => {
    const { el } = setup();
    const input = el.querySelector('input[type="file"]');
    const click = vi.spyOn(input, 'click');
    el.querySelector('[data-action="restore-backup"]').click();
    expect(click).toHaveBeenCalledOnce();
    expect(input.accept).toContain('.json');
  });

  it('asks before replacing the game, and replaces it only on Replace', async () => {
    const { el, onRestore, pick } = setup();
    await pick(makeBackup(save, Date.now()));
    const dialog = el.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(onRestore).not.toHaveBeenCalled();
    dialog.querySelector('[data-action="confirm-restore"]').click();
    expect(onRestore).toHaveBeenCalledWith(save);
    expect(el.querySelector('[role="dialog"]')).toBeNull();
  });

  it('keeps the game when the child chooses to keep it', async () => {
    const { el, onRestore, pick } = setup();
    await pick(makeBackup(save, Date.now()));
    el.querySelector('[data-action="cancel-restore"]').click();
    expect(onRestore).not.toHaveBeenCalled();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
  });

  it('says so when the file is not a backup, and changes nothing', async () => {
    const { el, onRestore, pick } = setup();
    await pick('{"name":"photo"}');
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelector('.backup-note').textContent).toBe('That file is not a Pomodoro Fantasy backup.');
    expect(onRestore).not.toHaveBeenCalled();
  });
});

describe('backup panel: after saving', () => {
  it.each([['shared'], ['downloaded']])('confirms a backup that was %s', async (outcome) => {
    const el = renderBackupPanel({ onBackup: () => Promise.resolve(outcome), onRestore: vi.fn() });
    el.querySelector('[data-action="save-backup"]').click();
    await flush();
    expect(el.querySelector('.backup-note').textContent).toBe('Backup ready.');
  });

  it('says where the file is and its name when the Android app saved it', async () => {
    const el = renderBackupPanel({ onBackup: async () => ({ savedAs: 'b-090507.json' }), onRestore: vi.fn() });
    el.querySelector('[data-action="save-backup"]').click();
    await flush();
    expect(el.querySelector('.backup-note').textContent).toBe('Backup saved in Downloads: b-090507.json');
  });

  it('does not call it a backup when it was only handed to another app', async () => {
    const el = renderBackupPanel({ onBackup: async () => ({ sharedOnly: true }), onRestore: vi.fn() });
    el.querySelector('[data-action="save-backup"]').click();
    await flush();
    expect(el.querySelector('.backup-note').textContent)
      .toBe('It could not be saved in Downloads. Check that it reached the app you chose.');
  });

  it('says nothing when the child closes the share sheet', async () => {
    const el = renderBackupPanel({ onBackup: () => Promise.resolve('cancelled'), onRestore: vi.fn() });
    el.querySelector('[data-action="save-backup"]').click();
    await flush();
    expect(el.querySelector('.backup-note').textContent).toBe('');
  });

  it('says so when the file could not be saved', async () => {
    const el = renderBackupPanel({ onBackup: () => Promise.reject(new Error('x')), onRestore: vi.fn() });
    el.querySelector('[data-action="save-backup"]').click();
    await flush();
    expect(el.querySelector('.backup-note').textContent).toBe('The backup could not be saved. Try again.');
  });
});

// Android's file picker opens on an empty "Recent" list, which reads as "the backup is gone".
describe('backup panel: finding the file', () => {
  const on = (userAgent) => {
    const agent = vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);
    const el = renderBackupPanel({ onBackup: vi.fn(), onRestore: vi.fn() });
    agent.mockRestore();
    return el.querySelector('.backup-find')?.textContent;
  };

  it('tells an Android player how to reach Downloads', () => {
    expect(on('Mozilla/5.0 (Linux; Android 14; Redmi Pad SE)'))
      .toBe('To look for a backup in Downloads, tap ☰, then Downloads.');
  });

  it('keeps the result of a save above that help, next to the buttons', () => {
    const agent = vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Android 14');
    const el = renderBackupPanel({ onBackup: vi.fn(), onRestore: vi.fn() });
    agent.mockRestore();
    expect(el.querySelector('.backup-note').nextElementSibling.className).toBe('backup-find');
  });

  it('shows no such help elsewhere', () => {
    expect(on('Mozilla/5.0 (X11; Linux x86_64)')).toBeUndefined();
  });
});
