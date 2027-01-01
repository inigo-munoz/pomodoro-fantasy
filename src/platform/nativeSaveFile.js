// Saving a file in the Android app. The WebView ignores both the download link and the share
// call the web version uses (see ui/saveFile.js), so the file is written through Capacitor.
// It goes to Downloads, which outlives the app and is one tap away in the file picker a restore
// opens, and only then is it offered to other apps.

// The time goes in the name: a second backup on the same day never replaces the first, and a
// reinstalled app, which may not overwrite the files of its earlier self, can still save.
const withTime = (name, now) => {
  const d = new Date(now);
  const time = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join('');
  return name.replace(/(\.[^.]*)?$/, (ext) => `-${time}${ext}`);
};

// The share plugin rejects with this text when the sheet is closed without choosing an app.
const wasCancelled = (err) => /cancel/i.test(err?.message ?? '');

export const createNativeSaveFile = (filesystem, share, { now = () => Date.now() } = {}) => {
  // Read back before anything is promised: a backup that is not there is worse than an error.
  const write = async (path, directory, data) => {
    const { uri } = await filesystem.writeFile({ path, data, directory, encoding: 'utf8', recursive: true });
    const back = await filesystem.readFile({ path, directory, encoding: 'utf8' });
    if (back.data !== data) throw new Error('The saved file does not match the backup');
    return uri;
  };

  // Resolves to { savedAs } once the file is in Downloads, whatever happens to the share sheet.
  // Where Downloads cannot be written (Android 10 and older), a temporary copy is shared instead
  // and the outcome is the share's own: 'shared' or 'cancelled'. Rejects when nothing was kept.
  return async (name, text) => {
    const path = withTime(name, now());
    let uri;
    try {
      uri = await write(`Download/${path}`, 'EXTERNAL_STORAGE', text);
    } catch (err) {
      console.error('Pomodoro Fantasy could not write to Downloads', err);
    }
    if (uri) {
      try { await share.share({ title: path, files: [uri] }); } catch { /* closed: the file is saved */ }
      return { savedAs: path };
    }
    const copy = await write(path, 'CACHE', text);
    try {
      await share.share({ title: path, files: [copy] });
      return 'shared';
    } catch (err) {
      if (wasCancelled(err)) return 'cancelled';
      throw err;
    }
  };
};

// Loads the plugins only when called, so the web build never bundles them.
export const loadNativeSaveFile = async () => {
  const [{ Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'), import('@capacitor/share'),
  ]);
  return createNativeSaveFile(Filesystem, Share);
};
