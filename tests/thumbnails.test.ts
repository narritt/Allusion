import fse from 'fs-extra';
import os from 'os';
import path from 'path';

import { getThumbnailPath } from '../common/fs';
import ImageLoader from '../src/frontend/image/ImageLoader';

// These create workers with `import.meta.url`, which Jest can't load
jest.mock('../src/frontend/image/ExrLoader', () => jest.fn());
jest.mock('../src/frontend/image/PSDLoader', () => jest.fn());
jest.mock('../src/frontend/image/TifLoader', () => jest.fn());
jest.mock('../src/frontend/image/ThumbnailGeneration', () => ({
  generateThumbnailUsingWorker: jest.fn((_, thumbnailPath: string) =>
    jest.requireActual('fs-extra').writeFile(thumbnailPath, 'new thumbnail'),
  ),
}));

let dir: string;
beforeEach(async () => (dir = await fse.mkdtemp(path.join(os.tmpdir(), 'allusion-thumbs-test-'))));
afterEach(() => fse.remove(dir));

const read = (file: string) => fse.readFile(file, 'utf8');
const waitUntil = async (condition: () => Promise<boolean>) => {
  for (let i = 0; i < 100 && !(await condition()); i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};
const inOneHour = new Date(Date.now() + 3600_000);

describe('ensureThumbnail', () => {
  const imageLoader = new ImageLoader({} as any);
  const setup = async (getThumbnail: (original: string) => string) => {
    const original = path.join(dir, 'image.png');
    const thumbnailPath = getThumbnail(original);
    await fse.writeFile(original, 'original');
    return { original, file: { absolutePath: original, extension: 'png', thumbnailPath } as any };
  };

  it('shows an outdated thumbnail right away, then recreates it', async () => {
    const { original, file } = await setup((original) => getThumbnailPath(original, dir));
    const thumbnail = file.thumbnailPath;
    await fse.writeFile(thumbnail, 'old thumbnail');
    await fse.utimes(original, inOneHour, inOneHour);

    expect(await imageLoader.ensureThumbnail(file)).toBe(false);
    await waitUntil(async () => file.thumbnailPath.endsWith('?v=1'));

    expect(file.thumbnailPath).toBe(`${thumbnail}?v=1`);
    expect(await read(thumbnail)).toBe('new thumbnail');
  });

  it('never touches an image that is its own thumbnail', async () => {
    const { original, file } = await setup((original) => original);
    await fse.utimes(original, inOneHour, inOneHour);

    expect(await imageLoader.ensureThumbnail(file)).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(await read(original)).toBe('original');
  });

  it('recreates the thumbnail folder after it was cleaned up', async () => {
    const { file } = await setup((original) =>
      getThumbnailPath(original, path.join(dir, 'Allusion', 'thumbnails')),
    );
    const thumbnail = file.thumbnailPath;

    expect(await imageLoader.ensureThumbnail(file)).toBe(true);
    expect(await read(thumbnail)).toBe('new thumbnail');
  });
});
