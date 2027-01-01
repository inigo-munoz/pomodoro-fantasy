import { describe, it, expect } from 'vitest';
import { createNativeSaveFile } from './nativeSaveFile.js';

// A small device: files land in `disk`, and each directory or the share sheet can be made to fail.
const device = ({ broken = [], truncate = false, share = async () => ({}) } = {}) => {
  const disk = {};
  const shared = [];
  const filesystem = {
    async writeFile({ path, data, directory }) {
      if (broken.includes(directory)) throw new Error('EACCES');
      disk[`${directory}/${path}`] = truncate ? data.slice(0, 3) : data;
      return { uri: `file:///${directory}/${path}` };
    },
    async deleteFile({ path, directory }) { delete disk[`${directory}/${path}`]; },
    async readFile({ path, directory }) { return { data: disk[`${directory}/${path}`] }; },
  };
  const sheet = { share: async (options) => { shared.push(options); return share(); } };
  const at = new Date(2027, 0, 1, 9, 5, 7).getTime();
  return { disk, shared, saveFile: createNativeSaveFile(filesystem, sheet, { now: () => at }) };
};

const cancelled = async () => { throw new Error('Share canceled'); };

describe('saving a file in the Android app', () => {
  it('writes it to Downloads, where it outlives the app, and says under what name', async () => {
    const { saveFile, disk } = device();
    expect(await saveFile('b-2027-01-01.json', '{"a":1}')).toEqual({ savedAs: 'b-2027-01-01-090507.json' });
    expect(disk).toEqual({ 'EXTERNAL_STORAGE/Download/b-2027-01-01-090507.json': '{"a":1}' });
  });

  it('then offers the saved file to other apps', async () => {
    const { saveFile, shared } = device();
    await saveFile('b.json', '{}');
    expect(shared[0].files).toEqual(['file:///EXTERNAL_STORAGE/Download/b-090507.json']);
  });

  it('is still saved when the share sheet is closed', async () => {
    const { saveFile } = device({ share: cancelled });
    expect(await saveFile('b.json', '{}')).toEqual({ savedAs: 'b-090507.json' });
  });

  it('shares a temporary copy where Downloads cannot be written', async () => {
    const { saveFile, shared } = device({ broken: ['EXTERNAL_STORAGE'] });
    expect(await saveFile('b.json', '{}')).toEqual({ sharedOnly: true });
    expect(shared[0].files).toEqual(['file:///CACHE/b-090507.json']);
  });

  it('fails when that temporary copy was not shared, since nothing was kept', async () => {
    const { saveFile } = device({ broken: ['EXTERNAL_STORAGE'], share: cancelled });
    await expect(saveFile('b.json', '{}')).rejects.toThrow('Share canceled');
  });

  it('fails when sharing the temporary copy fails', async () => {
    const { saveFile } = device({ broken: ['EXTERNAL_STORAGE'], share: async () => { throw new Error('no app'); } });
    await expect(saveFile('b.json', '{}')).rejects.toThrow('no app');
  });

  it('fails when nothing could be written', async () => {
    await expect(device({ broken: ['EXTERNAL_STORAGE', 'CACHE'] }).saveFile('b.json', '{}')).rejects.toThrow();
  });

  it('fails, leaving no broken file, when what was written is not the whole backup', async () => {
    const { saveFile, disk } = device({ truncate: true });
    await expect(saveFile('b.json', '{"a":1}')).rejects.toThrow();
    expect(disk).toEqual({});
  });
});
