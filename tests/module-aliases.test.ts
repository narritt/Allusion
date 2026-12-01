// Guards the moduleNameMapper in jest.config.js: these modules import through webpack aliases
// (`common/...`, `src/...`), import `electron`, or import styles/SVGs, and would fail to load in
// Jest without it.
import { getThumbnailPath } from 'common/fs';
import { RendererMessenger } from 'src/ipc/renderer';
import FileStore from '../src/frontend/stores/FileStore';
import UiStore from '../src/frontend/stores/UiStore';

describe('module aliases', () => {
  it('resolves alias, electron and asset imports used by stores', () => {
    expect(typeof getThumbnailPath).toBe('function');
    expect(typeof RendererMessenger).toBe('function');
    expect(typeof FileStore).toBe('function');
    expect(typeof UiStore).toBe('function');
  });
});
