'use strict';

const sections = {
  overview: 'Overview',
  plot: 'Plot',
  near: 'Connections',
  record: 'Details',
  journal: 'Journal',
};
let openBooks = [],
  closedBooks = [],
  backgroundTabs = false;
let readerMode = 'dock',
  priorMode = 'dock',
  floatingBox = null;
let mapPrefs = { labels: true, preview: 3, fontSize: 18 };
let tabTimer;
const findTab = (i) => openBooks.find((t) => t.i === i);
function restoreTabs() {
  const data = readSetting('tabs', [], true);
  if (Array.isArray(data))
    for (const saved of data) {
      const i = idIndex.get(saved?.id);
      if (i === undefined || findTab(i)) continue;
      const pos = {};
      for (const k of Object.keys(sections))
        if (Number.isFinite(saved?.pos?.[k])) pos[k] = clamp(saved.pos[k], 0, 1000000);
      openBooks.push({
        i,
        section: Object.hasOwn(sections, saved.section) ? saved.section : 'overview',
        pos,
      });
    }
  const prefs = readSetting('map', null);
  if (prefs) {
    mapPrefs.labels = prefs.labels !== false;
    if ([0, 1, 3, 6, 10].includes(prefs.preview)) mapPrefs.preview = prefs.preview;
    if (Number.isInteger(prefs.fontSize)) mapPrefs.fontSize = clamp(prefs.fontSize, 15, 26);
  }
  const width = readSetting('readerWidth');
  if (Number.isFinite(width)) setReaderWidth(width);
  setReaderFont(0);
  renderTabCount();
}
function persistTabs() {
  clearTimeout(tabTimer);
  writeSetting(
    'tabs',
    openBooks.map(({ i, section, pos }) => ({ id: W[i].id, section, pos })),
    true
  );
}
function ensureTab(i) {
  let record = findTab(i);
  if (!record) {
    record = { i, section: 'overview', pos: {} };
    openBooks.push(record);
  }
  return record;
}
function saveTabPlace() {
  const sc = $('readscroll');
  const record = sc && findTab(+sc.dataset.i);
  if (record && !collapsed && !$('reader').hidden) {
    const section = sc.dataset.section;
    if (Object.hasOwn(sections, section)) {
      record.section = section;
      if (!$('article').querySelector('.waiting')) record.pos[section] = sc.scrollTop;
    }
  }
  persistTabs();
}
function renderTabCount() {
  $('tabCount').textContent = fmt(openBooks.length);
  $('openTabs').title = counts(openBooks.length, 'open tab') + ' (T)';
  persistTabs();
}
function stripMarkup() {
  if (openBooks.length < 2) return '';
  return (
    '<div id="tabstrip"><div id="rail" role="group" aria-label="Reader tabs">' +
    openBooks
      .map(({ i }) => {
        const d = W[i];
        return (
          '<div class="bookTab ' +
          (active === i ? 'on' : '') +
          '" style="--ink:' +
          C[d.cluster][1] +
          '"><button data-do="openTab:' +
          i +
          '" aria-pressed="' +
          (active === i) +
          '" title="' +
          safe(qual(d)) +
          '">' +
          dot(d) +
          '<span>' +
          safe(d.title) +
          '</span></button>' +
          iconButton('closeTab:' + i, 'close', 'Close tab for ' + d.title) +
          '</div>'
        );
      })
      .join('') +
    '</div>' +
    iconButton('tabs', 'ellipsis', 'Manage all tabs') +
    '</div>'
  );
}
function drawStrip() {
  renderTabCount();
  const slot = $('stripSlot');
  if (!slot) return;
  slot.innerHTML = stripMarkup();
  const on = slot.querySelector('.bookTab.on');
  if (on) $('rail').scrollLeft = on.offsetLeft + on.clientWidth / 2 - $('rail').clientWidth / 2;
}
function addBehind(items) {
  const old = openBooks.length;
  for (const i of items) if (W[i]) ensureTab(i);
  drawStrip();
  const n = openBooks.length - old;
  flash(n ? counts(n, 'background tab') + ' opened' : 'Already in tabs');
}
function toggleBackground() {
  backgroundTabs = !backgroundTabs;
  $$('[data-do="background"]').forEach((b) => b.setAttribute('aria-pressed', String(backgroundTabs)));
  flash(backgroundTabs ? 'Open in background is on • T to see tabs' : 'Open in background is off');
}
function openFromAtlas(i, e, fromMap = false) {
  if (e?.shiftKey || e?.button === 1 || backgroundTabs) {
    addBehind([i]);
    return;
  }
  selectWork(i, true, fromMap);
}
function switchBook(delta) {
  if (!openBooks.length) return;
  const current = openBooks.findIndex((t) => t.i === active);
  const next =
    current < 0
      ? delta > 0
        ? 0
        : openBooks.length - 1
      : (current + delta + openBooks.length) % openBooks.length;
  selectWork(openBooks[next].i);
}
function closeBook(i = active, fromMenu = false) {
  saveTabPlace();
  const index = openBooks.findIndex((t) => t.i === i);
  if (index < 0) return;
  closedBooks.push(openBooks.splice(index, 1)[0]);
  if (closedBooks.length > 50) closedBooks.shift();
  if (i === active) {
    const next = openBooks[Math.min(index, openBooks.length - 1)];
    if (next) selectWork(next.i);
    else closeWork();
  } else drawStrip();
  if (fromMenu) tabMenu();
}
function reopenBook() {
  if (!closedBooks.length) {
    flash('No recently closed tabs');
    return;
  }
  const last = closedBooks.pop();
  if (!findTab(last.i)) openBooks.push(last);
  selectWork(last.i);
}
function clearBooks() {
  saveTabPlace();
  const before = openBooks,
    previous = active;
  openBooks = [];
  $('modal').close();
  closeWork();
  flash('Tabs closed', () => {
    const extra = openBooks.filter((x) => !before.some((y) => y.i === x.i));
    openBooks = [...before, ...extra];
    if (previous >= 0) selectWork(previous);
    else drawStrip();
  });
}
function tabMenu() {
  saveTabPlace();
  modal(
    '<div id="tabsMenu">' +
      heading('Reader', counts(openBooks.length, 'open tab')) +
      '<div class="libraryLinks">' +
      action('background', ico('newTab') + ' Background tabs', 'tag') +
      (openBooks.length
        ? action('gather', ico('folder') + ' All to folders', 'tag') +
          action('clearTabs', 'Close all', 'quiet')
        : '') +
      (closedBooks.length ? action('reopen', 'Reopen last', 'quiet') : '') +
      '</div>' +
      '<p class="minor">Shift-click or middle-click a work to open it in the background. Use [ and ] to switch. Tabs stay in this browser tab.</p>' +
      (openBooks.length > 6
        ? '<input type="search" id="findTab" aria-label="Search open tabs" placeholder="Find a tab…">'
        : '') +
      '<div id="tabRows"></div></div>'
  );
  $('tabsMenu').querySelector('[data-do="background"]').setAttribute('aria-pressed', String(backgroundTabs));
  const redrawRows = () => {
    const q = $('findTab')?.value || '';
    $('tabRows').innerHTML =
      openBooks
        .filter(({ i }) => !q || includes(i, q))
        .map(
          ({ i, section }) =>
            '<div class="namedRow ' +
            (active === i ? 'selected' : '') +
            '"><button class="folderOpen" data-do="openTab:' +
            i +
            '">' +
            dot(W[i]) +
            '<span>' +
            safe(W[i].title) +
            '<small>' +
            safe(W[i].author) +
            ' · ' +
            W[i].year +
            ' · ' +
            sections[section] +
            '</small></span></button>' +
            iconButton('assignOne:' + i, 'folder', 'Choose folders for ' + W[i].title) +
            iconButton('menuClose:' + i, 'close', 'Close tab for ' + W[i].title) +
            '</div>'
        )
        .join('') ||
      '<p class="empty">' +
        (q ? 'No matching tabs.' : 'Choose a work on the map or in the index to start reading.') +
        '</p>';
  };
  if ($('findTab')) $('findTab').oninput = redrawRows;
  redrawRows();
}
function refreshOutside() {
  if ($('outside')) $('outside').hidden = showing.has(active) || active < 0;
}
function locateCurrent() {
  const i = active;
  if (i < 0) return;
  saveTabPlace();
  if (!showing.has(i)) filter = initialFilter();
  leaveWide();
  collapsed = mq.matches;
  setView('map');
  slideTo(...W[i].pos, Math.max(2.4, zoom));
}
async function copyLink() {
  if (active < 0) return;
  const base = location.protocol === 'file:' ? atlasConfig.url : location.href.split('#')[0].split('?')[0];
  const link = base + '#work=' + W[active].id + (!expanded ? '&edition=readings' : '');
  try {
    await navigator.clipboard.writeText(link);
    flash('Work link copied');
  } catch {
    modal(
      heading('Share', 'Copy work link') +
        '<input aria-label="Work link" id="workURL" readonly value="' +
        safe(link) +
        '">'
    );
    $('workURL').select();
  }
}
function setReaderFont(delta) {
  mapPrefs.fontSize = clamp(mapPrefs.fontSize + delta, 15, 26);
  document.documentElement.style.setProperty('--size', mapPrefs.fontSize + 'px');
  writeSetting('map', mapPrefs);
  if ($('fontLabel')) $('fontLabel').textContent = mapPrefs.fontSize + ' px';
}
function tipDetails(i) {
  const e = entryFor(i);
  const info = [
    isSaved(i) ? 'Bookmarked' : '',
    e.status ? statusNames[e.status.state] : '',
    e.rating ? '★ ' + e.rating + '/5' : '',
  ].filter(Boolean);
  const summary = W[i].essay || W[i].tags.join(' · ');
  return (
    (info.length ? '<div class="tipMeta">' + info.join(' · ') + '</div>' : '') +
    (mapPrefs.preview
      ? '<div class="tipSummary" style="--lines:' + mapPrefs.preview + '">' + safe(summary) + '</div>'
      : '')
  );
}
function toggleLabels() {
  mapPrefs.labels = !mapPrefs.labels;
  writeSetting('map', mapPrefs);
  redraw();
  flash(mapPrefs.labels ? 'Map labels on' : 'Map labels off');
}
function mapOptions() {
  modal(
    '<div class="help">' +
      heading('Display', 'Map & reading') +
      '<label class="checkRow"><input type="checkbox" id="showLabels" ' +
      (mapPrefs.labels ? 'checked' : '') +
      '>Show labels on the map</label>' +
      fieldControl(
        'Preview on hover',
        '<select id="previewLines">' +
          enumOptions(
            { 0: 'Title and author only', 1: '1 line', 3: '3 lines', 6: '6 lines', 10: '10 lines' },
            mapPrefs.preview
          ) +
          '</select>'
      ) +
      '<div class="fontOptions"><span>Reading text size</span>' +
      iconButton('smaller', 'minus', 'Smaller type') +
      '<span id="fontLabel">' +
      mapPrefs.fontSize +
      ' px</span>' +
      iconButton('larger', 'plus', 'Larger type') +
      '</div>' +
      '<div class="actions">' +
      action('resetPosition', 'Reset reader position', 'quiet') +
      action('dismiss', 'Done', 'cta') +
      '</div></div>'
  );
  $('showLabels').onchange = toggleLabels;
  $('previewLines').onchange = (e) => {
    mapPrefs.preview = Number(e.target.value);
    writeSetting('map', mapPrefs);
  };
}

