import './setup/file-reader';

import fse from 'fs-extra';
import os from 'os';
import path from 'path';

import { FileDTO } from '../src/api/file';
import { TagDTO } from '../src/api/tag';
import Backend from '../src/backend/backend';
import BackupScheduler from '../src/backend/backup-scheduler';
import { dbInit } from '../src/backend/config';

let dbCounter = 0;
const tempDirs: string[] = [];
afterAll(() => Promise.all(tempDirs.map((dir) => fse.remove(dir))));

async function setup() {
  const dir = await fse.mkdtemp(path.join(os.tmpdir(), 'allusion-backup-test-'));
  tempDirs.push(dir);
  const db = dbInit(`BackupTest_${dbCounter++}`);
  const backend = await Backend.init(db, () => {});
  const backup = new BackupScheduler(db, dir);
  return { dir, db, backend, backup };
}

const tag = (name: string): TagDTO => ({
  id: name,
  name,
  dateAdded: new Date(),
  color: '',
  subTags: [],
  isHidden: false,
});

const file = (id: string): FileDTO => ({
  id,
  ino: id,
  locationId: 'location',
  relativePath: `${id}.jpg`,
  absolutePath: `/images/${id}.jpg`,
  tags: [],
  size: 1,
  width: 1,
  height: 1,
  dateAdded: new Date(),
  dateModified: new Date(),
  dateCreated: new Date(),
  dateLastIndexed: new Date(),
  name: `${id}.jpg`,
  extension: 'jpg',
});

const tagNames = async (backend: Backend) => (await backend.fetchTags()).map((t) => t.name);

describe('BackupScheduler.restoreFromFile', () => {
  it('replaces the database and keeps a safety copy of the old one', async () => {
    const { dir, db, backend, backup } = await setup();
    await backend.createTag(tag('in backup'));
    const backupPath = path.join(dir, 'backup.json');
    await backup.backupToFile(backupPath);
    await backend.createTag(tag('added later'));

    await backup.restoreFromFile(backupPath);

    // The app restarts after a restore: check through a new connection
    const restored = await Backend.init(dbInit(db.name), () => {});
    expect(await tagNames(restored)).toContain('in backup');
    expect(await tagNames(restored)).not.toContain('added later');
    expect(await fse.pathExists(path.join(dir, 'before-restore.json'))).toBe(true);
  });

  it('rolls back and reopens the database when the import fails', async () => {
    const { dir, backend, backup } = await setup();
    await backend.createTag(tag('kept'));
    await backend.saveFiles([file('a')]);
    // Two files with the same absolutePath break the unique index, so the import fails halfway
    const backupPath = path.join(dir, 'broken.json');
    await backup.backupToFile(backupPath);
    const json = await fse.readJSON(backupPath);
    const filesTable = json.data.data.find((t: { tableName: string }) => t.tableName === 'files');
    filesTable.rows.push({ ...filesTable.rows[0], id: 'b' });
    await fse.writeJSON(backupPath, json);

    await expect(backup.restoreFromFile(backupPath)).rejects.toThrow();

    // The same connection still works and has the old data
    expect(await tagNames(backend)).toContain('kept');
    expect((await backend.fetchFilesByID(['a'])).length).toBe(1);
  });

  it('refuses a backup of another database without touching this one', async () => {
    const other = await setup();
    const backupPath = path.join(other.dir, 'other.json');
    await other.backup.backupToFile(backupPath);
    const { backend, backup } = await setup();
    await backend.createTag(tag('kept'));

    await expect(backup.restoreFromFile(backupPath)).rejects.toThrow(/expected/);

    expect(await tagNames(backend)).toContain('kept');
  });
});
