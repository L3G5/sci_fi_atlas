'use strict';
const $ = (id) => document.getElementById(id),
  $$ = (s, p = document) => Array.from(p.querySelectorAll(s));
function safe(a) {
  return String(a ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}
const fmt = (n) => Number(n).toLocaleString('en-US'),
  cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const glyphs = {
  windows: '<rect x="3" y="7" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 012 2v12"/>',
  library: '<path d="M3 4v16M7 4v16M11 5v15M15 5l5 15M3 8h4m-4 9h4"/>',
  cloud:
    '<path d="M6 18a4 4 0 01-1-7.88A7 7 0 0118.8 9a4.6 4.6 0 01-.4 9H6Z"/><path d="m9 13 3-3 3 3m-3-3v11"/>',
  newTab:
    '<rect x="3" y="7" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 012 2v12M10 11v6m-3-3h6"/>',
  eye: '<path d="M2 12c4-9 16-9 20 0-4 9-16 9-20 0Z"/><circle cx="12" cy="12" r="3"/>',
  note: '<path d="M12 4H4v16h16v-8m-11 3 1-4 9-9 3 3-9 9-4 1Z"/>',
  trash: '<path d="M3 6h18M9 5V3h6v2M6 7l1 14h10l1-14m-8 4v6m4-6v6"/>',
  dock: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M13 4v16"/>',
  floating: '<path d="M6 16H3V4h14v3"/><rect x="8" y="9" width="13" height="11" rx="1"/>',
  shrink: '<path d="M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"/>',
  rating: '<path d="m12 2.5 2.9 6.1 6.8.9-5 4.8 1.2 6.8-5.9-3.2-5.9 3.2 1.2-6.8-5-4.8 6.8-.9Z"/>',
  ellipsis: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  label: '<path d="M3 19 9 5l6 14M6 14h6m4-3q6-3 5 2v6m0-4q-7-1-5 3 2 2 5-1"/>',
  grip: '<path d="M9 6h.1M9 12h.1M9 18h.1M15 6h.1M15 12h.1M15 18h.1" stroke-width="3"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.2"/><path d="m16 16 5 5"/>',
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="m14.5 5-7 7 7 7"/>',
  next: '<path d="m9.5 5 7 7-7 7"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  fit: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><circle cx="12" cy="12" r="3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .75-1.5 1-1.5 2.3M12 16.7v.1"/>',
  book: '<path d="M12 6C9 4 6 4 2.5 5v14c3.5-1 6.5-1 9.5 1 3-2 6-2 9.5-1V5c-3.5-1-6.5-1-9.5 1v14"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3.5 12h17"/>',
  settings:
    '<path d="M3 7h9m4 0h5M3 17h5m4 0h9"/><circle cx="14" cy="7" r="2.3"/><circle cx="10" cy="17" r="2.3"/>',
  constellation:
    '<path d="m5 14 4-8 8 3 1 9-13-4"/><g fill="#141d2a"><circle cx="9" cy="5.5" r="2"/><circle cx="17" cy="9" r="2"/><circle cx="18" cy="18" r="2"/><circle cx="5" cy="14" r="2"/></g>',
  shuffle:
    '<path d="M3 6h2.5C11 6 13 18 18 18h3m-3 3 3-3-3-3M3 18h2.5c2.1 0 3-1.3 4.5-3.2M14 9c1-1.6 2.3-3 4-3h3m-3-3 3 3-3 3"/>',
  undo: '<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
  expand: '<path d="M4 9V4h5M15 4h5v5M4 15v5h5m6 0h5v-5M4 4l6 6m10-6-6 6M4 20l6-6m10 6-6-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  folder: '<path d="M4 6V4h6l2 3h8v13H4v-14"/>',
  link: '<path d="M9 15l6-6m-7 2-2 2a4 4 0 1 0 5 6l3-3m-4-8 3-3a4 4 0 1 1 5 6l-2 2"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  star: '<path d="M12 1C13 10 14 11 23 12C14 13 13 14 12 23C11 14 10 13 1 12C10 11 11 10 12 1Z"/>',
};
function ico(s, on = false) {
  return (
    '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="' +
    (on ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
    glyphs[s] +
    '</svg>'
  );
}
const icons = (root = document) =>
  $$('[data-icon]', root).forEach((el) => (el.innerHTML = ico(el.dataset.icon)));
function ext(u, label, cls = '') {
  if (!/^https?:\/\//i.test(u)) return safe(label);
  return (
    '<a class="' +
    cls +
    '" href="' +
    safe(u) +
    '" target="_blank" rel="noopener noreferrer">' +
    safe(label) +
    '</a>'
  );
}
const wiki = (title, l = 'en') =>
  'https://' + l + '.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_'));
const action = (cmd, txt, css = '', label = '') =>
  '<button data-do="' +
  cmd +
  '" class="' +
  css +
  '"' +
  (label ? ' title="' + safe(label) + '" aria-label="' + safe(label) + '"' : '') +
  '>' +
  txt +
  '</button>';
const normalize = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/ð/g, 'd')
    .replace(/đ/g, 'd')
    .replace(/ı/g, 'i')
    .replace(/þ/g, 'th')
    .replace(/[^\p{L}\p{N}]/gu, '');
