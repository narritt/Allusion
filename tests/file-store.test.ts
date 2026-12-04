import fse from 'fs-extra';
import { runInAction } from 'mobx';
import os from 'os';
import path from 'path';

import { FileDTO } from '../src/api/file';
import FileStore from '../src/frontend/stores/FileStore';

const file = (id: string, name: string) => ({ id, name } as FileDTO);
const names = (files: FileDTO[]) => files.map((f) => f.name);

describe('FileStore saving', () => {
  it('keeps changes made while a save is running', async () => {
    const saved: string[][] = [];
    const backend = {
      saveFiles: jest.fn(async (files: FileDTO[]) => {
        saved.push(names(files));
        if (saved.length === 1) {
          store.save(file('a', 'v2'));
        }
      }),
    };
    const store = new FileStore(backend as any, {} as any);

    store.save(file('a', 'v1'));
    await store.flushSaves();
    await store.flushSaves();

    expect(saved).toEqual([['v1'], ['v2']]);
  });

  it('keeps files pending after a failed save, without overwriting newer changes', async () => {
    const saved: string[][] = [];
    const backend = {
      saveFiles: jest.fn(async (files: FileDTO[]) => {
        if (backend.saveFiles.mock.calls.length === 1) {
          store.save(file('b', 'b2'));
          throw new Error('disk full');
        }
        saved.push(names(files));
      }),
    };
    const store = new FileStore(backend as any, {} as any);

    store.save(file('a', 'a1'));
    store.save(file('b', 'b1'));
    await expect(store.flushSaves()).resolves.toBeUndefined();
    await store.flushSaves();

    expect(saved).toEqual([['b2', 'a1']]);
  });
});

describe('FileStore fetching', () => {
  const dto = (id: string) =>
    ({ id, name: id, tags: [], relativePath: `${id}.png`, extension: 'png' } as any as FileDTO);

  const setup = (backend: any, dir = 'location') => {
    const rootStore: any = {
      uiStore: {
        searchCriteriaList: [{ toCondition: () => ({}) }],
        fileSelection: new Set(),
        clearFileSelection: () => {},
        thumbnailDirectory: path.join(dir, 'thumbnails'),
      },
      tagStore: { tagList: [], get: () => undefined },
      locationStore: { get: () => ({ path: dir }) },
      imageLoader: { needsThumbnail: () => false },
    };
    return new FileStore(backend, rootStore);
  };
  const ids = (store: FileStore) => runInAction(() => store.fileList.map((f) => f.id));

  it('drops the result of a slow query when a newer one has started', async () => {
    const resolvers: ((files: FileDTO[]) => void)[] = [];
    const searchFiles = () => new Promise<FileDTO[]>((resolve) => resolvers.push(resolve));
    const store = setup({ searchFiles });

    const first = store.fetchFilesByQuery();
    const second = store.fetchFilesByQuery();
    resolvers[1]([dto('new')]);
    await second;
    resolvers[0]([dto('old')]);
    await first;

    expect(ids(store)).toEqual(['new']);
  });

  it('checks once whether a file exists, and checks missing files again', async () => {
    const pathExists = jest
      .spyOn(fse, 'pathExists')
      .mockImplementation(async (file: string) => !file.includes('missing'));
    const store = setup({ searchFiles: async () => [dto('a'), dto('missing')] });

    await store.fetchFilesByQuery();
    expect(pathExists).toHaveBeenCalledTimes(2);
    await store.fetchFilesByQuery();
    expect(pathExists).toHaveBeenCalledTimes(3);
    expect(runInAction(() => store.fileList.map((f) => f.isBroken))).toEqual([false, true]);

    pathExists.mockRestore();
  });

  it('does not move an image that is its own thumbnail when another file replaces it', async () => {
    const dir = await fse.mkdtemp(path.join(os.tmpdir(), 'allusion-move-test-'));
    const original = path.join(dir, 'a.png');
    await fse.writeFile(original, 'original');
    const store = setup(
      {
        searchFiles: async () => [{ ...dto('a'), absolutePath: original }],
        saveFiles: async () => {},
      },
      dir,
    );
    await store.fetchFilesByQuery();

    const file = runInAction(() => store.fileList[0]);
    expect(file.thumbnailPath).toBe(original);
    runInAction(() => store.replaceMovedFile(file, { ...dto('b'), absolutePath: 'b.png' }));
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(await fse.pathExists(original)).toBe(true);
    await fse.remove(dir);
  });
});
