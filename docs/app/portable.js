'use strict';

// Build the same file as tools/site.py. Start from the public HTML on disk,
// never the open document, which may contain a reader's personal journal.
const ReaderDownload = (() => {
  let downloadProgress = null,
    downloadStatus = '';
  const downloadLabel = 'Download offline reader · 25 MB';

  function encodeBytes(data) {
    if (data.toBase64) return data.toBase64();
    const blocks = [];
    for (let i = 0; i < data.length; i += 16384)
      blocks.push(String.fromCharCode(...data.subarray(i, i + 16384)));
    return btoa(blocks.join(''));
  }
  async function publicFile(file) {
    if (!/^(?:index\.html|app\/[\w-]+\.(?:css|js)|assets\/(?:fflate\.js|fonts\/[\w-]+\.woff2))$/.test(file))
      throw Error('Unexpected static file.');
    const response = await fetch(file, { credentials: 'omit', redirect: 'error' });
    if (!response.ok) throw Error('An Atlas file is unavailable.');
    return response;
  }
  async function bundle(html, pattern, load) {
    const items = await Promise.all([...html.matchAll(pattern)].map((m) => load(m[1])));
    let index = 0;
    return html.replace(pattern, () => items[index++]);
  }
  async function portableReader(report) {
    const { manifest, bytes } = Catalogue.sources();
    let html = await (await publicFile('index.html')).text();
    html = html.replace(/<link rel="(?:manifest|apple-touch-icon)" [^>]+>/g, '');
    html = await bundle(html, /<link rel="stylesheet" href="([^"]+)">/g, async (file) => {
      const source = await (await publicFile(file)).text();
      const css = await bundle(source, /\.\.\/(assets\/fonts\/[\w-]+\.woff2)/g, async (font) => {
        const buf = await (await publicFile(font)).arrayBuffer();
        return 'data:font/woff2;base64,' + encodeBytes(new Uint8Array(buf));
      });
      return '<style>\n' + css + '\n</style>';
    });
    const closeScript = '</' + 'script>';
    html = await bundle(html, /<script src="([^"]+)"><\/script>/g, async (file) => {
      const js = await (await publicFile(file)).text();
      if (js.toLowerCase().includes('</' + 'script')) throw Error('Unexpected script content.');
      return '<script>\n' + js + '\n' + closeScript;
    });
    const parts = html.split('<!-' + '- inline-data -->');
    if (parts.length !== 2) throw Error('Unexpected reader format.');
    const names = Object.keys(manifest.sizes);
    const files = Object.fromEntries(names.map((name) => [name, null]));
    const total = names.length;
    let done = 0;
    async function addVolumes() {
      while (names.length) {
        const file = names.shift();
        files[file] = encodeBytes(await bytes(file));
        report(++done, total);
      }
    }
    await Promise.all(Array.from({ length: 4 }, addVolumes));
    const data = JSON.stringify({ manifest, files }).replaceAll('<', '\\u003c');
    return new Blob([parts[0], '<script>globalThis.ATLAS_DATA=', data, ';', closeScript, parts[1]], {
      type: 'text/html;charset=utf-8',
    });
  }

  function updateDownload() {
    const button = document.querySelector('[data-do="downloadReader"]');
    if (!button) return;
    button.disabled = downloadProgress !== null;
    button.textContent = button.disabled ? 'Preparing… ' + downloadProgress + '%' : downloadLabel;
    $('downloadStatus').textContent = downloadStatus;
  }
  async function downloadReader() {
    if (Catalogue.standalone || downloadProgress !== null) return;
    downloadStatus = '';
    downloadProgress = 0;
    updateDownload();
    try {
      const blob = await portableReader((done, total) => {
        downloadProgress = Math.floor((done * 100) / total);
        updateDownload();
      });
      downloadFile(blob, 'Science-Fiction-Atlas.html');
      downloadStatus = 'Reader prepared. Open the downloaded HTML file to read offline.';
    } catch {
      downloadStatus = 'The download was incomplete. Reconnect and try again.';
    } finally {
      downloadProgress = null;
      updateDownload();
      if (!$('modal').open || !$('drivePanel')) flash(downloadStatus);
    }
  }
  return { label: downloadLabel, prepare: downloadReader, update: updateDownload };
})();
