'use strict';
const today = () => {
  const t = new Date();
  return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const heading = (small, title) => '<div class="cap">' + safe(small) + '</div><h2>' + safe(title) + '</h2>';
const iconButton = (cmd, icon, title) => action(cmd, ico(icon), 'iconButton', title);
function confirmChange(title, body, label, yes, back = 'dismiss') {
  modal(
    '<div class="help">' +
      heading('My library', title) +
      '<p>' +
      safe(body) +
      '</p><div class="actions">' +
      action(back, 'Cancel', 'quiet') +
      '<button id="confirmChange" class="cta">' +
      safe(label) +
      '</button></div></div>'
  );
  $('confirmChange').onclick = () => {
    $('modal').close();
    yes();
  };
}
function nameDialog(title, value, onSave, back = 'library') {
  modal(
    '<form id="nameForm">' +
      heading('My library', title) +
      fieldControl(
        'Name',
        '<input id="nameInput" required maxlength="100" autocomplete="off" value="' + safe(value) + '">'
      ) +
      '<div class="formError" role="alert" id="nameError"></div><div class="actions"><button type="button" class="quiet" data-do="' +
      back +
      '">Cancel</button><button class="cta" type="submit">Save</button></div></form>'
  );
  $('nameForm').onsubmit = (e) => {
    e.preventDefault();
    const name = $('nameInput').value.trim();
    if (!name) {
      $('nameError').textContent = 'Enter a name.';
      return;
    }
    const error = onSave(name);
    if (error && $('nameError')) $('nameError').textContent = error;
  };
  $('nameInput').focus();
  $('nameInput').select();
}
function namedRow(kind, id, label, n, locked = false) {
  const folder = kind === 'folder',
    title = safe(label);
  return (
    '<div class="namedRow"><button class="folderOpen" data-do="' +
    (folder ? 'openFolder' : 'openPreset') +
    ':' +
    id +
    '">' +
    ico(id === 'saved' ? 'bookmark' : folder ? 'folder' : 'search') +
    '<span>' +
    title +
    '</span><small>' +
    safe(n) +
    '</small></button>' +
    (!locked
      ? iconButton('rename' + kind + ':' + id, 'note', 'Rename ' + label) +
        iconButton('remove' + kind + ':' + id, 'trash', 'Delete ' + label)
      : '') +
    '</div>'
  );
}
function showLibrary() {
  const entries = [...lib.entries.values()];
  const stats = Object.entries(statusNames).map(([k, name]) => [
    k,
    name,
    entries.filter((e) => e.status?.state === k).length,
  ]);
  stats.push(
    ['hasNote', 'Notes', entries.filter((e) => e.note).length],
    ['hasReview', 'Reviews', entries.filter((e) => e.review).length],
    ['rated', 'Rated', entries.filter((e) => e.rating).length]
  );
  const folders = [...lib.folders.values()]
    .map((f) => namedRow('folder', f.id, f.name, fmt(f.ids.size), f.id === 'saved'))
    .join('');
  const searches = [...lib.presets]
    .map(([id, p]) =>
      namedRow('preset', id, p.name, p.query.edition === 'readings' ? 'Readings' : 'Expanded')
    )
    .join('');
  modal(
    '<section id="libraryPanel">' +
      heading('Reading journal', 'My library') +
      '<div class="libraryLinks">' +
      action('sync', ico('cloud') + ' Backup & Drive', 'tag') +
      action('tabs', ico('windows') + ' Open tabs', 'tag') +
      action('help', ico('help') + ' Shortcuts', 'tag') +
      '</div>' +
      '<div class="stats">' +
      stats
        .map(
          ([k, name, n]) =>
            '<button data-do="libraryFilter:' +
            k +
            '"><strong>' +
            fmt(n) +
            '</strong><span>' +
            name +
            '</span></button>'
        )
        .join('') +
      '</div>' +
      '<div class="readlabel"><h3>Folders</h3>' +
      action('newFolder', ico('plus') + ' New folder', 'quiet') +
      '</div>' +
      folders +
      '<div class="readlabel"><h3>Saved searches</h3>' +
      (hasFilter(filter) ? action('saveSearch', ico('plus') + ' Save current', 'quiet') : '') +
      '</div>' +
      (searches || '<p class="minor">Choose filters and save the combination to run it again.</p>') +
      '<div class="footerNote">' +
      ico('check') +
      '<span>' +
      safe(
        $('storageWarning').hidden
          ? 'This library is saved in your browser.'
          : $('storageWarning').textContent
      ) +
      ' ' +
      (GoogleArchive.ready() ? 'Google Drive connected.' : 'Drive sync is optional.') +
      '</span></div></section>'
  );
}
function openLibraryFilter(key, id = '') {
  const f = initialFilter();
  let currentSort = 'title';
  if (key === 'folder') f.folder = [id];
  else if (journalFlags.includes(key)) {
    f[key] = true;
    if (key === 'rated') currentSort = 'score';
  } else {
    f.status = key;
    if (key === 'finished') currentSort = 'recent';
  }
  saveTabPlace();
  if (
    !expanded &&
    W.some(
      (d, i) =>
        !d.essay &&
        (key === 'folder'
          ? lib.folders.get(id)?.ids.has(d.id)
          : journalFlags.includes(key)
            ? entryFor(i)[{ hasNote: 'note', hasReview: 'review', rated: 'rating' }[key]]
            : entryFor(i).status?.state === key)
    )
  ) {
    applyEdition('expanded');
    flash('Expanded the map to show all matching works');
  }
  sort = currentSort;
  active = -1;
  leaveWide();
  applyFilter(f, 'index');
}
function nameTaken(kind, name, except = '') {
  return [...(kind === 'folder' ? lib.folders : lib.presets)].some(
    ([k, v]) => k !== except && collator.compare(v.name.trim(), name) === 0
  );
}
function renameItem(kind, id = '') {
  const isFolder = kind === 'folder';
  const item = (isFolder ? lib.folders : lib.presets).get(id);
  if (id && (!item || id === 'saved')) return;
  nameDialog(!id ? 'New folder' : isFolder ? 'Rename folder' : 'Rename search', item?.name || '', (name) => {
    if (nameTaken(kind, name, id)) return 'That name is already in use.';
    editLibrary({ [kind + ':' + (id || L.uid())]: isFolder ? name : { ...item, name } });
    showLibrary();
  });
}
function removeItem(kind, id) {
  const isFolder = kind === 'folder',
    item = (isFolder ? lib.folders : lib.presets).get(id);
  if (!item || id === 'saved') return;
  confirmChange(
    'Delete “' + item.name + '”?',
    isFolder
      ? 'Works will stay in their other folders. Bookmarks, reviews and notes are kept.'
      : 'Works and journal entries are kept.',
    'Delete',
    () => {
      const changes = { [kind + ':' + id]: null };
      if (isFolder) {
        for (const work of item.ids) changes[memberKey(id, work)] = null;
        filter.folder = filter.folder.filter((v) => v !== id);
        filter.omit.folder = filter.omit.folder.filter((v) => v !== id);
      }
      editLibrary(changes, { message: isFolder ? 'Folder deleted' : 'Search deleted', undo: true });
    },
    'library'
  );
}
function assignFolders(indices) {
  const ids = [...new Set(indices)].filter((i) => W[i]).map((i) => W[i].id);
  if (!ids.length) return;
  const present = new Map();
  const rows = [...lib.folders.values()]
    .map((f) => {
      const n = ids.reduce((total, id) => total + Number(f.ids.has(id)), 0);
      present.set(f.id, n);
      return (
        '<label class="checkRow assignRow"><input type="checkbox" data-assignment="' +
        f.id +
        '" ' +
        (n === ids.length ? 'checked' : '') +
        '>' +
        ico(f.id === 'saved' ? 'bookmark' : 'folder') +
        '<span>' +
        safe(f.name) +
        '</span><small>' +
        fmt(n) +
        ' / ' +
        fmt(ids.length) +
        '</small></label>'
      );
    })
    .join('');
  modal(
    '<form id="assignForm">' +
      heading(
        ids.length === 1 ? W[idIndex.get(ids[0])].title : counts(ids.length, 'work'),
        'Choose folders'
      ) +
      rows +
      fieldControl(
        'Or create a folder',
        '<input type="text" id="createAndAssign" maxlength="100" placeholder="New folder name" autocomplete="off">'
      ) +
      (ids.length > 1
        ? '<p class="minor">Partially checked folders keep their current members until you change them.</p>'
        : '') +
      '<div id="assignError" class="formError" role="alert"></div><div class="actions"><button type="button" data-do="dismiss" class="quiet">Cancel</button><button type="submit" class="cta">Apply</button></div></form>'
  );
  for (const cb of $$('[data-assignment]')) {
    const n = present.get(cb.dataset.assignment);
    cb.indeterminate = n > 0 && n < ids.length;
    cb.onchange = () => {
      cb.dataset.dirty = 'true';
    };
  }
  $('assignForm').onsubmit = (e) => {
    e.preventDefault();
    const changes = {},
      name = $('createAndAssign').value.trim();
    if (name) {
      if (nameTaken('folder', name)) {
        $('assignError').textContent = 'That folder already exists.';
        return;
      }
      const id = L.uid();
      changes['folder:' + id] = name;
      for (const work of ids) changes[memberKey(id, work)] = true;
    }
    for (const cb of $$('[data-assignment]')) {
      const fid = cb.dataset.assignment;
      if (!cb.dataset.dirty || cb.indeterminate || !lib.folders.has(fid)) continue;
      for (const work of ids)
        if (lib.folders.get(fid).ids.has(work) !== cb.checked)
          changes[memberKey(fid, work)] = cb.checked || null;
    }
    $('modal').close();
    checked.clear();
    if (!editLibrary(changes, { message: 'Folders updated', undo: true }) && view === 'index') renderList();
  };
}
function saveSearch() {
  const query = {
    filter: safeFilter(filter),
    sort,
    edition: editionKey(),
    view: view === 'map' ? 'map' : 'index',
  };
  nameDialog(
    'Save this search',
    (filter.text || filter.inside || '').slice(0, 90),
    (name) => {
      if (nameTaken('preset', name)) return 'Choose a different name for this search.';
      $('modal').close();
      editLibrary(
        { ['preset:' + L.uid()]: { name, query } },
        { message: 'Search saved to your library', undo: true }
      );
    },
    'dismiss'
  );
}
async function openPreset(id) {
  const preset = lib.presets.get(id);
  if (!preset) return;
  const q = preset.query,
    f = safeFilter(q.filter);
  if (f.inside && !(await ensureTexts())) return;
  saveTabPlace();
  applyEdition(q.edition);
  sort = sortModes.includes(q.sort) ? q.sort : 'title';
  applyFilter(f, q.view === 'map' ? 'map' : 'index');
}
function statusValue(state, date = today()) {
  return state ? (state === 'finished' ? { state, date: date || today() } : { state }) : null;
}
function markRead(i = active) {
  if (!W[i]) return;
  const next = entryFor(i).status?.state === 'finished' ? null : statusValue('finished');
  editLibrary(
    { [entryKey(W[i].id, 'status')]: next },
    { message: next ? 'Marked as finished' : 'Finished status removed', undo: true }
  );
}
function bulkStatus() {
  const ids = [...checked].map((i) => W[i].id);
  if (!ids.length) return;
  modal(
    '<form id="statusForm">' +
      heading(counts(ids.length, 'work'), 'Reading status') +
      fieldControl(
        'Status',
        '<select id="groupState">' + enumOptions(statusNames, 'finished', 'Remove status') + '</select>'
      ) +
      fieldControl(
        'Date finished',
        '<input type="date" id="groupDay" required value="' + today() + '" max="' + today() + '">'
      ) +
      '<label class="checkRow"><input id="keepDates" type="checkbox" checked>Keep existing finish dates</label>' +
      '<div class="actions"><button class="cta" type="submit">Apply</button></div></form>'
  );
  $('groupState').onchange = () => {
    const hide = $('groupState').value !== 'finished';
    $('groupDay').disabled = hide;
    $('groupDay').closest('label').hidden = hide;
    $('keepDates').closest('label').hidden = hide;
  };
  $('statusForm').onsubmit = (e) => {
    e.preventDefault();
    const changes = {},
      state = $('groupState').value;
    for (const id of ids) {
      if (state === 'finished' && $('keepDates').checked && lib.entries.get(id)?.status?.date) continue;
      changes[entryKey(id, 'status')] = statusValue(state, $('groupDay').value);
    }
    $('modal').close();
    checked.clear();
    editLibrary(changes, { message: 'Reading status updated', undo: true });
    renderList();
  };
}

function journalHTML(i) {
  const entry = entryFor(i),
    state = entry.status?.state,
    score = entry.rating || 0;
  const folders = (lib.memberships.get(W[i].id) || [])
    .map((id) => safe(lib.folders.get(id).name))
    .join(' · ');
  return (
    '<div id="journal"><div class="readlabel"><span class="cap">My journal</span>' +
    action('assign', ico('folder') + ' Folders', 'quiet') +
    '</div>' +
    (folders ? '<div class="folderNames">' + folders + '</div>' : '') +
    '<div class="journalFields">' +
    fieldControl(
      'Reading status',
      '<select id="myStatus">' + enumOptions(statusNames, state, 'No status') + '</select>'
    ) +
    (state === 'finished'
      ? fieldControl(
          'Date finished',
          '<input type="date" id="myDate" max="' + today() + '" value="' + safe(entry.status.date) + '">'
        )
      : '') +
    '</div>' +
    '<div class="field"><span>My rating</span><div class="rating" role="group" aria-label="My rating">' +
    [1, 2, 3, 4, 5]
      .map(
        (n) =>
          '<button data-do="rate:' +
          n +
          '" title="' +
          counts(n, 'star') +
          '" aria-label="' +
          counts(n, 'star') +
          '" aria-pressed="' +
          (score === n) +
          '" class="' +
          (n <= score ? 'on' : '') +
          '">' +
          ico('rating', n <= score) +
          '</button>'
      )
      .join('') +
    (score ? action('rate:0', 'Clear', 'quiet') : '') +
    '</div></div>' +
    fieldControl(
      'My review',
      '<textarea rows="5" id="myReview" maxlength="50000" placeholder="What stayed with you?">' +
        safe(entry.review) +
        '</textarea>'
    ) +
    fieldControl(
      'Notes',
      '<textarea rows="5" id="myNote" maxlength="50000" placeholder="Ideas, page numbers, connections…">' +
        safe(entry.note) +
        '</textarea>'
    ) +
    '<div class="minor" id="journalState" role="status">' +
    ($('storageWarning').hidden ? 'Changes save automatically' : 'Export a backup to keep changes') +
    '</div>' +
    '<p class="minor">Only in your library. Your text is never included in a work link.</p></div>'
  );
}
function bindJournal(i) {
  const key = (field) => entryKey(W[i].id, field);
  $('myStatus').onchange = (e) => {
    const next = e.target.value;
    editLibrary({ [key('status')]: statusValue(next) });
    if (!!$('myDate') !== (next === 'finished')) renderTab('journal', false);
    $('myStatus')?.focus({ preventScroll: true });
  };
  if ($('myDate'))
    $('myDate').onchange = (e) => {
      const date = e.target.value;
      if (!L.date(date) || date > today()) {
        e.target.value = entryFor(i).status.date;
        flash('Choose a finish date up to today.');
        return;
      }
      editLibrary({ [key('status')]: statusValue('finished', date) });
    };
  for (const [id, name] of [
    ['myNote', 'note'],
    ['myReview', 'review'],
  ]) {
    $(id).oninput = (e) => editLibrary({ [key(name)]: e.target.value || null }, { typing: true });
  }
}
function setRating(n) {
  if (active < 0 || !W[active]) return;
  editLibrary(
    { [entryKey(W[active].id, 'rating')]: n || null },
    { message: n ? 'Rated ' + n + ' out of 5' : 'Rating cleared', undo: true }
  );
  $('journal')
    ?.querySelector('[data-do="rate:' + (n || 1) + '"]')
    ?.focus({ preventScroll: true });
}
function openJournal(i = active, focus = '') {
  if (!W[i]) return;
  if (active !== i || collapsed || $('reader').hidden) selectWork(i);
  renderTab('journal');
  if (focus) $(focus)?.focus();
}
function downloadFile(blob, name) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function downloadJSON(data, name) {
  downloadFile(new Blob([data], { type: 'application/json' }), name + '.json');
}
function downloadList() {
  const works = [];
  for (const id of lib.folders.get('saved').ids) {
    const d = W[idIndex.get(id)];
    if (d) works.push({ id, title: d.title, author: d.author, year: d.year });
  }
  downloadJSON(
    JSON.stringify({ atlas: 'Science Fiction Atlas', works }, null, 2),
    'my-science-fiction-reading-list'
  );
}
function exportJournal() {
  const entries = [...lib.entries].map(([id, entry]) => ({ id, entry, work: W[idIndex.get(id)] }));
  entries.sort(
    (a, b) =>
      (b.entry.status?.date || '').localeCompare(a.entry.status?.date || '') ||
      (a.work?.title || a.id).localeCompare(b.work?.title || b.id, 'en')
  );
  const lines = [
    'Science Fiction Atlas · My reading journal',
    today() + ' · ' + (entries.length === 1 ? '1 entry' : fmt(entries.length) + ' entries'),
  ];
  for (const { id, entry, work } of entries) {
    lines.push('', '─'.repeat(48), '', work ? work.title + ' (' + work.year + ')' : id);
    if (work) lines.push(work.author, atlasConfig.url + '#work=' + id);
    if (entry.status)
      lines.push(statusNames[entry.status.state] + (entry.status.date ? ' · ' + entry.status.date : ''));
    if (entry.rating) lines.push('My rating · ' + entry.rating + '/5');
    const names = (lib.memberships.get(id) || []).map((fid) => lib.folders.get(fid).name);
    if (names.length) lines.push('Folders · ' + names.join(', '));
    if (entry.review) lines.push('', 'Review', entry.review);
    if (entry.note) lines.push('', 'Notes', entry.note);
  }
  downloadFile(
    new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }),
    'science-fiction-atlas-journal-' + today() + '.txt'
  );
}
function exportLibrary() {
  downloadJSON(L.pack(libraryDoc), 'science-fiction-atlas-' + today());
}
function importLibrary() {
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  file.onchange = async () => {
    const input = file.files?.[0];
    if (!input) return;
    try {
      if (input.size > 24 * 1024 * 1024) throw Error('Choose a backup smaller than 24 MB.');
      const obj = JSON.parse(await input.text());
      if (obj?.atlas === 'Science Fiction Atlas' && Array.isArray(obj.works)) {
        const ids = [...new Set(obj.works.map((x) => x?.id).filter((id) => idIndex.has(id)))];
        if (!ids.length) throw Error('This reading list has no works in this atlas.');
        confirmChange(
          'Import bookmarks?',
          counts(ids.length, 'work') + ' recognized. Existing bookmarks will stay in place.',
          'Add bookmarks',
          () => {
            if (
              !editLibrary(Object.fromEntries(ids.map((id) => [memberKey('saved', id), true])), {
                message: 'Reading list imported',
                undo: true,
              })
            )
              flash('Already bookmarked');
          },
          'sync'
        );
        return;
      }
      const other = L.unpack(obj),
        info = L.indexes(other);
      confirmChange(
        'Merge this backup?',
        fmt(info.entries.size) +
          (info.entries.size === 1 ? ' journal entry' : ' journal entries') +
          ' and ' +
          counts(info.folders.size, 'folder') +
          ' (including Bookmarks). Later edits and deletions apply. You can review conflicting changes.',
        'Review & merge',
        () => {
          try {
            const plan = L.merge([libraryDoc, other]);
            presentMerge(plan, 'Backup', (doc) => {
              replaceLibrary(doc);
              persistLibrary();
              scheduleSync();
              flash('Library merged');
            });
          } catch (err) {
            showProblem('Could not merge', err.message);
          }
        },
        'sync'
      );
    } catch (e) {
      showProblem(
        'Import failed',
        e instanceof SyntaxError ? 'Choose a JSON backup or reading list from the Atlas.' : e.message
      );
    }
  };
  file.click();
}
