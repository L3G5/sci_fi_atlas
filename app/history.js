// Keep view state in this tab only. A copied URL still identifies the work on any device.
let pageHold = false,
  pagePending = false,
  pagePush = false,
  lastSourceScroll = 0;
let readerPositions = [];
const navSession = Date.now(),
  frames = new Map();
let navSequence = 0,
  frameId = 0;
function saveReaderPlace() {
  if (
    active >= 0 &&
    active === historyStack[histCursor] &&
    $('readscroll') &&
    !collapsed &&
    !$('reader').hidden
  )
    readerPositions[histCursor] = [tab, $('readscroll').scrollTop];
}
function remember() {
  if (pageHold || !W) return;
  if (view === 'sources') lastSourceScroll = $('sourcesview').scrollTop;
  saveReaderPlace();
  frames.set(frameId, {
    view,
    active,
    tab,
    collapsed,
    edition: editionKey(),
    filter: safeFilter(filter),
    sourcePage,
    sourceFilter,
    sourceForm,
    sourceQuery,
    sourceStatus,
    sourceLimit,
    sort,
    indexLimit,
    lastSourceScroll,
    sx: $('list').scrollTop,
    sy: $('readscroll')?.scrollTop || 0,
    camera: [camX, camY, zoom],
    route: [...pathNodes],
    guideIndex,
    stack: [...historyStack],
    positions: [...readerPositions],
    pos: histCursor,
  });
  if (frames.size > 180) frames.delete(frames.keys().next().value);
}
function programHash(push = false) {
  if (pageHold || !W) return;
  pagePush = pagePush || push;
  if (pagePending) return;
  pagePending = true;
  queueMicrotask(() => {
    pagePending = false;
    const old = frames.get(frameId);
    const go =
      pagePush &&
      old &&
      (view !== old.view ||
        editionKey() !== old.edition ||
        active !== old.active ||
        (view === 'sources' && sourcePage !== old.sourcePage));
    if (go) frameId = ++navSequence;
    pagePush = false;
    remember();
    try {
      const params = new URLSearchParams();
      if (active >= 0 && view !== 'sources') params.set('work', W[active].id);
      if (view !== 'map') params.set('view', view);
      if (!expanded) params.set('edition', 'readings');
      const hash = params.toString() ? '#' + params : '';
      history[go ? 'pushState' : 'replaceState'](
        { atlas: navSession, key: frameId },
        '',
        location.href.split('#')[0] + hash
      );
    } catch {}
  });
}
function onNavigate(e) {
  let f = e.state?.atlas === navSession && frames.get(e.state.key);
  if (!f) return;
  pageHold = true;
  try {
    frameId = e.state.key;
    if ($('modal').open) $('modal').close();
    closePop();
    hover = -1;
    $('tips').hidden = true;
    saveTabPlace();
    if (f.edition !== editionKey()) applyEdition(f.edition);
    ({
      active,
      tab,
      sort,
      sourcePage,
      sourceFilter,
      sourceForm,
      sourceQuery,
      sourceStatus,
      sourceLimit,
      lastSourceScroll,
      guideIndex,
    } = f);
    filter = safeFilter(f.filter);
    pathNodes = f.route.slice();
    historyStack = f.stack.slice();
    histCursor = f.pos;
    readerPositions = f.positions.slice();
    indexLimit = f.indexLimit;
    lastListFilter = JSON.stringify([editionKey(), filter, sort]);
    $('sort').value = sort;
    collapsed = mq.matches && f.collapsed;
    view = f.view;
    if (pathNodes.length && guideIndex === -1 && !linksGraph) constructGraph();
    lastFitted = JSON.stringify(filter);
    setView(view, false);
    renderReader();
    update();
    autoMove++;
    [camX, camY, zoom] = f.camera;
    redraw();
    if (view === 'index') $('list').scrollTop = f.sx;
    if (view === 'sources') $('sourcesview').scrollTop = lastSourceScroll;
    if ($('readscroll')) $('readscroll').scrollTop = f.sy;
    if (active >= 0 && !collapsed && view !== 'sources') focusReader();
  } finally {
    pageHold = false;
  }
}
for (let event of ['pointerdown', 'keydown', 'click'])
  document.addEventListener(
    event,
    () => {
      if (!pagePending) remember();
    },
    true
  );
window.addEventListener('popstate', onNavigate);
