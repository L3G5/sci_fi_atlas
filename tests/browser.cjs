'use strict';
// Browser integration tests for published files without opening a local port.
// Pass an absolute standalone HTML path to exercise file:// with networking off.
// LIVE_URL switches to real hosting and also tests service worker offline use.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const playwright = require('playwright');
const root = path.resolve(__dirname, '..'),
  docs = path.join(root, 'docs');
const local = 'https://atlas.test/sci_fi_atlas/';
const live = process.env.LIVE_URL;
const standalone = process.argv[2] && path.resolve(process.argv[2]);
const url = standalone ? pathToFileURL(standalone).href : live || local;
const errors = [];
// Allow one specific browser message only while its failure is being simulated.
const expectedConsole = new WeakMap();
const rootDir = path.join(root, 'build');
fs.mkdirSync(rootDir, { recursive: true });
function checkPage(p) {
  p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => {
    errors.push(String(e));
    console.error(e.stack || e);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') {
      if (expectedConsole.get(p)?.(m)) {
        expectedConsole.delete(p);
        return;
      }
      errors.push(m.text().slice(0, 260));
      console.error(errors.at(-1));
    }
  });
}
async function context(browser, viewport = { width: 1380, height: 880 }) {
  const c = await browser.newContext({
    viewport,
    offline: !!standalone,
    reducedMotion: 'reduce',
    serviceWorkers: live ? 'allow' : 'block',
  });
  if (!live && !standalone)
    await c.route('**/*', (route) => {
      const source = route.request().url();
      if (!source.startsWith(local)) {
        errors.push('Unexpected third-party request ' + source.slice(0, 80));
        return route.abort();
      }
      const asset = source.slice(local.length).split(/[?#]/)[0] || 'index.html';
      const file = path.resolve(docs, asset);
      if (!file.startsWith(docs + path.sep) || !fs.existsSync(file)) {
        errors.push('Missing asset ' + asset);
        return route.abort();
      }
      return route.fulfill({ path: file });
    });
  c.on('page', checkPage);
  return c;
}
async function ready(p) {
  await p.waitForFunction(() => document.getElementById('splash')?.hidden, {}, { timeout: 90000 });
}
async function open(p, hash = '') {
  await p.goto(url + hash, { timeout: 90000 });
  await ready(p);
}
const cmd = (name) => '[data-do="' + name + '"]';
const click = (p, name) => p.locator(cmd(name)).first().click();
const evaluation = (p, source) => p.evaluate(source);
async function finished(p) {
  await p.waitForFunction(() => !localBusy && !saveAgain);
  assert.equal(await p.locator('#storageWarning').isVisible(), false);
}
async function dismiss(p) {
  await p.keyboard.press('Escape');
  await p.locator('#modal').waitFor({ state: 'hidden' });
}
async function find(p, query) {
  await p.fill('#query', query);
  await p.locator('#suggest .result').first().click();
}
async function basic(p) {
  await open(p);
  assert.match(await p.innerText('#mapcount'), /5,538 works/);
  assert.deepEqual(
    await evaluation(p, '[W.length,A.length,readingCount,unique(W.map(d=>d.lang)).length]'),
    [5538, 6656, 3760, 50]
  );
  assert.equal(await p.innerText('#reader h1'), 'Star Maker');
  await p.locator('#edition').click();
  await click(p, 'edition:readings');
  assert.match(await p.innerText('#mapcount'), /3,760 works/);
  assert.ok(await evaluation(p, 'selection.every(i=>W[i].essay&&W[i].near.every(([j])=>W[j].essay))'));
  await p.locator('#edition').click();
  await click(p, 'edition:expanded');
  await find(p, '钱莉芳');
  assert.equal(await p.innerText('#reader h1'), 'Tianyi');
  await click(p, 'tab:record');
  await p.waitForFunction(() => document.querySelector('#article')?.innerText.includes('150,000'));
  await find(p, 'Solaris');
  assert.equal(await p.innerText('#reader h1'), 'Solaris');
  await click(p, 'tab:plot');
  await p.waitForSelector('#article .lit');
  await p.evaluate(() => (document.getElementById('readscroll').scrollTop = 314));
  await p.keyboard.press('[');
  assert.equal(await p.innerText('#reader h1'), 'Tianyi');
  await p.keyboard.press(']');
  assert.equal(await p.innerText('#reader h1'), 'Solaris');
  await p.waitForSelector('#article .lit');
  assert.equal(await evaluation(p, 'tab'), 'plot');
  assert.ok(await evaluation(p, "$('readscroll').scrollTop>300"));
  await p.fill('#query', 'Dune');
  await p
    .locator('#suggest .result')
    .first()
    .click({ modifiers: ['Shift'] });
  assert.equal(await p.innerText('#reader h1'), 'Solaris');
  await p.keyboard.press('Escape');
  await p.keyboard.press(']');
  assert.equal(await p.innerText('#reader h1'), 'Dune');
  await p.keyboard.press('x');
  assert.equal(await p.innerText('#reader h1'), 'Solaris');
  await p.keyboard.press('Shift+x');
  assert.equal(await p.innerText('#reader h1'), 'Dune');
  await p.keyboard.press('f');
  assert.ok(await p.locator('#reader.maximized').count());
  await p.keyboard.press('Escape');
  assert.ok(!(await p.locator('#reader.maximized').count()));
  await click(p, 'float');
  assert.equal(await p.locator('#reader.floating').count(), 1);
  await click(p, 'float');
  assert.equal(await p.locator('#reader.floating').count(), 0);
  await p.locator('#openTabs').click();
  await click(p, 'gather');
  await p.fill('#createAndAssign', 'Universe');
  await p.click('#assignForm button[type=submit]');
  await finished(p);
  assert.equal(await evaluation(p, "[...lib.folders.values()].find(f=>f.name==='Universe').ids.size"), 4);
  console.log('Maps, multilingual lookup, tabs, resizable reader, group folder');
}
async function journal(p) {
  await p.keyboard.press('b');
  assert.equal(await p.getAttribute('#keep', 'aria-pressed'), 'true');
  await p.keyboard.press('Shift+b');
  await p.fill('#createAndAssign', 'To read');
  await p.click('#assignForm button[type=submit]');
  await p.keyboard.press('n');
  await p.fill('#myNote', 'salt, spice & sand <b>private</b>');
  await p.fill('#myReview', 'A test of patience\nand power');
  await p.selectOption('#myStatus', 'finished');
  await p.fill('#myDate', '2024-02-29');
  await p.locator('#myDate').blur();
  await click(p, 'rate:4');
  await finished(p);
  assert.equal(await p.inputValue('#myNote'), 'salt, spice & sand <b>private</b>');
  assert.equal(await p.inputValue('#myDate'), '2024-02-29');
  await p.focus('#myReview');
  await p.keyboard.type(' bfmt[]?');
  assert.equal(await evaluation(p, 'tab'), 'journal');
  assert.equal(await p.getAttribute('#keep', 'aria-pressed'), 'true');
  assert.ok(!p.url().includes('sand'));
  await finished(p);
  await p.reload({ timeout: 90000 });
  await ready(p);
  assert.equal(await evaluation(p, 'openBooks.length'), 4);
  assert.equal(await evaluation(p, 'tab'), 'journal');
  assert.equal(await p.getAttribute(cmd('rate:4'), 'aria-pressed'), 'true');
  assert.equal(await p.inputValue('#myNote'), 'salt, spice & sand <b>private</b>');
  assert.equal(await p.inputValue('#myDate'), '2024-02-29');
  await p.fill('#query', 'spice & sand');
  await click(p, 'searchMine');
  assert.equal(await p.innerText('#indexTotal'), '1 work');
  assert.match(await p.innerText('.listrow'), /<b>private<\/b>/);
  assert.equal(await p.locator('.listrow b').count(), 0);
  await click(p, 'library');
  await click(p, 'libraryFilter:hasReview');
  assert.equal(await p.innerText('#indexTotal'), '1 work');
  await p.locator('.listrow').first().click();
  await click(p, 'tab:journal');
  assert.ok((await p.inputValue('#myReview')).includes('patience'));
  await click(p, 'library');
  await p.locator('button[title="Rename To read"]').click();
  await p.fill('#nameInput', 'Next up');
  await p.click('#nameForm button[type=submit]');
  await p.locator('button[title="Delete Next up"]').click();
  await p.click('#confirmChange');
  await p.click('#notice button');
  assert.ok(await evaluation(p, "[...lib.folders.values()].some(f=>f.name==='Next up'&&f.ids.size===1)"));
  await finished(p);
  console.log('Notes, reviews, rating, date, keyboard safety, reload, personal search, undo');
}
async function filters(p) {
  if (await p.isVisible('#reset')) await p.click('#reset');
  await p.click('[data-facet="lang"]');
  await p.fill('#facetSearch', 'French');
  await p.check('[data-include="fr"]');
  await p.fill('#facetSearch', 'Polish');
  await p.check('[data-include="pl"]');
  await click(p, 'pick:form');
  await p.click('[data-exclude="Short story"]');
  await click(p, 'pick:more');
  await p.fill('[data-param=from]', '1900');
  await p.fill('[data-param=to]', '1980');
  await click(p, 'apply');
  assert.ok(
    await evaluation(
      p,
      "selection.length>0&&selection.length===W.filter(d=>['pl','fr'].includes(d.lang)&&d.form!=='Short story'&&d.year>=1900&&d.year<=1980).length"
    )
  );
  const matches = await evaluation(p, 'selection.length');
  await click(p, 'saveSearch');
  await p.fill('#nameInput', 'Two languages');
  await p.click('#nameForm button[type=submit]');
  await p.click('#reset');
  await click(p, 'library');
  await p.locator('[data-do^="openPreset:"]').click();
  assert.equal(await evaluation(p, 'selection.length'), matches);
  await p.locator('#indexbadges [data-drop=years]').click();
  assert.ok((await evaluation(p, 'selection.length')) > matches);
  await p.click('#reset');
  await p.click('[data-facet=more]');
  await click(p, 'pick:source');
  await p.check('[data-include="Hugo"]');
  await p.check('[data-include="Nebula"]');
  await p.check('#matchAll');
  await p.check('[data-toggle="wins"]');
  await click(p, 'apply');
  assert.ok(
    await evaluation(
      p,
      "selection.length>0&&selection.every(i=>['Hugo','Nebula'].every(k=>bucket(i).some(a=>a.award[0]===k&&a.award[2])))"
    )
  );
  await p.click('#reset');
  await p.check('#checkVisible');
  assert.equal(await evaluation(p, 'checked.size'), 120);
  await click(p, 'selectMatches');
  assert.equal(await evaluation(p, 'checked.size'), 5538);
  await click(p, 'uncheck');
  await p.locator('[data-select]').nth(0).click();
  await p
    .locator('[data-select]')
    .nth(4)
    .click({ modifiers: ['Shift'] });
  assert.equal(await evaluation(p, 'checked.size'), 5);
  await click(p, 'assignBulk');
  await p.fill('#createAndAssign', 'First five');
  await p.click('#assignForm button[type=submit]');
  await click(p, 'library');
  await p.locator('.folderOpen').filter({ hasText: 'First five' }).click();
  assert.equal(await p.innerText('#indexTotal'), '5 works');
  await p.click('#reset');
  await p.fill('#query', 'melange');
  await click(p, 'searchInside');
  await p.waitForFunction(() => filter.inside === 'melange' && selection.length > 0, {}, { timeout: 75000 });
  await p.locator('.listrow').first().click();
  await p.waitForSelector('#article mark');
  await click(p, 'nextHit');
  assert.ok(await p.locator('mark.current').count());
  await p.click('#reset');
  await finished(p);
  console.log('Include, exclude, year, saved search, award intersection, range & all, full text');
}

async function sourcesAndMap(p) {
  await p.click('[data-view="sources"]');
  await click(p, 'source:archive');
  await p.selectOption('#asource', 'Hugo');
  await p.selectOption('#astatus', 'winner');
  assert.ok((await p.locator('.archrow').count()) > 5);
  await p.locator('.archrow [data-work]').first().click();
  assert.equal(await evaluation(p, 'view'), 'map');
  await click(p, 'tours');
  await p.locator('.tourTile').first().click();
  await p.locator('[data-do^="tour:"]').first().click();
  assert.ok(await evaluation(p, 'pathNodes.length>=3'));
  await click(p, 'clearPath');
  assert.equal(await evaluation(p, 'pathNodes.length'), 0);
  await click(p, 'tab:near');
  await click(p, 'newPath');
  await p.fill('#toWork', 'Solaris');
  await p.locator('#routeHits .relation').first().click();
  assert.ok(await evaluation(p, 'pathNodes.length>=2'));
  await click(p, 'clearPath');
  await click(p, 'background');
  const star = await p.evaluate(() => {
    const i = layoutOrder.find(
      (i) => !findTab(i) && within(positions[i], -150) && pick(...positions[i])?.i === i
    );
    const r = cvs.getBoundingClientRect();
    return { i, x: r.x + positions[i][0], y: r.y + positions[i][1], a: active };
  });
  await p.mouse.click(star.x, star.y);
  assert.equal(await evaluation(p, 'active'), star.a);
  assert.ok(await p.evaluate((i) => !!findTab(i), star.i));
  await click(p, 'background');
  await click(p, 'mapOptions');
  await p.selectOption('#previewLines', '6');
  await p.uncheck('#showLabels');
  await click(p, 'larger');
  await click(p, 'dismiss');
  assert.deepEqual(await evaluation(p, '[mapPrefs.labels,mapPrefs.preview,mapPrefs.fontSize]'), [
    false,
    6,
    19,
  ]);
  console.log('Source archive, guided and custom paths, map hit targets, background tabs, display options');
}
async function navigation(p) {
  await p.click('#home');
  await find(p, 'Solaris');
  await find(p, 'Dune');
  await p.goBack();
  await p.waitForFunction(() => W[active]?.title === 'Solaris');
  await p.goForward();
  await p.waitForFunction(() => W[active]?.title === 'Dune');
  await p.click('[data-view=index]');
  await p.keyboard.press('j');
  const cur = await evaluation(p, 'active');
  await p.keyboard.press('k');
  assert.notEqual(await evaluation(p, 'active'), cur);
  await p.keyboard.press('?');
  await p.waitForSelector('.keys');
  await dismiss(p);
  await p.keyboard.press('m');
  assert.equal(await evaluation(p, 'view'), 'map');
  console.log('Browser back and forward, shortcuts, result navigation');
}
async function mobile(p) {
  await open(p);
  assert.ok(await p.locator('#reader.collapsed').count());
  await p.click('#reader h1');
  await click(p, 'tab:journal');
  await p.fill('#myNote', 'An observation on a phone.');
  await click(p, 'assign');
  await p.fill('#createAndAssign', 'Travel');
  await p.click('#assignForm button[type=submit]');
  await click(p, 'close');
  await p.click('[data-view=index]');
  await p.click('[data-facet=more]');
  await p.selectOption('#groupPicker', 'lang');
  await p.fill('#facetSearch', 'Finnish');
  await p.check('[data-include=fi]');
  await click(p, 'apply');
  assert.equal(await p.innerText('#indexTotal'), '17 works');
  await p.locator('.listrow').first().click();
  await p.locator('#openTabs').click();
  await p.locator('#tabRows .folderOpen').first().click();
  assert.equal(await p.inputValue('#myNote'), 'An observation on a phone.');
  await click(p, 'close');
  await p.click('#reset');
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [390, 844],
    [568, 320],
    [768, 1024],
    [851, 600],
    [990, 760],
    [1280, 800],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(75);
    const layout = await p.evaluate(() => {
      const bad = [];
      for (const sel of [
        '#mast',
        '#facetbar',
        '#indexview',
        '#list',
        '#reader',
        '#tabs',
        '#tabstrip',
        '#bulk',
      ]) {
        const el = document.querySelector(sel);
        if (el?.getClientRects().length && el.scrollWidth > el.clientWidth + 2)
          bad.push([sel, el.scrollWidth, el.clientWidth]);
      }
      return bad;
    });
    assert.deepEqual(layout, [], width + ' overflowed ' + JSON.stringify(layout));
  }
  console.log('Mobile reader, folder and filter dialogs, responsive widths 320–1280px');
}
async function downloadReader(p) {
  await p.click('#cloud');
  const [journalFile] = await Promise.all([p.waitForEvent('download'), click(p, 'exportJournal')]);
  assert.match(journalFile.suggestedFilename(), /journal-.*\.txt$/);
  const journal = fs.readFileSync(await journalFile.path(), 'utf8');
  for (const expected of [
    'Dune',
    '4/5',
    '2024-02-29',
    'A test of patience',
    'salt, spice & sand <b>private</b>',
    'Next up',
    '#work=9bf93c5dc57',
  ])
    assert.ok(journal.includes(expected), 'Journal missing ' + expected);
  assert.ok(!journal.includes('undefined'));
  const button = p.locator(cmd('downloadReader'));
  if (standalone) {
    assert.equal(await button.count(), 0);
  } else {
    const [download] = await Promise.all([p.waitForEvent('download', { timeout: 90000 }), button.click()]);
    assert.equal(download.suggestedFilename(), 'Science-Fiction-Atlas.html');
    const bytes = fs.readFileSync(await download.path());
    assert.ok(bytes.length > 24000000 && bytes.length < 27000000);
    assert.ok(!bytes.includes('salt, spice & sand'));
    assert.ok(!bytes.includes('A test of patience'));
    const portable = path.join(rootDir, 'Science-Fiction-Atlas.html');
    if (fs.existsSync(portable))
      assert.ok(bytes.equals(fs.readFileSync(portable)), 'Portable file differs from build');
    console.log('Downloaded public reader excludes the journal and matches the standalone format');
  }
  await dismiss(p);
}
async function textCheck(p) {
  const report = await p.evaluate(async () => {
    await Catalogue.all();
    const bad = [];
    for (const [i, d] of W.entries()) {
      if (!d.plot || !d.near.length || !d.sources.length) bad.push('missing ' + d.id);
      if (d.chronicle || d.circulation || d.title === 'Venture to the Moon') {
        const html = detailsHTML(i, d, extra(i)) + connections(i, d, extra(i));
        if (/oldid=undefined|oldid=null|href="undefined/.test(html)) bad.push('citation ' + d.id);
      }
    }
    const longest = W.reduce((a, d, i) => (d.plot.length > W[a].plot.length ? i : a), 0);
    selectWork(longest);
    renderTab('plot', false);
    const end = W[longest].plot.trim().split('\n').filter(Boolean).at(-1).trim().slice(-20);
    if (!$('article').textContent.includes(end)) bad.push('truncated ' + W[longest].id);
    return { bad, count: W.length, chars: W[longest].plot.length };
  });
  assert.deepEqual(report.bad, []);
  console.log('Rendered data check', report);
}
module.exports = { context, ready, open, finished, cmd, click, dismiss, errors, expectedConsole };
if (require.main === module)
  (async () => {
    const browser = await playwright[process.env.ATLAS_BROWSER || 'chromium'].launch({
      headless: true,
      executablePath: process.env.ATLAS_EXECUTABLE,
    });
    let page;
    try {
      const c = await context(browser);
      page = await c.newPage();
      await basic(page);
      await journal(page);
      await filters(page);
      await sourcesAndMap(page);
      await navigation(page);
      await textCheck(page);
      if (live) {
        await page.waitForFunction(() => offlineStatus.startsWith('Ready offline'), {}, { timeout: 180000 });
        await c.setOffline(true);
        await page.reload({ timeout: 90000 });
        await ready(page);
        await textCheck(page);
        console.log('Pages offline reload works');
      }
      await downloadReader(page);
      await c.close();
      const phone = await context(browser, { width: 390, height: 844 });
      page = await phone.newPage();
      await mobile(page);
      await phone.close();
      assert.deepEqual(errors, []);
      console.log('Browser checks passed.');
    } catch (err) {
      console.error(err);
      if (page && !page.isClosed()) {
        console.log(
          'Failure at',
          page.url(),
          await page.evaluate(() => document.body.innerText.slice(0, 600))
        );
        await page.screenshot({ path: path.join(rootDir, 'browser-failure.png') });
      }
      throw err;
    } finally {
      await browser.close();
    }
  })().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
