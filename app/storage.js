'use strict';

// A fresh writer per page ensures that two browser tabs, including duplicated
// tabs, never invent the same edit ID. Records use stable atlas IDs.
const L = AtlasLibrary;
const actor = L.uid();
const libraryKey = 'sf-atlas:library-v1';
const memberKey = (folder, id) => 'member:' + folder + ':' + id;
const entryKey = (id, name) => 'work:' + id + ':' + name;
let libraryDoc = L.blank(),
  lib = L.indexes(libraryDoc),
  revision = 0;
let database,
  channel,
  storageType = 'memory',
  localBusy = false,
  saveAgain = false,
  deferredRead = false,
  localConflict = null;
const emptyEntry = {};
const entryFor = (i) => lib.entries.get(W[i]?.id) || emptyEntry;
const isSaved = (i) => lib.folders.get('saved').ids.has(W[i]?.id);
function storageWarning(message = '') {
  $('storageWarning').hidden = !message;
  $('storageWarning').textContent = message;
  if ($('journalState'))
    $('journalState').textContent = message ? 'Export a backup to keep changes' : 'Saved in this browser';
}
function openDatabase() {
  return new Promise((resolve, reject) => {
    const suffix = location.protocol === 'file:' ? ':' + location.pathname : '';
    const request = indexedDB.open('science-fiction-atlas-v1' + suffix, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('state');
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error('Blocked'));
    request.onsuccess = () => resolve(request.result);
  });
}
function readDatabase() {
  if (!database) return Promise.resolve(localStorage.getItem(libraryKey));
  return new Promise((resolve, reject) => {
    const request = database.transaction('state').objectStore('state').get('library');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
async function initStorage() {
  try {
    database = await openDatabase();
    storageType = 'database';
  } catch {
    storageType = 'local';
  }
  try {
    let text = await readDatabase();
    if (!text && database)
      try {
        text = localStorage.getItem(libraryKey);
      } catch {}
    if (text) libraryDoc = L.unpack(text);
    if (database && 'BroadcastChannel' in globalThis) {
      channel = new BroadcastChannel(database.name);
      channel.onmessage = readOtherTab;
    }
  } catch {
    storageType = 'memory';
    storageWarning('Local library unavailable. Export a backup before leaving.');
  }
  // Respect prior deletions even when the old bookmark list still exists.
  const migrated = {};
  for (const suffix of ['', '-expanded']) {
    try {
      const values = JSON.parse(localStorage.getItem('atlas-reading-list-v1' + suffix) || '[]');
      if (Array.isArray(values))
        for (const id of values) {
          const k = memberKey('saved', id);
          if (idIndex.has(id) && !libraryDoc.cells[k]) migrated[k] = true;
        }
    } catch {}
  }
  if (L.commit(libraryDoc, migrated, actor)) persistLibrary();
  lib = L.indexes(libraryDoc);
  window.addEventListener('storage', (e) => {
    if (!database && e.key === libraryKey) readOtherTab();
  });
  window.addEventListener('focus', readOtherTab);
  document.addEventListener('focusout', () => {
    if (deferredRead) setTimeout(readOtherTab, 0);
  });
}
function editingEntry() {
  return !!document.activeElement?.closest('#journal textarea,#journal input');
}
function replaceLibrary(doc, refresh = true) {
  libraryDoc = doc;
  lib = L.indexes(libraryDoc);
  revision++;
  if (refresh && W) {
    update();
    // Sync may finish while a textarea has focus. Keep a live draft and its
    // undo history when the change only affected the other journal field.
    if (tab === 'journal' && active >= 0) {
      if (!editingEntry()) renderTab('journal', false);
      else {
        const entry = entryFor(active);
        for (const [id, field] of [
          ['myNote', 'note'],
          ['myReview', 'review'],
        ]) {
          const el = $(id),
            text = entry[field] || '';
          if (el && el.value !== text) el.value = text;
        }
        const target = document.activeElement;
        target.addEventListener('blur', refreshJournalAfterEdit, { once: true });
      }
    }
    if ($('libraryPanel') && $('modal').open) showLibrary();
  }
}
function refreshJournalAfterEdit() {
  // Let the next click finish before replacing controls such as the rating buttons.
  setTimeout(() => {
    if (tab !== 'journal' || active < 0) return;
    if (editingEntry())
      document.activeElement.addEventListener('blur', refreshJournalAfterEdit, { once: true });
    else renderTab('journal', false);
  }, 0);
}
async function readOtherTab() {
  if (storageType === 'memory' || !W) return;
  if (localBusy || editingEntry() || localConflict) {
    deferredRead = true;
    return;
  }
  deferredRead = false;
  try {
    const text = await readDatabase();
    if (!text) return;
    if (editingEntry() || localBusy) {
      deferredRead = true;
      return;
    }
    const other = L.unpack(text);
    const plan = L.merge([libraryDoc, other]);
    if (plan.conflicts.length) {
      flagLocalConflict(other);
      return;
    }
    if (!L.equal(plan.proposed.clock, libraryDoc.clock)) replaceLibrary(plan.proposed);
  } catch {
    storageWarning('Unable to read the latest library. Export your changes as a backup.');
  }
}
function flagLocalConflict(other) {
  localConflict = other;
  storageWarning('Another tab edited the same entry. Choose which version to keep.');
  if (!editingEntry() && !$('modal').open) reviewLocalConflicts();
}
function reviewLocalConflicts() {
  if (!localConflict) return;
  // Refresh the plan because typing may have continued after the conflict.
  const plan = L.merge([libraryDoc, localConflict]);
  presentMerge(plan, 'Other tab', (doc) => {
    localConflict = null;
    replaceLibrary(doc);
    persistLibrary();
    scheduleSync();
  });
}
function persistLibrary() {
  if (storageType === 'memory') return;
  if (localBusy) {
    saveAgain = true;
    return;
  }
  localBusy = true;
  saveAgain = false;
  const startingRevision = revision;
  let proposed, conflict;
  function combine(text) {
    if (!text) return L.pack(libraryDoc);
    const other = L.unpack(text);
    const plan = L.merge([libraryDoc, other]);
    if (plan.conflicts.length) {
      conflict = other;
      return null;
    }
    proposed = plan.proposed;
    return L.pack(proposed);
  }
  function done(success) {
    localBusy = false;
    if (!success) {
      storageWarning('Changes are in memory only. Export a backup before leaving.');
      return;
    }
    if (saveAgain || startingRevision !== revision) {
      persistLibrary();
      return;
    }
    if (conflict) {
      flagLocalConflict(conflict);
      return;
    }
    localConflict = null;
    if (proposed && !L.equal(proposed.clock, libraryDoc.clock)) replaceLibrary(proposed);
    storageWarning();
    channel?.postMessage('saved');
    if (deferredRead) readOtherTab();
  }
  try {
    if (database) {
      // Compare and write in one transaction so two tabs cannot silently
      // replace each other's notes. The whole library stays in one store.
      const tx = database.transaction('state', 'readwrite');
      const store = tx.objectStore('state');
      const request = store.get('library');
      request.onsuccess = () => {
        try {
          const result = combine(request.result);
          if (result !== null) store.put(result, 'library');
        } catch {
          tx.abort();
        }
      };
      tx.oncomplete = () => done(true);
      tx.onabort = () => done(false);
    } else {
      const text = combine(localStorage.getItem(libraryKey));
      if (text !== null) localStorage.setItem(libraryKey, text);
      done(true);
    }
  } catch {
    done(false);
  }
}
function editLibrary(changes, { message = '', undo = false, typing = false } = {}) {
  const before = undo
    ? Object.fromEntries(Object.keys(changes).map((k) => [k, L.value(libraryDoc, k)]))
    : null;
  if (!L.commit(libraryDoc, changes, actor)) return false;
  revision++;
  lib = L.indexes(libraryDoc);
  persistLibrary();
  scheduleSync();
  if (typing) {
    if ($('journalState'))
      $('journalState').textContent = storageType === 'memory' ? 'In this tab only' : 'Saving…';
    lazyRefresh();
  } else {
    update();
    if (active >= 0 && tab === 'journal' && !editingEntry()) renderTab(tab, false);
  }
  if (message)
    flash(
      message,
      undo
        ? () => {
            if (Object.entries(changes).some(([k, v]) => !L.equal(L.value(libraryDoc, k), v))) {
              flash('A later edit changed these entries. Undo skipped.');
              return;
            }
            editLibrary(before, { message: 'Change undone' });
          }
        : null
    );
  return true;
}
let refreshTimer;
function lazyRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    update();
    if ($('journalState') && !localBusy)
      $('journalState').textContent = $('storageWarning').hidden
        ? 'Saved in this browser'
        : 'Export a backup to keep changes';
  }, 260);
}
function saveState() {
  const saved = lib.folders.get('saved').ids.size;
  $('savedCount').textContent = fmt(saved);
  $('savedCount').hidden = !saved;
  $('saved').classList.toggle('on', !!filter.folder.length || !!filter.status);
  if (active >= 0 && $('keep')) {
    const on = isSaved(active),
      el = $('keep');
    el.classList.toggle('on', on);
    el.innerHTML = ico('bookmark', on);
    el.title = on ? 'Remove bookmark (B)' : 'Bookmark this work (B)';
    el.setAttribute('aria-label', el.title);
    el.setAttribute('aria-pressed', String(on));
  }
}
function toggleSave(i = active) {
  if (!W[i]) return;
  const saved = isSaved(i);
  editLibrary(
    { [memberKey('saved', W[i].id)]: saved ? null : true },
    { message: saved ? 'Bookmark removed' : 'Bookmarked', undo: true }
  );
}
