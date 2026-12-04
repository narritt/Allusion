import { ConditionDTO, OrderDirection } from '../src/api/data-storage-search';
import { FileDTO } from '../src/api/file';
import { ROOT_TAG_ID, TagDTO } from '../src/api/tag';
import Backend from '../src/backend/backend';
import { dbInit } from '../src/backend/config';

describe('Backend', () => {
  let TEST_DATABASE_ID_COUNTER = 0;

  function test(name: string, test: (backend: Backend) => Promise<void>) {
    it(name, async () => {
      const db = dbInit(`Test_${TEST_DATABASE_ID_COUNTER++}`);
      const backend = await Backend.init(db, () => {});
      await test(backend);
    });
  }

  const mockTag: TagDTO = {
    id: 'tag1',
    name: 'tag1 name',
    dateAdded: new Date(),
    color: '',
    subTags: [],
    isHidden: false,
  };

  const mockLocationPath = 'c:/test';

  function createMockFiles(count: number) {
    const mockFiles: FileDTO[] = [];

    for (let index = 0; index < count; index++) {
      mockFiles.push({
        absolutePath: `${mockLocationPath}/test (${index}).jpg`,
        relativePath: `test (${index}).jpg`,
        locationId: 'Default location',
        name: `test (${index}).jpg`,
        size: 42,
        width: 640,
        height: 480,
        dateAdded: new Date(),
        dateModified: new Date(),
        dateCreated: new Date(),
        dateLastIndexed: new Date(),
        extension: 'jpg',
        ino: index.toString(),
        id: index.toString(),
        tags: [],
      });
    }

    return mockFiles;
  }

  describe('Tag API', () => {
    test('should be able to fetch a tag after adding it', async (backend) => {
      await backend.createTag({ ...mockTag });
      const dbTags = await backend.fetchTags();
      expect(dbTags).toHaveLength(2);
      expect(dbTags[0].id).toBe(ROOT_TAG_ID);
      expect(dbTags[1].id).toBe(mockTag.id);
    });

    describe('removeTag', () => {
      test('should remove the tag from all files with that tag when removing that tag', async (backend) => {
        await backend.createTag({ ...mockTag });
        const [mockFile1, mockFile2] = createMockFiles(2);
        await backend.createFilesFromPath(mockLocationPath, [
          { ...mockFile1, tags: [mockTag.id] },
          { ...mockFile2, tags: [mockTag.id] },
        ]);
        await backend.removeTags([mockTag.id]);
        const dbFiles = await backend.fetchFiles('id', OrderDirection.Desc);
        expect(dbFiles).toHaveLength(2);
        expect(dbFiles[0].tags).toHaveLength(0);
        expect(dbFiles[1].tags).toHaveLength(0);
      });

      test('should not remove other tags from the files of which a tag was deleted', async (backend) => {
        await backend.createTag({ ...mockTag, id: 'tag1' });
        await backend.createTag({ ...mockTag, id: 'tag2' });
        const [mockFile] = createMockFiles(1);
        await backend.createFilesFromPath(mockLocationPath, [
          {
            ...mockFile,
            tags: ['tag1', 'tag2'],
          },
        ]);
        await backend.removeTags(['tag1']);

        const dbFiles = await backend.fetchFiles('id', OrderDirection.Desc);

        expect(dbFiles).toHaveLength(1);

        expect(dbFiles[0].tags).toHaveLength(1);
        expect(dbFiles[0].tags[0]).toBe('tag2');
      });
    });

    describe('removeTags', () => {
      test('should remove only the tags that were deleted from the files that had them', async (backend) => {
        await backend.createTag({ ...mockTag, id: 'tag1' });
        await backend.createTag({ ...mockTag, id: 'tag2' });
        await backend.createTag({ ...mockTag, id: 'tag3' });
        const [mockFile] = createMockFiles(1);
        await backend.createFilesFromPath(mockLocationPath, [
          {
            ...mockFile,
            tags: ['tag1', 'tag2', 'tag3'],
          },
        ]);
        await backend.removeTags(['tag1', 'tag3']);

        const dbFiles = await backend.fetchFiles('id', OrderDirection.Desc);

        expect(dbFiles).toHaveLength(1);

        expect(dbFiles[0].tags).toHaveLength(1);
        expect(dbFiles[0].tags[0]).toBe('tag2');
      });
    });

    describe('mergeTags', () => {
      test('should replace the merged tag on files without creating duplicates', async (backend) => {
        await backend.createTag({ ...mockTag, id: 'tag1' });
        await backend.createTag({ ...mockTag, id: 'tag2' });
        const [file0, file1, file2] = createMockFiles(3);
        await backend.createFilesFromPath(mockLocationPath, [
          { ...file0, tags: ['tag1', 'tag2'] },
          { ...file1, tags: ['tag2', 'tag1'] },
          { ...file2, tags: ['tag1'] },
        ]);
        await backend.mergeTags('tag1', 'tag2');

        const dbFiles = await backend.fetchFiles('id', OrderDirection.Asc);
        expect(dbFiles.map((f) => f.tags)).toEqual([['tag2'], ['tag2'], ['tag2']]);
        const dbTags = await backend.fetchTags();
        expect(dbTags.map((t) => t.id)).toEqual([ROOT_TAG_ID, 'tag2']);
      });
    });
  });

  describe('countFiles', () => {
    test('should count files with several tags once', async (backend) => {
      const [file0, file1, file2] = createMockFiles(3);
      await backend.createFilesFromPath(mockLocationPath, [
        { ...file0, tags: ['tag1', 'tag2'] },
        { ...file1, tags: [] },
        { ...file2, tags: ['tag1'] },
      ]);
      expect(await backend.countFiles()).toEqual([3, 1]);
    });
  });

  test('updateInos changes nothing but the ino', async (backend) => {
    const files = createMockFiles(3);
    await backend.createFilesFromPath(mockLocationPath, [...files]);
    await backend.saveFiles([{ ...files[1], tags: ['tag'] }]);

    await backend.updateInos(new Map([['1', 'new']]));

    expect(await backend.fetchFilesByKey('ino', 'new')).toEqual([
      { ...files[1], tags: ['tag'], ino: 'new' },
    ]);
    expect((await backend.fetchFilesByID(['0', '2'])).map((f) => f.ino)).toEqual(['0', '2']);
  });

  describe('searchFiles', () => {
    const day = new Date(2024, 2, 10);
    function createSearchFiles(): FileDTO[] {
      const [file0, file1, file2, file3] = createMockFiles(4);
      return [
        { ...file0, name: 'Apple.jpg', dateCreated: new Date(2024, 2, 10, 0, 0, 0, 0) },
        { ...file1, name: 'APPLE.jpg', dateCreated: new Date(2024, 2, 10, 23, 59, 59, 500) },
        { ...file2, name: 'banana.jpg', dateCreated: new Date(2024, 2, 11, 0, 0, 0, 0) },
        { ...file3, name: 'Cherry.jpg', dateCreated: new Date(2024, 2, 9, 23, 59, 59, 999) },
      ];
    }
    const matchAll: ConditionDTO<FileDTO> = {
      key: 'size',
      valueType: 'number',
      operator: 'greaterThanOrEquals',
      value: 0,
    };
    const cases: [ConditionDTO<FileDTO>, string[]][] = [
      [{ key: 'name', valueType: 'string', operator: 'equals', value: 'Apple.jpg' }, ['0']],
      [
        { key: 'name', valueType: 'string', operator: 'equalsIgnoreCase', value: 'apple.JPG' },
        ['0', '1'],
      ],
      [
        { key: 'name', valueType: 'string', operator: 'notEqual', value: 'Apple.jpg' },
        ['1', '2', '3'],
      ],
      [{ key: 'name', valueType: 'string', operator: 'startsWith', value: 'App' }, ['0']],
      [
        { key: 'name', valueType: 'string', operator: 'startsWithIgnoreCase', value: 'app' },
        ['0', '1'],
      ],
      [{ key: 'dateCreated', valueType: 'date', operator: 'equals', value: day }, ['0', '1']],
      [{ key: 'dateCreated', valueType: 'date', operator: 'notEqual', value: day }, ['2', '3']],
      [{ key: 'dateCreated', valueType: 'date', operator: 'smallerThan', value: day }, ['3']],
      [
        { key: 'dateCreated', valueType: 'date', operator: 'smallerThanOrEquals', value: day },
        ['0', '1', '3'],
      ],
      [{ key: 'dateCreated', valueType: 'date', operator: 'greaterThan', value: day }, ['2']],
      [
        { key: 'dateCreated', valueType: 'date', operator: 'greaterThanOrEquals', value: day },
        ['0', '1', '2'],
      ],
    ];

    for (const [crit, expected] of cases) {
      test(`${crit.key} ${crit.operator} ${JSON.stringify(crit.value)}`, async (backend) => {
        await backend.createFilesFromPath(mockLocationPath, createSearchFiles());
        const search = async (criteria: [ConditionDTO<FileDTO>, ...ConditionDTO<FileDTO>[]]) =>
          (await backend.searchFiles(criteria, 'id', OrderDirection.Asc)).map((f) => f.id);
        // First condition uses the Dexie `where` filter, the next ones the JS lambda
        expect(await search([crit])).toEqual(expected);
        expect(await search([matchAll, crit])).toEqual(expected);
      });
    }
  });
});
