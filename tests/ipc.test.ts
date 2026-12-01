import { ipcMain } from 'electron';

import { MainMessenger } from '../src/ipc/main';
import { GET_TAGS, INITIALIZED, RECEIVE_TAGS, TagsMessage } from '../src/ipc/messages';

// A real event emitter instead of the no-op stub (tests/setup/electronMock.js)
jest.mock('electron', () => {
  const { EventEmitter } = jest.requireActual('events');
  return { ipcMain: new EventEmitter() };
});

const fakeWindow = () => ({ send: jest.fn() } as any);
const tags = (name: string) => ({ tags: [{ name }] } as unknown as TagsMessage);

describe('main → renderer IPC', () => {
  it('matches concurrent replies to their requests by id', async () => {
    const wc = fakeWindow();
    const first = MainMessenger.getTags(wc);
    const second = MainMessenger.getTags(wc);
    const [[, firstId], [, secondId]] = wc.send.mock.calls;
    expect(wc.send).toHaveBeenCalledWith(GET_TAGS, firstId);

    // Replies arrive in reverse order
    ipcMain.emit(RECEIVE_TAGS, {}, secondId, tags('second'));
    ipcMain.emit(RECEIVE_TAGS, {}, firstId, tags('first'));

    expect(await first).toEqual(tags('first'));
    expect(await second).toEqual(tags('second'));
    expect(ipcMain.listenerCount(RECEIVE_TAGS)).toBe(0);
  });

  it('onceInitialized waits for its own window', async () => {
    const main = fakeWindow();
    const quickView = fakeWindow();
    let isInitialized = false;
    const initialized = MainMessenger.onceInitialized(main).then(() => (isInitialized = true));

    ipcMain.emit(INITIALIZED, { sender: quickView });
    await Promise.resolve();
    expect(isInitialized).toBe(false);

    ipcMain.emit(INITIALIZED, { sender: main });
    await initialized;
    expect(isInitialized).toBe(true);
  });
});