const num = (a, b) => a - b,
  clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
const names = new Intl.DisplayNames(['en'], { type: 'language' }),
  language = (c) => {
    try {
      return names.of(c);
    } catch {
      return c;
    }
  };
const qual = (d) => d.title + ' · ' + d.author + ' · ' + d.year;

const mq = matchMedia('(max-width:850px)'),
  motion = matchMedia('(prefers-reduced-motion: reduce)');
let bundle, W, A, C, LICENSES, idIndex, readingCount, DEFAULT, MIN, MAX, searchKeys;
let fullGraph,
  smallGraph,
  expanded = true;
let active = -1,
  tab = 'overview',
  view = 'map',
  filter,
  selection = [],
  showing = new Set();
let indexLimit = 120,
  sort = 'title',
  hover = -1,
  collapsed = mq.matches;
let historyStack = [],
  histCursor = 0,
  lastFitted = '',
  focusSource = '',
  timelineDragging = false;
let sourcePage = 'guide',
  sourceFilter = '',
  sourceForm = '',
  sourceQuery = '',
  sourceStatus = '',
  sourceLimit = 80;
let searchPos = -1,
  noticeTimer;
const counts = (n, label, suffix = 's') => fmt(n) + ' ' + label + (n === 1 ? '' : suffix);
const titleCounts = new Map();
const mapTitle = (d) => d.title + (titleCounts.get(d.title) > 1 ? ' · ' + d.year : '');
const announce = (text) => ($('announce').textContent = text);
const dot = (d) => '<span class="dot" style="--hue:' + C[d.cluster][1] + '"></span>';
const original = (d) => (d.original && normalize(d.title) !== normalize(d.original) ? d.original : '');
const bucket = (i) => (W[i].mentions || []).map((n) => A[n]);
const extra = (i) => W[i].extra || {};
const inEdition = (i) => expanded || !!W[i]?.essay;
const editionCount = () => (expanded ? W.length : readingCount);
const editionKey = () => (expanded ? 'expanded' : 'readings');
function readSetting(key, fallback = null, session = false) {
  try {
    return JSON.parse((session ? sessionStorage : localStorage).getItem('sf-atlas:' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function writeSetting(key, value, session = false) {
  try {
    (session ? sessionStorage : localStorage).setItem('sf-atlas:' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
function initData(data) {
  bundle = data;
  ({ works: W, archive: A, clusters: C, license: LICENSES } = data);
  idIndex = new Map(W.map((x, i) => [x.id, i]));
  readingCount = Object.keys(bundle.standard).length;
  DEFAULT = Math.max(
    0,
    W.findIndex((d) => d.qc === 2)
  );
  MIN = Math.min(...W.map((d) => d.year));
  MAX = Math.max(...W.map((d) => d.year));
  const sourceIds = new Map(A.map((s, i) => [s.id, i]));
  function graph(row) {
    const convert = (rows) => rows.map(([key, why]) => [idIndex.get(key), why]);
    return {
      near: convert(row.near),
      across: convert(row.across),
      pos: row.pos,
      importance: row.importance,
      chronicle: row.chronicle,
    };
  }
  fullGraph = W.map(graph);
  smallGraph = W.map((d) => (bundle.standard[d.id] ? graph(bundle.standard[d.id]) : null));
  delete bundle.standard;
  W.forEach((d) => {
    d.mentions = (d.mentions || []).map((k) => sourceIds.get(k));
    d.hasOther = d.features.includes('otherPlots');
    d.hasImpact = d.features.includes('impact');
    d.hasAdapt = d.features.includes('adapt');
    titleCounts.set(d.title, (titleCounts.get(d.title) || 0) + 1);
  });
  searchKeys = W.map((d) =>
    [
      d.title,
      original(d),
      d.author,
      [...d.tags, d.series, d.seriesName, C[d.cluster][0], ...(d.aliases || [])].join(' '),
      [
        ...Object.values(d.wikis || {}),
        ...(d.writerNames || []),
        d.translation,
        d.collection,
        d.publishedin,
        d.isbn,
        d.publisher,
        d.year,
        ...d.mentions.map((k) => A[k].translator),
      ]
        .filter(Boolean)
        .join(' '),
    ].map(normalize)
  );
  filter = initialFilter();
  initGuides();
  initFacets();
}
function applyEdition(which) {
  expanded = which !== 'readings';
  W.forEach((d, i) => Object.assign(d, expanded ? fullGraph[i] : smallGraph[i] || fullGraph[i]));
  $('editionTitle').textContent = expanded ? 'Expanded' : 'Readings';
  $('edition').title =
    (expanded ? 'Expanded map' : 'Close readings') + ' · ' + counts(editionCount(), 'work');
  document.title = 'Science Fiction Atlas · ' + (expanded ? 'Expanded map' : 'Close readings');
  lastFitted = '';
  linksGraph = null;
  pathNodes = [];
  guideIndex = -1;
  if (active >= 0 && !inEdition(active)) {
    active = -1;
    tab = 'overview';
  }
  checked.clear();
}
function chooseEdition(which) {
  $('modal').close();
  saveTabPlace();
  applyEdition(which);
  writeSetting('edition', which);
  setView(view);
  if (view === 'map') fitRoute();
  flash(counts(editionCount(), 'work') + ' • Your library is shared across both maps');
}
function editions() {
  modal(
    '<div class="help"><div class="cap">Catalogue</div><h2>Choose your map</h2>' +
      [
        [
          'expanded',
          'Expanded map',
          W.length,
          'All synopses, including ' + fmt(W.length - readingCount) + ' additional reference entries.',
        ],
        [
          'readings',
          'Close readings',
          readingCount,
          'Every work has an individual essay. This map has its own layout and connections.',
        ],
      ]
        .map(
          ([key, title, n, desc]) =>
            '<button class="editionRow ' +
            (key === editionKey() ? 'chosen' : '') +
            '" data-do="edition:' +
            key +
            '"><span><strong>' +
            title +
            ' · ' +
            fmt(n) +
            '</strong><small>' +
            desc +
            '</small></span>' +
            ico(key === editionKey() ? 'check' : 'next') +
            '</button>'
        )
        .join('') +
      '<p>Both editions share your library. Opening an expanded-only work from a tab will switch maps.</p></div>'
  );
}
function flash(text, undo = null) {
  const el = $('notice');
  el.textContent = text;
  if (undo) {
    const button = document.createElement('button');
    button.textContent = 'Undo';
    button.onclick = () => {
      el.hidden = true;
      undo();
    };
    el.append(button);
  }
  el.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (el.hidden = true), undo ? 7000 : 3200);
}
function closePop() {
  $('suggest').hidden = true;
  searchPos = -1;
}
function focusReader() {
  document.querySelector('#reader h1')?.focus({ preventScroll: true });
}
function returnFocus() {
  let origin = focusSource && document.querySelector(focusSource);
  if (!origin || !origin.getClientRects().length) origin = view === 'index' ? $('sort') : $('chart');
  origin?.focus({ preventScroll: true });
  focusSource = '';
}
function selectWork(i, withHistory = true, fromMap = false, maintainFilters = true) {
  if (!Number.isInteger(i) || !W[i]) return;
  if (!$('reader').contains(document.activeElement)) {
    focusSource = document.activeElement.closest('#searchbar')
      ? '#query'
      : view === 'index'
        ? '.listrow[data-work="' + i + '"]'
        : '#chart';
  }
  saveTabPlace();
  if (!inEdition(i)) {
    applyEdition('expanded');
    update();
    flash('Opened in the expanded map');
  }
  if (!passes(i) && !maintainFilters) {
    filter = initialFilter();
    update();
  }
  if (withHistory && historyStack[histCursor] !== i) {
    saveReaderPlace();
    historyStack = historyStack.slice(0, histCursor + 1);
    readerPositions = readerPositions.slice(0, histCursor + 1);
    historyStack.push(i);
    histCursor = historyStack.length - 1;
  }
  const current = ensureTab(i);
  active = i;
  tab = pathNodes.includes(i)
    ? 'near'
    : filter.inside && textMatches(i) && !textMatches(i).essay
      ? 'plot'
      : current.section;
  collapsed = false;
  hover = -1;
  closePop();
  $('tips').hidden = true;
  if (view === 'sources') {
    setView('map', false);
    update();
  }
  renderReader();
  programHash(true);
  if (view === 'index') renderList();
  redraw();
  if (view === 'map' && !fromMap && showing.has(i)) reveal(i);
  focusReader();
}
function moveHistory(n) {
  if (histCursor + n < 0 || histCursor + n >= historyStack.length) return;
  saveReaderPlace();
  histCursor += n;
  selectWork(historyStack[histCursor], false);
  let spot = readerPositions[histCursor];
  if (spot) {
    renderTab(spot[0], false);
    $('readscroll').scrollTop = spot[1];
  }
}
function closeWork() {
  saveTabPlace();
  active = -1;
  leaveWide();
  renderReader();
  redraw();
  programHash();
  if (view === 'index') renderList();
  returnFocus();
}
function resetFilters() {
  applyFilter(initialFilter());
}
function setView(v, redrawContent = true) {
  if (redrawContent) saveTabPlace();
  view = v;
  closePop();
  $$('[data-view]').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === v);
    b.setAttribute('aria-pressed', String(b.dataset.view === v));
  });
  $('workspace').hidden = v === 'sources';
  $('sourcesview').hidden = v !== 'sources';
  $('mapview').hidden = v !== 'map';
  $('indexview').hidden = v !== 'index';
  if (v === 'sources') {
    renderSources();
    $('reader').hidden = true;
    coverReader();
  } else if (redrawContent) {
    if (v === 'index' && mq.matches) collapsed = true;
    renderReader();
    update();
  }
  if (v === 'map') redraw();
  programHash(true);
}
function home() {
  saveTabPlace();
  guideIndex = -1;
  pathNodes = [];
  filter = initialFilter();
  sourcePage = 'guide';
  leaveWide();
  active = DEFAULT;
  tab = 'overview';
  ensureTab(active);
  historyStack = [active];
  readerPositions = [];
  histCursor = 0;
  collapsed = mq.matches;
  setView('map');
  fitMap();
}
function viewMatches(prop, value) {
  const f = initialFilter();
  if (prop === 'saved') {
    f.folder = ['saved'];
  } else if (groupKeys.includes(prop)) f[prop] = [value];
  else f[prop] = value;
  applyFilter(f, 'index');
}
function update() {
  if (!filter.inside && document.querySelector('#article [data-find]')) renderTab(tab, false);
  selection = [];
  const years = [];
  for (let i = 0; i < W.length; i++) {
    if (!passes(i, false)) continue;
    const year = W[i].year;
    years.push(year);
    if (year >= filter.from && year <= filter.to) selection.push(i);
  }
  showing = new Set(selection);
  if (hover >= 0 && !showing.has(hover)) vanish();
  const dirty = hasFilter(filter);
  $('reset').hidden = !dirty;
  if (dirty && pathNodes.length) {
    pathNodes = [];
    guideIndex = -1;
    if (active >= 0 && view !== 'sources') renderTab(tab, false);
  }
  refreshFilters();
  if (view === 'map') {
    const signature = JSON.stringify(filter);
    if (lastFitted !== signature) {
      lastFitted = signature;
      fitRoute();
    }
  }
  $('mapcount').textContent =
    fmt(selection.length) +
    (dirty ? ' of ' + fmt(editionCount()) : '') +
    (!dirty && selection.length === 1 ? ' work' : ' works') +
    '  ·  ' +
    counts(new Set(selection.map((i) => W[i].author)).size, 'author');
  $('mapblank').hidden = !!selection.length;
  $('rangeLabel').textContent = filter.from + ' – ' + filter.to;
  $('hist').style.setProperty('--a', yearX(filter.from) * 100 + '%');
  $('hist').style.setProperty('--b', yearX(filter.to) * 100 + '%');
  saveState();
  refreshSky();
  if (view === 'index') renderList();
  else if (view === 'map') drawHist(years);
  refreshOutside();
}
