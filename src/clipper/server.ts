import { app } from 'electron';
import fse from 'fs-extra';
import http, { IncomingMessage, Server, ServerResponse } from 'http';
import path from 'path';
import ExifIO from '../../common/ExifIO';
import { SERVER_PORT } from '../../common/config';
import { IMG_EXTENSIONS } from '../api/file';
import { TagDTO } from '../api/tag';

/**
 * The clip server hosts endpoints for our browser extension to import images,
 * optionally including metadata such as tags.
 */

// Contains a single preferences JSON object
const preferencesFilePath = path.join(app.getPath('userData'), 'clipPreferences.json');
// Contains a IImportItem JSON object per line, added when importing images while the main window is closed
const importQueueFilePath = path.join(app.getPath('userData'), 'importQueue.txt');

export interface IImportItem {
  // Path relative to the import location
  filePath: string;
  tagNames: string[];
  dateAdded: Date;
}

// Base64 adds a third, so this allows images up to ~75 MB.
const MAX_BODY_LENGTH = 100 * 1024 * 1024;
// Blocks DNS rebinding: a rebound web page reaches us with its own domain in Host.
const ALLOWED_HOSTS = ['localhost', '127.0.0.1', '[::1]'].map((h) => `${h}:${SERVER_PORT}`);
// Browsers send Origin on every POST from a web page; the extension sends its own scheme or none.
const EXTENSION_ORIGIN = /^(chrome|moz)-extension:\/\//;
// The published extension takes the file extension from the MIME subtype (`image/svg+xml`).
const MIME_SUBTYPE_EXTENSIONS: Record<string, string | undefined> = {
  'svg+xml': 'svg',
  'x-icon': 'ico',
  'vnd.microsoft.icon': 'ico',
};

/** Returns the filename with a supported image extension, or undefined if it has none. */
function toImageFilename(filename: string): string | undefined {
  const dotIndex = filename.lastIndexOf('.');
  if (dotIndex === -1) {
    return undefined;
  }
  const ext = filename.slice(dotIndex + 1).toLowerCase();
  const imgExt = MIME_SUBTYPE_EXTENSIONS[ext] ?? ext;
  return (IMG_EXTENSIONS as readonly string[]).includes(imgExt)
    ? `${filename.slice(0, dotIndex)}.${imgExt}`
    : undefined;
}

