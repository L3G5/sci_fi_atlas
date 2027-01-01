'use strict';
// No account, credentials or outside requests. Two isolated browsers interact
// with the same in-memory Drive service over the normal app request paths.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const playwright = require('playwright');
const { context, open, finished, click, dismiss, errors, expectedConsole } = require('./browser.cjs');
const fileName = 'science-fiction-atlas-library-v1.bin',
  scope = 'https://www.googleapis.com/auth/drive.appdata';
const L = require('../docs/app/library.js');
const files = new Map([['movies', { name: 'kino-sssr-library-v3.bin', data: 'unrelated archive' }]]);
let sessions = 0,
  writes = 0,
  reads = 0,
  corrupt = '',
  expire = false,
  corruptNext = false;
const fileList = () => [...files].filter(([id, f]) => f.name === fileName);
async function device(browser) {
  const c = await context(browser);
  const p = await c.newPage();
  await p.route('https://accounts.google.com/gsi/client', (r) => {
    sessions++;
    return r.fulfill({
      contentType: 'application/javascript',
      body: "window.google={accounts:{oauth2:{initTokenClient(opts){window.testScope=opts.scope;return {requestAccessToken(){opts.callback({scope:opts.scope,access_token:'mock-credential',expires_in:3600})}}}}}};",
    });
  });
  await p.route('https://www.googleapis.com/**', async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
      'access-control-allow-headers': 'Authorization, Content-Type',
    };
    const send = (data, status = 200) =>
      route.fulfill({
        headers,
        status,
        body: typeof data === 'string' ? data : JSON.stringify(data),
        contentType: 'application/json',
      });
    try {
      if (req.method() === 'OPTIONS') return send('');
      assert.equal(req.headers().authorization, 'Bearer mock-credential');
      if (expire) {
        expire = false;
        return send({}, 401);
      }
      if (u.pathname === '/drive/v3/about')
        return send({ user: { permissionId: 'sample', displayName: 'Atlas reader' } });
      if (u.pathname === '/drive/v3/files') {
        assert.equal(u.searchParams.get('spaces'), 'appDataFolder');
        assert.equal(u.searchParams.get('q'), "name = '" + fileName + "' and trashed = false");
        return send({
          files: [...files].map(([id, f]) => ({ id, name: f.name, size: String(f.data.length) })),
        });
      }
      if (u.pathname === '/upload/drive/v3/files') {
        assert.equal(req.method(), 'POST');
        const boundary = req.headers()['content-type'].split('boundary=')[1];
        const parts = req
          .postDataBuffer()
          .toString('utf8')
          .split('--' + boundary);
        const metadata = JSON.parse(parts[1].split('\r\n\r\n')[1]);
        assert.deepEqual(metadata, {
          name: fileName,
          parents: ['appDataFolder'],
          mimeType: 'application/json',
        });
        const data = parts[2].split('\r\n\r\n')[1].trim();
        assert.ok(!data.includes('mock-credential'));
        L.unpack(data);
        const id = 'id' + ++writes;
        files.set(id, { name: fileName, data });
        if (corruptNext) {
          corruptNext = false;
          corrupt = id;
        }
        return send({ id, name: fileName, size: String(data.length) });
      }
      const id = u.pathname.split('/').pop();
      assert.notEqual(id, 'movies', 'The Atlas must never touch unrelated files');
      if (!files.has(id)) return send({}, 404);
      if (req.method() === 'DELETE') {
        files.delete(id);
        return send('', 204);
      }
      assert.equal(u.searchParams.get('alt'), 'media');
      reads++;
      return send(id === corrupt ? 'damage' : files.get(id).data);
    } catch (error) {
      errors.push(error.message);
      console.error('Fixture:', error);
      return send({}, 400);
    }
  });
  await open(p, '#work=482c5ea434a');
  return p;
}
async function connect(p) {
  await click(p, 'sync');
  await click(p, 'connect');
  await p.waitForFunction(() => GoogleArchive.ready() || (!syncBusy && globalThis.google?.accounts));
  if (!(await p.evaluate(() => GoogleArchive.ready()))) await click(p, 'connect');
  await p.waitForSelector('[data-do=syncNow]');
  assert.equal(await p.evaluate(() => window.testScope), scope);
  assert.ok(
    await p.evaluate(
      () =>
        !JSON.stringify(localStorage).includes('mock-credential') &&
        !JSON.stringify(sessionStorage).includes('mock-credential')
    )
  );
}
async function sync(p) {
  if (!(await p.isVisible('#drivePanel'))) await click(p, 'sync');
  await click(p, 'syncNow');
  await p.waitForFunction(() => !syncBusy);
}
async function note(p, text) {
  if (await p.isVisible('#modal')) await dismiss(p);
  await click(p, 'tab:journal');
  await p.fill('#myNote', text);
  await p.locator('#myNote').blur();
  await finished(p);
}
(async () => {
  if (process.env.LIVE_URL) throw Error('Run Drive fixtures locally.');
  const browser = await playwright[process.env.ATLAS_BROWSER || 'chromium'].launch({
    headless: true,
    executablePath: process.env.ATLAS_EXECUTABLE,
  });
  try {
    const a = await device(browser),
      b = await device(browser);
    assert.equal(sessions, 0);
    await note(a, 'original note');
    await connect(a);
    assert.equal(writes, 0);
    assert.equal(reads, 0);
    await sync(a);
    assert.equal(writes, 1);
    assert.equal(fileList().length, 1);
    assert.equal(await a.innerText('#syncStatus'), 'Library is up to date.');
    await connect(b);
    await sync(b);
    assert.equal(await b.evaluate(() => entryFor(active).note), 'original note');
    assert.equal(writes, 1);
    console.log('Drive connects only on request, confirms before upload and restores a second browser');
    await note(b, 'edit from B');
    await note(a, 'edit from A');
    await sync(a);
    await sync(b);
    await b.waitForSelector('[data-decision="both"]');
    await b.click('[data-decision="both"]');
    await b.waitForFunction(() => !syncBusy);
    await sync(a);
    const merged = await a.evaluate(() => entryFor(active).note);
    assert.ok(merged.includes('edit from A') && merged.includes('edit from B'));
    assert.equal(fileList().length, 1);
    console.log('Concurrent text choices retain both versions');
    await b.click('#cloud');
    await b.check('#autoSync');
    await dismiss(b);
    await note(b, 'auto merge');
    await b.waitForTimeout(2800);
    await b.waitForFunction(() => !syncBusy);
    await sync(a);
    assert.equal(await a.evaluate(() => entryFor(active).note), 'auto merge');
    await note(a, 'verification test');
    const old = fileList()[0][0];
    corruptNext = true;
    await sync(a);
    assert.match(await a.innerText('#syncStatus'), /Could not verify/);
    assert.ok(files.has(old), 'prior Drive copy must survive failed verification');
    corrupt = '';
    await sync(a);
    assert.equal(fileList().length, 1);
    console.log('Automatic sync, read-back verification and failed upload recovery');
    expire = true;
    // Chromium also logs the synthetic response to the console. Firefox doesn't.
    expectedConsole.set(
      a,
      (m) =>
        m.location().url.startsWith('https://www.googleapis.com/drive/v3/files?') &&
        m.text() === 'Failed to load resource: the server responded with a status of 401 (Unauthorized)'
    );
    await sync(a);
    expectedConsole.delete(a);
    assert.equal(expire, false);
    assert.equal(await a.evaluate(() => GoogleArchive.ready()), false);
    assert.match(await a.innerText('#syncStatus'), /expired/);
    await dismiss(a);
    await connect(a);
    await click(a, 'eraseDrive');
    await a.click('#confirmChange');
    await a.waitForFunction(() => !syncBusy);
    assert.equal(fileList().length, 0);
    assert.equal(files.get('movies').data, 'unrelated archive');
    assert.equal(await a.evaluate(() => entryFor(active).note), 'verification test');
    await click(a, 'disconnect');
    await dismiss(a);
    console.log('Expiry, reconnect, explicit cloud deletion and film archive isolation');

    // Cross-version backup, download, malformed data and import flows.
    await click(a, 'sync');
    const [download] = await Promise.all([a.waitForEvent('download'), click(a, 'exportLibrary')]);
    const backup = fs.readFileSync(await download.path(), 'utf8');
    assert.ok(!backup.includes('mock-credential'));
    L.unpack(backup);
    const d = await device(browser);
    await click(d, 'sync');
    async function importFile(content) {
      const [chooser] = await Promise.all([d.waitForEvent('filechooser'), click(d, 'import')]);
      await chooser.setFiles({
        name: 'backup.json',
        mimeType: 'application/json',
        buffer: Buffer.from(content),
      });
    }
    await importFile(backup);
    await d.click('#confirmChange');
    assert.equal(await d.evaluate(() => entryFor(active).note), 'verification test');
    await click(d, 'sync');
    await importFile(
      JSON.stringify({ atlas: 'Science Fiction Atlas', works: [{ id: '9bf93c5dc57' }, { id: 'unknown' }] })
    );
    await d.click('#confirmChange');
    assert.equal(await d.evaluate(() => isSaved(idIndex.get('9bf93c5dc57'))), true);
    await click(d, 'sync');
    await importFile('{"format":"unrelated"}');
    await d.waitForSelector('#dialogBody h2:has-text("Import failed")');
    assert.equal(await d.evaluate(() => entryFor(active).note), 'verification test');
    await finished(d);
    const other = await d.context().newPage();
    await open(other, '#work=482c5ea434a');
    assert.equal(await other.evaluate(() => entryFor(active).note), 'verification test');
    await other.keyboard.press('b');
    await finished(other);
    await d.waitForFunction(() => isSaved(active));
    console.log('JSON backups, legacy list import, malformed files and multi-tab browser storage');
    // Keep both inputs focused to simulate overlapping drafts in the same browser.
    await dismiss(d);
    for (const p of [d, other]) {
      await click(p, 'tab:journal');
      await p.focus('#myNote');
    }
    await other.fill('#myNote', 'new text in the other tab');
    await finished(other);
    await d.fill('#myNote', 'the first draft');
    await d.waitForFunction(() => !!localConflict);
    // Open the choices in the same turn as another input, before IndexedDB catches up.
    await d.evaluate(() => {
      const note = $('myNote');
      note.value = 'the very latest draft';
      note.dispatchEvent(new Event('input'));
      $('storageWarning').click();
    });
    await d.waitForSelector('[data-decision="both"]');
    assert.match(await d.innerText('#dialogBody'), /the very latest draft/);
    await d.click('[data-decision="both"]');
    await finished(d);
    await other.locator('#myNote').blur();
    await other.waitForFunction(() => entryFor(active).note.includes('very latest'));
    for (const p of [d, other]) {
      const value = await p.inputValue('#myNote');
      assert.ok(value.includes('new text in the other tab'));
      assert.ok(value.includes('the very latest draft'));
    }
    console.log('Overlapping edits in two tabs retain the newest local draft');
    assert.deepEqual(errors, []);
    console.log('Drive and transfer checks passed.');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
