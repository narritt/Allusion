import fse from 'fs-extra';
import os from 'os';
import path from 'path';

import { getExactIno } from '../common/fs';
import { FileDTO } from '../src/api/file';
import { findMovedFile } from '../src/frontend/entities/File';

describe('getExactIno', () => {
  it('does not round Windows file ids above 2^53', () => {
    const exact = BigInt('9288674231453697');
    const statSync = jest.spyOn(fse, 'statSync').mockReturnValue({ ino: exact } as any);

    expect(Number(exact).toString()).not.toBe(exact.toString());
    expect(getExactIno('a.png', { ino: Number(exact) })).toBe(exact.toString());

    statSync.mockRestore();
  });
});

describe('findMovedFile', () => {
  let dir: string;
  beforeEach(async () => (dir = await fse.mkdtemp(path.join(os.tmpdir(), 'allusion-moved-test-'))));
  afterEach(() => fse.remove(dir));

  const entry = (name: string) => ({ absolutePath: path.join(dir, name) } as FileDTO);

  it('only takes a file for moved if it is gone from its old path', async () => {
    const existing = entry('existing.png');
    const moved = entry('moved.png');
    await fse.writeFile(existing.absolutePath, '');
    const newPath = path.join(dir, 'new.png');

    expect(await findMovedFile([existing], newPath)).toBe(undefined);
    expect(await findMovedFile([existing, moved], newPath)).toBe(moved);
  });

  it('recognizes a rename that only changes the letter case', async () => {
    const existing = entry('image.png');
    await fse.writeFile(existing.absolutePath, '');

    expect(await findMovedFile([existing], path.join(dir, 'Image.png'))).toBe(existing);
  });
});
