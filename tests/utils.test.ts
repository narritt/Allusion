import fse from 'fs-extra';
import os from 'os';
import path from 'path';

import { encodeFilePath, getDirectoryTree, IDirectoryTreeItem } from '../common/fs';

describe('utils', () => {
  describe('encodeFilePath', () => {
    it('should encode simple paths correctly (unaffected)', () => {
      expect(encodeFilePath('C:/test/test.jpg')).toEqual('file://C:/test/test.jpg');
    });
    it('should encode weird paths correctly (unaffected)', () => {
      expect(encodeFilePath('C:/Images/https_%2F%2Fcdn/my-image.jpg')).toEqual(
        'file://C:/Images/https_%2F%2Fcdn/my-image.jpg',
      );
    });
    it('should encode filenames with spaces correctly', () => {
      expect(encodeFilePath('C:/test/test space.jpg')).toEqual('file://C:/test/test%20space.jpg');
    });
    it('should encode paths with params correctly', () => {
      expect(encodeFilePath('C:/test/test.jpg?v=1')).toEqual('file://C:/test/test.jpg?v=1');
    });
    it('should encode paths with octothorp (#) correctly', () => {
      // Filename
      expect(encodeFilePath('C:/test/test#.jpg')).toEqual('file://C:/test/test%23.jpg');
      // Also in path
      expect(encodeFilePath('C:/test#/test.jpg')).toEqual('file://C:/test%23/test.jpg');
    });
  });
});

describe('getDirectoryTree', () => {
  const names = (items: IDirectoryTreeItem[]): unknown =>
    items.map((i) => [i.name, names(i.children)]).sort();

  it('lists subdirectories, skips files and symlinks, stops at maxDepth', async () => {
    const root = await fse.mkdtemp(path.join(os.tmpdir(), 'allusion-tree-test-'));
    try {
      await fse.ensureDir(path.join(root, 'a', 'b', 'c'));
      await fse.ensureFile(path.join(root, 'a', 'image.jpg'));
      // A link back to the root would loop forever if followed ('junction' needs no admin rights on Windows)
      await fse.symlink(root, path.join(root, 'a', 'loop'), 'junction');

      expect(names(await getDirectoryTree(root))).toEqual([['a', [['b', [['c', []]]]]]]);
      expect(names(await getDirectoryTree(root, 2))).toEqual([['a', [['b', []]]]]);
    } finally {
      await fse.remove(root);
    }
  });
});