function setReaderWidth(px) {
  if (!mq.matches)
    document.documentElement.style.setProperty(
      '--side',
      clamp(px, 370, Math.max(370, window.innerWidth * 0.62)) + 'px'
    );
}
function layoutReader() {
  const panel = $('reader'),
    mode = mq.matches ? 'dock' : readerMode;
  panel.classList.toggle('floating', mode === 'float');
  panel.classList.toggle('maximized', mode === 'wide');
  if (mode === 'float') {
    const xMax = $('desk').clientWidth,
      yMax = $('desk').clientHeight;
    const box = floatingBox || { x: xMax - 510, y: 16, w: 480, h: yMax - 36 };
    const w = clamp(box.w, 370, xMax - 12),
      h = clamp(box.h, Math.min(yMax - 12, 330), yMax - 12);
    floatingBox = { x: clamp(box.x, 6, xMax - w - 6), y: clamp(box.y, 6, yMax - h - 6), w, h };
    for (const [prop, k] of Object.entries({ left: 'x', top: 'y', width: 'w', height: 'h' }))
      panel.style.setProperty('--float-' + prop, floatingBox[k] + 'px');
  }
  coverReader();
}
function changeReaderMode(mode) {
  saveTabPlace();
  if (mode === 'wide') {
    if (readerMode === 'wide') readerMode = priorMode;
    else {
      priorMode = readerMode;
      readerMode = 'wide';
    }
  } else readerMode = mode;
  renderReader();
  redraw();
}
function leaveWide() {
  if (readerMode === 'wide') readerMode = priorMode;
}
function hideReader() {
  saveTabPlace();
  if (mq.matches && !collapsed) {
    collapsed = true;
    renderReader();
    returnFocus();
  } else closeWork();
}
function resetPosition() {
  document.documentElement.style.removeProperty('--side');
  writeSetting('readerWidth', null);
  readerMode = 'dock';
  floatingBox = null;
  renderReader();
}
function bindResizer() {
  const panel = $('reader'),
    dragHandle = $('art'),
    resize = $('resizer');
  if (!dragHandle || !resize || mq.matches) return;
  function pointerStart(e) {
    if (e.target.closest('button') || e.button !== 0 || readerMode === 'wide') return;
    const moving = e.currentTarget === dragHandle;
    if (moving && readerMode !== 'float') return;
    const el = e.currentTarget,
      start = { x: e.clientX, y: e.clientY },
      w = panel.offsetWidth,
      box = { ...floatingBox };
    el.setPointerCapture(e.pointerId);
    e.preventDefault();
    el.onpointermove = (ev) => {
      const dx = ev.clientX - start.x,
        dy = ev.clientY - start.y;
      if (readerMode === 'float') {
        floatingBox = moving
          ? { ...box, x: box.x + dx, y: box.y + dy }
          : { ...box, w: box.w + dx, h: box.h + dy };
        layoutReader();
      } else setReaderWidth(w - dx);
    };
    el.onlostpointercapture = () => {
      el.onpointermove = null;
      el.onlostpointercapture = null;
      if (readerMode === 'dock') writeSetting('readerWidth', panel.offsetWidth);
    };
  }
  resize.onpointerdown = dragHandle.onpointerdown = pointerStart;
  resize.ondblclick = resetPosition;
  resize.onkeydown = (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    const n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 20 : -20;
    if (readerMode === 'float') {
      floatingBox[e.key === 'ArrowRight' || e.key === 'ArrowLeft' ? 'w' : 'h'] += n;
      layoutReader();
    } else {
      setReaderWidth(panel.offsetWidth - n);
      writeSetting('readerWidth', panel.offsetWidth);
    }
  };
}
