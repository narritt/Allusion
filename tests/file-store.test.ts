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
