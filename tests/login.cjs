'use strict';
// Optional live origin check. Use an empty profile and stop at the account prompt.
// Never enter credentials, grant consent or contact the Drive file API.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const url = 'https://l3g5.github.io/sci_fi_atlas/';
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' });
    let drive = false;
    await ctx.route('https://www.googleapis.com/**', (route) => {
      drive = true;
      return route.abort();
    });
    const page = await ctx.newPage();
    await page.goto(url, { timeout: 60000 });
    await page.locator('#splash').waitFor({ state: 'hidden', timeout: 60000 });
    await page.click('#cloud');
    await page.click('[data-do=connect]');
    // Some browsers retain the first click through the Google script load.
    await page.waitForFunction(
      () => !syncBusy || document.getElementById('syncStatus')?.textContent.includes('Waiting for Google'),
      undefined,
      { timeout: 25000 }
    );
    if (await page.locator('[data-do=connect]').isVisible()) {
      assert.ok(
        await page.evaluate(() => !!globalThis.google?.accounts?.oauth2),
        'Google sign-in did not load'
      );
      await page.click('[data-do=connect]');
    }
    const login =
      ctx.pages().find((p) => p !== page) || (await page.waitForEvent('popup', { timeout: 15000 }));
    await login.waitForURL((url) => url.hostname === 'accounts.google.com', {
      timeout: 20000,
      waitUntil: 'domcontentloaded',
    });
    await login.waitForFunction(
      () =>
        document.querySelector('input[type=email],#identifierId') ||
        /access blocked|origin_mismatch|invalid_client|redirect_uri_mismatch|authorization error|choose an account/i.test(
          document.body?.innerText
        ),
      undefined,
      { timeout: 25000 }
    );
    assert.equal(new URL(login.url()).origin, 'https://accounts.google.com');
    const result = await login.evaluate(() => {
      const text = document.body.innerText;
      const error = text.match(
        /access blocked|origin_mismatch|invalid_client|redirect_uri_mismatch|authorization error/i
      );
      if (error) return error[0];
      if (document.querySelector('input[type=email],#identifierId') || /choose an account/i.test(text))
        return 'account prompt';
      return 'unknown screen';
    });
    assert.equal(result, 'account prompt');
    assert.equal(drive, false);
    console.log('Google displayed the account prompt on the Atlas Pages origin. Stopped before credentials.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.split('\n')[0]);
  process.exitCode = 1;
});