/** Resolves to undefined when the body is longer than MAX_BODY_LENGTH. */
function readBody(req: IncomingMessage): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    if (Number(req.headers['content-length']) > MAX_BODY_LENGTH) {
      return resolve(undefined);
    }
    let body = '';
    req.setEncoding('utf8'); // keeps characters split across chunks intact
    req.on('data', (chunk: string) => {
      body += chunk;
      if (body.length > MAX_BODY_LENGTH) {
        resolve(undefined);
        req.destroy(); // no honest Content-Length: stop reading
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function parseJsonObject(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

function reply(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** A class that hosts the clip server that browser extensions can connect to */
class ClipServer {
  /**
   * Sanitizes filename: Some symbols from URLs might not be supported on the filesystem (depends on OS)
   * Check not to overwrite existing files - downloaded images can often have the same name (image.jpg, download.jpg)
   */
  private static async createDownloadPath(
    directory: string,
    filename: string,
    noIncrement?: boolean,
  ) {
    // Sanitize (filter out weird symbols, emojis, etc.)
    const sanitzedFilename = filename.replace(/[^a-zA-Z0-9-_\.\(\)\- ]/g, '_');
    let filePath = path.join(directory, sanitzedFilename);

    const dotIndex = sanitzedFilename.lastIndexOf('.');
    const baseFilename = sanitzedFilename.slice(0, dotIndex);
    const ext = sanitzedFilename.slice(dotIndex + 1);

    function addCountToFilename(num: number) {
      return path.join(directory, `${baseFilename} ${num}.${ext}`);
    }

    // Check if already exists
    let count = 0;
    while (await fse.pathExists(filePath)) {
      count++;
      filePath = addCountToFilename(count);
    }

    // This will return the newest file with the same filename, by not incrementing after the last exiting file
    if (noIncrement) {
      if (count === 1) {
        filePath = path.join(directory, sanitzedFilename);
      } else {
        filePath = addCountToFilename(count - 1);
      }
    }

    return filePath;
  }

  private preferences = {
    isEnabled: false,
    runInBackground: false,
    importLocation: '',
  };

  private server: Server | null = null;
  private importImage: (item: IImportItem) => Promise<boolean>;
  private addTagsToFile: (item: IImportItem) => Promise<boolean>;
  private requestTags: () => Promise<TagDTO[]>;

  /**
   * @param importImage A callback function that imports an image in the database - returns false when database is not accessible.
   * @param addTagsToFile A callback that adds tags to a previously imported image
   * @param requestTags A callback that retrieves all tags stored in the database
   */
  constructor(
    importImage: (item: IImportItem) => Promise<boolean>,
    addTagsToFile: (item: IImportItem) => Promise<boolean>,
    requestTags: () => Promise<TagDTO[]>,
  ) {
    this.importImage = importImage;
    this.addTagsToFile = addTagsToFile;
    this.requestTags = requestTags;

    if (fse.existsSync(preferencesFilePath)) {
      const existingPrefs = fse.readJSONSync(preferencesFilePath);
      this.preferences = {
        ...this.preferences,
        ...existingPrefs,
      };
    }

    if (this.preferences.isEnabled) {
      this.startServer();
    }
  }

  setEnabled(isEnabled: boolean) {
    this.preferences.isEnabled = isEnabled;
    this.savePreferences();
    if (!isEnabled) {
      this.stopServer();
    } else if (!this.server) {
      this.startServer();
    }
  }

  isEnabled() {
    return this.preferences.isEnabled;
  }

  setRunInBackground(isEnabled: boolean) {
    this.preferences.runInBackground = isEnabled;
    this.savePreferences();
  }

  isRunInBackgroundEnabled() {
    return this.preferences.runInBackground;
  }

  setImportLocation(dir: string) {
    this.preferences.importLocation = dir;
    this.savePreferences();
  }

  async getImportQueue(): Promise<IImportItem[]> {
    if (!(await fse.pathExists(importQueueFilePath))) {
      return [];
    }
    const fileContent = await fse.readFile(importQueueFilePath, 'utf8');
    const items = fileContent
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    return items;
  }

  async clearImportQueue(): Promise<void> {
    fse.remove(importQueueFilePath);
  }

  async storeImageWithoutImport(directory: string, filename: string, imgBase64: string) {
    const downloadPath = await ClipServer.createDownloadPath(directory, filename);
    await this.storeImage(directory, downloadPath, imgBase64);
    return downloadPath;
  }

  async storeAndImportImage(
    directory: string,
    filename: string,
    imgBase64: string,
    pageUrl?: string,
  ) {
    const downloadPath = await ClipServer.createDownloadPath(directory, filename);
    console.log('Downloading to', downloadPath);

    await this.storeImage(directory, downloadPath, imgBase64);

    if (pageUrl) {
      await this.storeExifData(downloadPath, pageUrl);
    }

    const item: IImportItem = {
      filePath: downloadPath,
      tagNames: [],
      dateAdded: new Date(),
    };

    // Import into the database: front-end needs to be running
    const isImported = await this.importImage(item);
    if (!isImported) {
      await this.enqueue(item);
    }
  }

  private async storeExifData(filepath: string, pageUrl: string) {
    const exifIO = new ExifIO();
    try {
      await exifIO.initialize();

      await exifIO.writeData(
        filepath,
        {
          // CreatorWorkURL is intended for the profile page, there is no better alterative to store the page url on afaik
          CreatorWorkURL: pageUrl,
        },
        { onlyIfUndefined: true },
      );
    } catch (e) {
      console.error('Could not store exif data on imported image', e);
    } finally {
      await exifIO.close();
    }
  }

  /** Handles one request from the browser extension. Public for tests. */
  async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const { origin, host } = req.headers;
    if (
      (origin !== undefined && !EXTENSION_ORIGIN.test(origin)) ||
      !ALLOWED_HOSTS.includes(host ?? '')
    ) {
      return reply(res, 403, { message: 'Forbidden' });
    }

    try {
      if (req.method === 'GET' && req.url === '/tags') {
        return reply(res, 200, await this.requestTags());
      }
      if (req.method !== 'POST' || (req.url !== '/import-image' && req.url !== '/set-tags')) {
        return reply(res, 404, { message: 'Not found' });
      }

      const body = await readBody(req);
      if (body === undefined) {
        res.setHeader('Connection', 'close');
        return reply(res, 413, { message: 'Request body too large' });
      }
      const data = parseJsonObject(body);
      if (data === undefined || typeof data.filename !== 'string') {
        return reply(res, 400, { message: 'Invalid request' });
      }
      const filename = toImageFilename(data.filename);
      if (filename === undefined) {
        return reply(res, 415, { message: 'Unsupported file type' });
      }
      const directory = this.preferences.importLocation;
      if (directory === '') {
        return reply(res, 503, { message: 'Download folder is not set' });
      }

      if (req.url === '/import-image') {
        const { imgBase64, pageUrl } = data;
        if (
          typeof imgBase64 !== 'string' ||
          (pageUrl !== undefined && typeof pageUrl !== 'string')
        ) {
          return reply(res, 400, { message: 'Invalid request' });
        }
        console.log('Received file', filename);
        await this.storeAndImportImage(directory, filename, imgBase64, pageUrl);
      } else {
        const { tagNames } = data;
        if (!Array.isArray(tagNames) || !tagNames.every((t) => typeof t === 'string')) {
          return reply(res, 400, { message: 'Invalid request' });
        }
        const downloadPath = await ClipServer.createDownloadPath(directory, filename, true);
        const item: IImportItem = {
          filePath: downloadPath,
          tagNames,
          dateAdded: new Date(),
        };
        const isUpdated = await this.addTagsToFile(item);
        if (!isUpdated) {
          await this.replaceLastQueueItem(item);
        }
      }
      reply(res, 200, { message: 'OK!' });
    } catch (e) {
      console.error('An error occurred while handling a clip server request', e);
      reply(res, 500, { message: 'Internal error' });
    }
  }

  private startServer() {
    console.log('Running clip server...');
    this.server = http
      .createServer((req, res) => this.handleRequest(req, res))
      // e.g. the port is taken; without a listener this would crash the main process
      .on('error', (e) => console.error('Clip server error', e))
      .listen(SERVER_PORT, 'localhost');
  }

  private stopServer() {
    console.log('Stopping clip server...');
    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }

  // When the window is not open, add the request to a queue so that it can get imported when the window opens
  private async enqueue(item: IImportItem) {
    await fse.appendFile(importQueueFilePath, `${JSON.stringify(item)}\n`);
  }

  private async replaceLastQueueItem(item: IImportItem) {
    const fileContent = await fse.readFile(importQueueFilePath, 'utf8');
    let lines = fileContent.split('\n');
    if (lines.length > 1) {
      lines[lines.length - 1] = `${JSON.stringify(item)}`;
    } else {
      lines = [`${JSON.stringify(item)}`, ''];
    }
    await fse.writeFile(importQueueFilePath, lines.join('\n'));
  }

  private async storeImage(directory: string, downloadPath: string, imgBase64: string) {
    const rawData = imgBase64.slice(imgBase64.indexOf(',') + 1); // remove base64 header
    await fse.mkdirs(directory);
    await fse.writeFile(downloadPath, rawData, 'base64');
  }

  private savePreferences() {
    fse.writeJSONSync(preferencesFilePath, this.preferences);
  }
}

export default ClipServer;
