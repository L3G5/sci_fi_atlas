// Optional maintainer utility. Rasterize the app's existing SVG for installation.
const fs = require('node:fs');
const path = require('node:path');
const playwright = require('playwright');
const docs = path.resolve(__dirname, '../docs');
(async () => {
  const browser = await playwright[process.env.ATLAS_BROWSER || 'chromium'].launch({
    executablePath: process.env.ATLAS_EXECUTABLE,
  });
  try {
    const page = await browser.newPage();
    const src =
      'data:image/svg+xml;base64,' + fs.readFileSync(path.join(docs, 'icon.svg')).toString('base64');
    for (const size of [192, 512]) {
      const png = await page.evaluate(
        async ({ size, src }) => {
          const canvas = document.createElement('canvas'),
            icon = new Image();
          canvas.width = canvas.height = icon.width = icon.height = size;
          icon.src = src;
          await icon.decode();
          canvas.getContext('2d').drawImage(icon, 0, 0, size, size);
          return canvas.toDataURL('image/png').split(',')[1];
        },
        { size, src }
      );
      fs.writeFileSync(path.join(docs, 'icon-' + size + '.png'), Buffer.from(png, 'base64'));
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
