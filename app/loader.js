'use strict';

// Maps and essays arrive first. Longer texts load in independent volumes.
const Catalogue = (() => {
  const embedded = globalThis.ATLAS_DATA;
  let manifest;
  const loading = new Map();
  const decoded = new Set();

  async function bytes(file) {
    const size = manifest.sizes[file];
    if (!/^((map|text)-[0-9a-f]{16})\.bin$/.test(file) || !size) throw Error('Unknown catalogue file');
    if (embedded) {
      const binary = atob(embedded.files[file]);
      const data = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i);
      return data;
    }
    const response = await fetch('data/' + file, { credentials: 'omit' });
    if (!response.ok) throw Error('Could not fetch an atlas volume');
    const data = new Uint8Array(await response.arrayBuffer());
    if (data.byteLength !== size) throw Error('Incomplete atlas volume');
    return data;
  }

  function decompress(data) {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fflate.gunzipSync(data)));
  }

  async function start() {
    if (embedded) manifest = embedded.manifest;
    else {
      const response = await fetch('data/catalogue.json');
      if (!response.ok) throw Error('Cannot load the catalogue');
      manifest = await response.json();
    }
    if (manifest.version !== 1) throw Error('Unknown edition');
    const progress = document.getElementById('progress');
    progress.max = manifest.map.reduce((n, file) => n + manifest.sizes[file], 0);
    progress.value = 0;
    const parts = await Promise.all(
      manifest.map.map(async (file) => {
        const data = await bytes(file);
        progress.value += data.length;
        return data;
      })
    );
    const core = new Uint8Array(progress.max);
    let offset = 0;
    for (const part of parts) {
      core.set(part, offset);
      offset += part.length;
    }
    return decompress(core);
  }

  async function loadVolume(n) {
    if (decoded.has(n)) return;
    if (loading.has(n)) return loading.get(n);
    const promise = bytes(manifest.volumes[n])
      .then((data) => {
        const items = decompress(data);
        for (const [key, value] of Object.entries(items)) {
          const work = W[idIndex.get(key)];
          if (work?.volume !== n || !value.plot) throw Error('Volume mismatch');
          work.plot = value.plot;
          work.extra = value.extra;
        }
        decoded.add(n);
      })
      .finally(() => loading.delete(n));
    loading.set(n, promise);
    return promise;
  }

  async function all(report = () => {}) {
    const files = manifest.volumes.map((_, i) => i).filter((i) => !decoded.has(i));
    async function next() {
      while (files.length) {
        await loadVolume(files.shift());
        report(decoded.size, manifest.volumes.length);
      }
    }
    await Promise.all(Array.from({ length: 4 }, next));
  }

  return {
    start,
    loadVolume,
    all,
    sources: () => ({ manifest, bytes }),
    standalone: !!embedded,
    complete: () => decoded.size === manifest.volumes.length,
  };
})();

let offlineStatus = Catalogue.standalone ? 'All texts are included in this file.' : 'Offline copy pending';
async function prepareOffline() {
  function status(text) {
    offlineStatus = text;
    if ($('offlineStatus')) $('offlineStatus').textContent = text;
  }
  if (Catalogue.standalone) return;
  if (!('serviceWorker' in navigator)) return status('Offline storage is unavailable in this browser.');
  try {
    const registration = await navigator.serviceWorker.register('./worker.js', { updateViaCache: 'none' });
    const watching = registration.installing;
    if (watching) {
      status('Saving the atlas for offline reading…');
      watching.addEventListener('statechange', () => {
        if (watching.state === 'redundant' && !registration.active)
          status('Offline copy incomplete. Reload while connected to try again.');
        if (watching.state === 'installed' && registration.active)
          status('An update is ready. Close all Atlas tabs and reopen.');
      });
    }
    await navigator.serviceWorker.ready;
    if (!registration.waiting) status('Ready offline • both editions and all texts');
    else status('An update is ready. Close all Atlas tabs and reopen.');
  } catch {
    status('Unable to save an offline copy. Check browser storage and reload.');
  }
}
