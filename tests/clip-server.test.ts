import { app } from 'electron';
import fse from 'fs-extra';
import http from 'http';
import { AddressInfo } from 'net';
import os from 'os';
import path from 'path';

import { SERVER_PORT } from '../common/config';
import ClipServer from '../src/clipper/server';

// clipPreferences.json and importQueue.txt go to a temp folder instead of Electron's userData
jest.mock('electron', () => {
  const fs = jest.requireActual('fs');
  const os = jest.requireActual('os');
  const path = jest.requireActual('path');
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'allusion-clip-userdata-'));
  return { app: { getPath: () => userData } };
});

const EXTENSION = { origin: 'chrome-extension://abcdef' };
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

const importImage = jest.fn(async () => true);
const addTagsToFile = jest.fn(async () => true);
const requestTags = jest.fn(async () => [{ name: 'cat' }] as any);
const clipServer = new ClipServer(importImage, addTagsToFile, requestTags);
const importDir = fse.mkdtempSync(path.join(os.tmpdir(), 'allusion-clip-import-'));
// The real server listens on SERVER_PORT, which a running Allusion may already use
const testServer = http.createServer((req, res) => clipServer.handleRequest(req, res));
let port = 0;

type Response = { status: number; body: any };

function request(
  method: string,
  url: string,
  body?: unknown,
  headers: http.OutgoingHttpHeaders = {},
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path: url,
        headers: { host: `localhost:${SERVER_PORT}`, ...headers },
      },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve({ status: res.statusCode!, body: JSON.parse(data) }));
      },
    );
    req.on('error', reject);
    req.end(typeof body === 'string' ? body : JSON.stringify(body));
  });
}

beforeAll(async () => {
  clipServer.setImportLocation(importDir);
  await new Promise<void>((resolve) => testServer.listen(0, '127.0.0.1', resolve));
  port = (testServer.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise((resolve) => testServer.close(resolve));
  await fse.remove(importDir);
  await fse.remove(app.getPath('userData'));
});

beforeEach(() => jest.clearAllMocks());

describe('clip server', () => {
  it('imports an image and tags it', async () => {
    const res = await request(
      'POST',
      '/import-image',
      { filename: 'cat.png', imgBase64: PNG },
      EXTENSION,
    );
    const filePath = path.join(importDir, 'cat.png');
    expect(res).toEqual({ status: 200, body: { message: 'OK!' } });
    expect(await fse.pathExists(filePath)).toBe(true);
    expect(importImage).toHaveBeenCalledWith(expect.objectContaining({ filePath }));

    const tagged = await request('POST', '/set-tags', { filename: 'cat.png', tagNames: ['cat'] });
    expect(tagged.status).toBe(200);
    expect(addTagsToFile).toHaveBeenCalledWith(
      expect.objectContaining({ filePath, tagNames: ['cat'] }),
    );
  });

  it('maps MIME subtypes from the published extension to file extensions', async () => {
    const res = await request('POST', '/import-image', {
      filename: 'logo.svg+xml',
      imgBase64: PNG,
    });
    expect(res.status).toBe(200);
    expect(await fse.pathExists(path.join(importDir, 'logo.svg'))).toBe(true);
  });

  it('serves tags to the extension', async () => {
    expect(await request('GET', '/tags', undefined, EXTENSION)).toEqual({
      status: 200,
      body: [{ name: 'cat' }],
    });
  });

  it.each(['https://evil.example', 'null'])(
    'rejects requests from web pages (%s)',
    async (origin) => {
      const body = { filename: 'evil.png', imgBase64: PNG };
      expect((await request('POST', '/import-image', body, { origin })).status).toBe(403);
      expect(await fse.pathExists(path.join(importDir, 'evil.png'))).toBe(false);
    },
  );

  it('rejects a foreign Host (DNS rebinding)', async () => {
    const res = await request('GET', '/tags', undefined, { host: `evil.example:${SERVER_PORT}` });
    expect(res.status).toBe(403);
    expect(requestTags).not.toHaveBeenCalled();
  });

  it.each(['payload.exe', 'payload.png.lnk', 'no-extension'])('rejects %s', async (filename) => {
    const res = await request('POST', '/import-image', { filename, imgBase64: PNG });
    expect(res.status).toBe(415);
    expect(await fse.readdir(importDir)).not.toContain(filename);
  });

  it.each([
    ['malformed JSON', '{'],
    ['not an object', '"cat.png"'],
    ['missing image', { filename: 'cat.png' }],
  ])('rejects %s', async (_, body) => {
    expect((await request('POST', '/import-image', body)).status).toBe(400);
  });

  it('rejects tags that are not strings', async () => {
    const res = await request('POST', '/set-tags', { filename: 'cat.png', tagNames: [1] });
    expect(res.status).toBe(400);
    expect(addTagsToFile).not.toHaveBeenCalled();
  });

  it('rejects a body over the limit by Content-Length without reading it', async () => {
    const res = await new Promise<number>((resolve, reject) => {
      const req = http.request({
        host: '127.0.0.1',
        port,
        method: 'POST',
        path: '/import-image',
        headers: { host: `localhost:${SERVER_PORT}`, 'content-length': 1e9 },
      });
      req.on('response', (r) => {
        resolve(r.statusCode!);
        req.destroy();
      });
      req.on('error', reject);
      req.flushHeaders();
    });
    expect(res).toBe(413);
  });

  it('answers unknown routes with 404', async () => {
    expect((await request('GET', '/import-image')).status).toBe(404);
    expect((await request('POST', '/elsewhere', {})).status).toBe(404);
  });

  it('does not leak exception text', async () => {
    requestTags.mockRejectedValueOnce(new Error('C:\\Users\\secret'));
    const res = await request('GET', '/tags');
    expect(res).toEqual({ status: 500, body: { message: 'Internal error' } });
  });
});
