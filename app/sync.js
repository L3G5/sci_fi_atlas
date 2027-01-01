'use strict';

let syncBusy = false,
  autoSync = false,
  syncTimer,
  driveConfirmed = false,
  profileName = '',
  syncNotice = '',
  lastSync = 0;
function showProblem(title, description) {
  modal(
    '<div class="help">' +
      heading('My library', title) +
      '<p>' +
      safe(description) +
      '</p>' +
      action('sync', 'Back to library backup', 'quiet') +
      '</div>'
  );
}
function conflictTitle(key) {
  const [kind, id, field] = key.split(':');
  if (kind === 'work') return (W[idIndex.get(id)]?.title || id) + ' · ' + cap(field);
  if (kind === 'member')
    return (
      (W[idIndex.get(field)]?.title || field) + ' · ' + (lib.folders.get(id)?.name || 'Folder membership')
    );
  return kind === 'folder' ? 'Folder name' : 'Saved search';
}
function describeValue(value) {
  if (value === null) return 'Removed';
  if (value === true) return 'Included';
  if (value?.state) return statusNames[value.state] + (value.date ? ' · ' + value.date : '');
  if (value?.query)
    return (
      value.name +
      ' · ' +
      filterChips(safeFilter(value.query.filter))
        .map((c) => c.value)
        .join(', ')
    );
  return String(value);
}
function presentMerge(plan, label, apply) {
  if (!plan.conflicts.length) {
    apply(plan.proposed);
    return;
  }
  const original = revision,
    decisions = Object.create(null);
  let step = 0;
  function show() {
    const item = plan.conflicts[step];
    const cards = item.options
      .map(
        (opt, n) =>
          '<button type="button" data-decision="' +
          n +
          '" class="choiceCard">' +
          '<small>' +
          (opt.source === 0 ? 'This tab' : safe(label)) +
          ' · ' +
          safe(new Date(opt.time).toLocaleString()) +
          '</small>' +
          '<span>' +
          safe(describeValue(opt.value)) +
          '</span></button>'
      )
      .join('');
    const combine =
      /:(note|review)$/.test(item.key) && item.options.every((o) => typeof o.value === 'string')
        ? '<button data-decision="both" type="button" class="tag">Keep both texts</button>'
        : '';
    modal(
      '<div class="help">' +
        heading('Review changes · ' + (step + 1) + ' of ' + plan.conflicts.length, conflictTitle(item.key)) +
        '<p>' +
        (item.deletedFolder
          ? 'A folder was deleted while another device added works. Choose whether to keep it.'
          : 'Both copies changed this field. Choose the version to keep. Nothing is merged until you finish.') +
        '</p>' +
        cards +
        combine +
        '<div class="actions">' +
        action('dismiss', 'Cancel merge', 'quiet') +
        '</div><div class="formError" role="alert" id="choiceError"></div></div>'
    );
    for (const el of $$('[data-decision]'))
      el.onclick = () => {
        if (original !== revision) {
          showProblem('The library changed', 'Start the merge again to include the latest edits.');
          return;
        }
        const chosen = el.dataset.decision;
        const value =
          chosen === 'both' ? item.options.map((o) => o.value).join('\n\n') : item.options[+chosen].value;
        if (chosen === 'both' && value.length > 50000) {
          $('choiceError').textContent =
            'Together the two texts exceed 50,000 characters. Save a copy and choose one.';
          return;
        }
        decisions[item.key] = value;
        if (++step < plan.conflicts.length) {
          show();
          return;
        }
        $('modal').close();
        try {
          apply(L.resolve(plan, decisions, actor));
        } catch (err) {
          showProblem('Could not resolve changes', err.message);
        }
      };
  }
  show();
}
function setSyncNotice(message, bad = false) {
  syncNotice = message;
  $('cloud').classList.toggle('warning', bad);
  $('cloud').classList.toggle('connected', GoogleArchive.ready() && !bad);
  $('cloud').title = message || 'Library backup and Google Drive';
  if ($('drivePanel') && $('modal').open) showSync();
}
const driveAvailable = () =>
  !!atlasConfig.googleClientId &&
  (location.protocol === 'https:' ||
    (location.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)));
