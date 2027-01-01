'use strict';

// Adapted from the 0BSD Drive client in L3G5/soviet_movies. See 0BSD.txt.
// Nothing is loaded from Google before the user requests the connection.
// A short-lived access token belongs to this tab only.
const GoogleArchive = (() => {
  const scope = 'https://www.googleapis.com/auth/drive.appdata';
  const api = 'https://www.googleapis.com/drive/v3/';
  const upload = 'https://www.googleapis.com/upload/drive/v3/files';
  const fileName = 'science-fiction-atlas-library-v1.bin';
  const maxSize = 24 * 1024 * 1024;
  let token = '',
    expires = 0,
    profile = null,
    identityScript = null;
  const ready = () => !!token && Date.now() + 10000 < expires;
  const account = () => (ready() ? profile : null);
  function disconnect() {
    token = '';
    expires = 0;
    profile = null;
  }
  function loadIdentity() {
    if (globalThis.google?.accounts?.oauth2) return Promise.resolve();
    if (!identityScript)
      identityScript = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        const timer = setTimeout(() => script.onerror(), 18000);
        script.referrerPolicy =
          location.protocol === 'http:' ? 'no-referrer-when-downgrade' : 'strict-origin-when-cross-origin';
        script.onload = () => {
          clearTimeout(timer);
          resolve();
        };
        script.onerror = () => {
          clearTimeout(timer);
          identityScript = null;
          script.remove();
          reject(Error('Google sign-in could not load. Check your connection and browser settings.'));
        };
        document.head.append(script);
      });
    return identityScript;
  }
  function authorize(clientId) {
    return new Promise((resolve, reject) => {
      if (!globalThis.google?.accounts?.oauth2) return reject(Error('Google sign-in is still loading.'));
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope,
        include_granted_scopes: false,
        callback: async (response) => {
          if (response.error || !response.access_token) return reject(Error('Google did not grant access.'));
          if (response.scope && !response.scope.split(' ').includes(scope))
            return reject(Error('The Atlas needs permission to store its app data.'));
          token = response.access_token;
          expires = Date.now() + 1000 * Number(response.expires_in || 3600);
          try {
            const info = await request(api + 'about?fields=user(permissionId,displayName)');
            if (!info.user?.permissionId) throw Error('Could not identify the Google account.');
            profile = { id: info.user.permissionId, name: info.user.displayName || 'Google Drive' };
            resolve(profile);
          } catch (e) {
            disconnect();
            reject(e);
          }
        },
        error_callback: () => reject(Error('The Google window closed or was blocked by the browser.')),
      });
      client.requestAccessToken({ prompt: 'select_account' });
    });
  }
  async function request(url, init = {}, type = 'json') {
    if (!ready()) throw Error('Google session expired. Sign in again to sync.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const response = await fetch(url, {
        ...init,
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
        headers: { ...init.headers, Authorization: 'Bearer ' + token },
      });
      if (response.status === 401) {
        disconnect();
        throw Error('Google access expired. Sign in again.');
      }
      if (response.status === 404 && init.method === 'DELETE') return;
      if (!response.ok) {
        const message =
          response.status === 403
            ? 'Check the app data permission and whether Google Drive API is enabled.'
            : response.status === 429
              ? 'Too many requests. Try again later.'
              : response.status === 404
                ? 'Another device changed the data. Try syncing again.'
                : 'Try syncing again later.';
        throw Error('Google Drive (' + response.status + '). ' + message);
      }
      if (response.status === 204) return;
      if (type === 'bytes') return new Uint8Array(await response.arrayBuffer());
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }
  async function list() {
    const files = [];
    let pageToken = '';
    do {
      const qs = new URLSearchParams({
        spaces: 'appDataFolder',
        q: "name = '" + fileName + "' and trashed = false",
        fields: 'nextPageToken,incompleteSearch,files(id,name,modifiedTime,size)',
        pageSize: '100',
      });
      if (pageToken) qs.set('pageToken', pageToken);
      const result = await request(api + 'files?' + qs);
      if (result.incompleteSearch || !Array.isArray(result.files))
        throw Error('Google Drive returned an incomplete file list.');
      files.push(...result.files.filter((f) => f.name === fileName));
      pageToken = result.nextPageToken;
      if (files.length > 250) throw Error('Too many copies to sync safely.');
    } while (pageToken);
    return files;
  }
  function url(file) {
    if (!/^[a-zA-Z0-9_-]+$/.test(file.id)) throw Error('Invalid Drive file ID.');
    return api + 'files/' + file.id;
  }
  async function read(file) {
    if (+file.size > maxSize) throw Error('Library file exceeds 24 MB.');
    const bytes = await request(url(file) + '?alt=media', {}, 'bytes');
    if (bytes.byteLength > maxSize) throw Error('File exceeds 24 MB.');
    let raw = bytes;
    if (bytes[0] === 31 && bytes[1] === 139) {
      if (bytes.length < 18 || new DataView(bytes.buffer).getUint32(bytes.length - 4, true) > maxSize)
        throw Error('Library archive is too large.');
      const size = new DataView(bytes.buffer).getUint32(bytes.length - 4, true);
      raw = fflate.gunzipSync(bytes, { out: new Uint8Array(size) });
      if (raw.length !== size) throw Error('Incomplete library archive.');
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(raw);
  }
  async function pull() {
    const files = await list();
    const heads = [];
    for (const f of files) heads.push(AtlasLibrary.unpack(await read(f)));
    return { files, heads };
  }
  async function create(text) {
    let body = new Blob([text], { type: 'application/json' });
    if (body.size > maxSize) throw Error('Library exceeds 24 MB. Export a JSON backup.');
    let mime = 'application/json';
    if (body.size > 4000000 && globalThis.CompressionStream) {
      body = await new Response(body.stream().pipeThrough(new CompressionStream('gzip'))).blob();
      mime = 'application/gzip';
    }
    if (body.size > 4800000) throw Error('Library exceeds the upload limit. Export a JSON backup.');
    const boundary = 'atlas_' + AtlasLibrary.uid();
    const metadata = { name: fileName, parents: ['appDataFolder'], mimeType: mime };
    const data = new Blob(
      [
        '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',
        JSON.stringify(metadata),
        '\r\n--' + boundary + '\r\nContent-Type: ' + mime + '\r\n\r\n',
        body,
        '\r\n--' + boundary + '--\r\n',
      ],
      { type: 'multipart/related; boundary=' + boundary }
    );
    return request(upload + '?uploadType=multipart&fields=id,size,name', {
      method: 'POST',
      headers: { 'Content-Type': data.type },
      body: await data.arrayBuffer(),
    });
  }
  // Each sync creates a new immutable head. Never overwrite an unseen edit
  // or delete anything until this upload has been read back end-to-end.
  async function publish(doc, observed) {
    const text = AtlasLibrary.pack(doc);
    const file = await create(text);
    if (!file?.id || file.name !== fileName || (await read(file)) !== text)
      throw Error('Could not verify the Drive upload. Earlier copies are intact.');
    for (const old of observed) if (old.id !== file.id) await request(url(old), { method: 'DELETE' });
    return file;
  }
  async function erase() {
    for (const file of await list()) await request(url(file), { method: 'DELETE' });
  }
  return { scope, loadIdentity, authorize, disconnect, ready, account, pull, publish, erase };
})();