function showSync() {
  const account = GoogleArchive.account();
  if (!account) {
    autoSync = false;
    driveConfirmed = false;
  }
  const previous = readSetting('lastAccount');
  const different = account && previous && account.id !== previous;
  let controls = '';
  if (!driveAvailable()) {
    controls =
      '<p>Google sign-in needs the hosted Atlas or an authorized local server. You can transfer a JSON backup between copies.</p>' +
      ext(atlasConfig.url, 'Open the hosted Atlas ↗');
  } else if (account) {
    controls =
      '<div class="account"><strong>' +
      safe(account.name) +
      '</strong>' +
      (!syncBusy ? action('disconnect', 'Disconnect', 'quiet') : '') +
      '</div>' +
      (different
        ? '<p class="warn">This account differs from the one used last time. Merging will share this browser’s library with the selected account.</p>'
        : '') +
      (!syncBusy
        ? '<div class="actions">' +
          action(
            'syncNow',
            ico('cloud') + (driveConfirmed ? ' Sync now' : ' Merge with Google Drive'),
            'cta'
          ) +
          '</div>'
        : '') +
      (driveConfirmed
        ? '<label class="checkRow"><input type="checkbox" id="autoSync" ' +
          (autoSync ? 'checked' : '') +
          '>Sync on changes while this tab is open</label>'
        : '') +
      (!syncBusy ? action('eraseDrive', 'Delete Atlas copy from Drive', 'quiet danger') : '');
  } else if (!syncBusy)
    controls = action(
      'connect',
      globalThis.google?.accounts?.oauth2 ? 'Choose Google account' : 'Connect Google Drive',
      'cta'
    );
  const privacy = Catalogue.standalone ? atlasConfig.url + 'privacy.html' : 'privacy.html';
  modal(
    '<section id="drivePanel" class="help">' +
      heading('My library', 'Backup & sync') +
      '<p>Bookmarks, folders, reading status, ratings, reviews, notes and saved searches stay in your browser until you choose to transfer them.</p>' +
      (localConflict ? action('localConflict', 'Review changes from another tab', 'cta') : '') +
      '<div class="libraryLinks">' +
      action('exportLibrary', 'Export backup', 'tag') +
      action('import', 'Import JSON', 'tag') +
      action('export', 'Export bookmarks', 'tag') +
      '<button type="button" data-do="exportJournal" class="tag" ' +
      (lib.entries.size ? '' : 'disabled title="Add a journal entry to export it"') +
      '>Export journal (.txt)</button>' +
      '</div>' +
      '<div class="cloudSection"><h3>' +
      ico('cloud') +
      ' Google Drive</h3><p>Connect the same account on each device. Confirm the first merge after sign-in. Only the Atlas library file in the app’s hidden storage is used. Your books, open tabs and other Drive files stay separate.</p>' +
      controls +
      '<div class="minor" role="status" id="syncStatus">' +
      safe(syncNotice || (!account ? 'Disconnected' : '')) +
      '</div>' +
      (lastSync && account
        ? '<div class="minor">Last sync on this tab · ' + safe(new Date(lastSync).toLocaleString()) + '</div>'
        : '') +
      '</div>' +
      '<div class="footerNote"><span id="offlineStatus">' +
      safe(offlineStatus) +
      '</span></div>' +
      (Catalogue.standalone
        ? ''
        : '<div class="portable"><p>Take both maps and all texts with you in one HTML file. Personal entries stay in your separate backup.</p>' +
          action('downloadReader', ReaderDownload.label, 'tag') +
          '<div id="downloadStatus" class="minor" role="status"></div></div>') +
      '<div class="actions">' +
      action('library', ico('back') + ' Library', 'quiet') +
      '<a href="' +
      privacy +
      '" target="_blank" rel="noopener noreferrer">Privacy</a></div></section>'
  );
  ReaderDownload.update();
  if ($('autoSync'))
    $('autoSync').onchange = (e) => {
      autoSync = e.target.checked;
      if (autoSync) scheduleSync();
      else clearTimeout(syncTimer);
    };
}
async function connectDrive() {
  if (!driveAvailable() || syncBusy) return;
  syncBusy = true;
  try {
    if (!globalThis.google?.accounts?.oauth2) {
      setSyncNotice('Loading Google sign-in…');
      await GoogleArchive.loadIdentity();
      // Require a fresh click to open a popup when script loading used the gesture.
      if (!navigator.userActivation?.isActive || !$('modal').open || !$('drivePanel')) {
        syncBusy = false;
        setSyncNotice('Choose your account to continue.');
        return;
      }
    }
    const auth = GoogleArchive.authorize(atlasConfig.googleClientId);
    setSyncNotice('Waiting for Google sign-in…');
    const profile = await auth;
    syncBusy = false;
    profileName = profile.name;
    driveConfirmed = false;
    lastSync = 0;
    setSyncNotice('Check the account above before merging your library.');
  } catch (err) {
    syncBusy = false;
    GoogleArchive.disconnect();
    setSyncNotice(err.message, true);
  }
}
function disconnectDrive() {
  if (syncBusy) return;
  clearTimeout(syncTimer);
  GoogleArchive.disconnect();
  driveConfirmed = false;
  autoSync = false;
  lastSync = 0;
  profileName = '';
  setSyncNotice('Disconnected. Your local library and Drive copy are unchanged.');
}
function eraseDrive() {
  if (!GoogleArchive.ready() || syncBusy) return;
  confirmChange(
    'Delete the Drive copy?',
    'This permanently deletes the Science Fiction Atlas library from ' +
      profileName +
      '’s Drive. Local entries on this device remain. Turn off sync on other devices first.',
    'Delete Drive copy',
    async () => {
      syncBusy = true;
      autoSync = false;
      clearTimeout(syncTimer);
      driveConfirmed = false;
      showSync();
      setSyncNotice('Deleting the Atlas copy…');
      try {
        await GoogleArchive.erase();
        lastSync = 0;
        syncBusy = false;
        setSyncNotice('Atlas copy deleted. The library remains on this device.');
      } catch (err) {
        syncBusy = false;
        setSyncNotice(err.message, true);
      }
    },
    'sync'
  );
}
function scheduleSync() {
  if (!autoSync || !driveConfirmed) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncDrive(true), 2200);
}
async function syncDrive(automatic = false) {
  if (syncBusy) {
    if (automatic) scheduleSync();
    return;
  }
  if (automatic && (!driveConfirmed || !autoSync)) return;
  if (localConflict) {
    setSyncNotice('Resolve the changes from another tab before syncing.', true);
    return;
  }
  const account = GoogleArchive.account();
  if (!account) {
    setSyncNotice('Sign in again to sync changes.', true);
    return;
  }
  clearTimeout(syncTimer);
  syncBusy = true;
  setSyncNotice('Checking the Drive copy…');
  try {
    const { files, heads } = await GoogleArchive.pull();
    if (localConflict) throw Error('Review the local changes first.');
    const plan = L.merge([libraryDoc, ...heads]);
    if (plan.conflicts.length) {
      syncBusy = false;
      autoSync = false;
      setSyncNotice('Different copies changed the same entry. Review the changes before syncing.', true);
      if (automatic || !$('modal').open || !$('drivePanel')) return;
    }
    presentMerge(plan, 'Drive', async (doc) => {
      syncBusy = true;
      try {
        if (!GoogleArchive.ready() || GoogleArchive.account().id !== account.id)
          throw Error('Sign in again to sync.');
        const needUpload =
          heads.length !== 1 ||
          !L.equal(Object.entries(heads[0].clock).sort(), Object.entries(doc.clock).sort());
        const changed = !L.equal(Object.entries(libraryDoc.clock).sort(), Object.entries(doc.clock).sort());
        if (changed) {
          replaceLibrary(doc);
          persistLibrary();
        }
        const sentRevision = revision;
        if (needUpload) {
          setSyncNotice('Saving and verifying the Drive copy…');
          await GoogleArchive.publish(doc, files);
        }
        syncBusy = false;
        driveConfirmed = true;
        writeSetting('lastAccount', account.id);
        lastSync = Date.now();
        setSyncNotice(
          revision === sentRevision ? 'Library is up to date.' : 'More recent changes are waiting to sync.'
        );
        if (revision !== sentRevision) scheduleSync();
        if (!$('modal').open && !automatic) flash('Drive sync complete');
      } catch (err) {
        syncBusy = false;
        setSyncNotice(err.message, true);
        if (!$('modal').open && !automatic) showProblem('Sync incomplete', err.message);
      }
    });
  } catch (err) {
    syncBusy = false;
    setSyncNotice(err.message, true);
  }
}
