'use strict';

function help() {
  const keys = [
    ['/', 'Focus search'],
    ['M', 'Switch between map and index'],
    ['I', 'Open filters'],
    ['J / K', 'Next or previous match'],
    ['Arrows', 'Move between stars when the map is focused'],
    ['Enter', 'Open the selected star or search result'],
    ['+ / − / 0', 'Zoom in, out or fit the map'],
    ['L', 'Toggle map labels'],
    ['.', 'Open a random match'],
    ['Shift + click', 'Open in a background tab. Middle-click also works.'],
    ['G', 'Toggle background tabs'],
    ['T', 'Manage open tabs'],
    ['[ / ]', 'Previous or next tab'],
    ['X / Shift + X', 'Close or reopen a tab'],
    ['1 – 5', 'Overview, plot, connections, details or journal'],
    ['B / Shift + B', 'Bookmark or choose folders'],
    ['R', 'Toggle finished status'],
    ['N', 'Edit notes'],
    ['Space', 'Select an index row. Shift-click checkboxes to select a range.'],
    ['F', 'Expand or restore the desktop reader'],
    ['Esc', 'Dismiss, restore or hide the reader'],
    ['?', 'Show this guide'],
  ];
  modal(
    '<div class="help">' +
      heading('Using the atlas', 'Keyboard shortcuts') +
      '<p>Drag to pan. Scroll or pinch to zoom. A star represents one work, and a ring marks the current one. Select a theme label to zoom into it. Connections show suggestions and sourced influences. Plots can reveal endings.</p>' +
      '<div class="keys">' +
      keys.map(([k, text]) => '<div><kbd>' + k + '</kbd><span>' + text + '</span></div>').join('') +
      '</div>' +
      '<p>Filters apply to the map and index. The timeline compresses years before 1840. The source records have their own search.</p>' +
      action('methods', 'How the map was built ' + ico('arrow'), 'quiet') +
      '</div>'
  );
}
function changeView(v) {
  saveTabPlace();
  leaveWide();
  if (v === 'map' && mq.matches) collapsed = true;
  if (v === 'map' && view !== 'map') lastFitted = '';
  const fromRecords = v === 'sources' && view !== 'sources' && sourcePage === 'archive';
  if (v === 'sources' && !fromRecords) sourcePage = 'guide';
  setView(v);
  if (fromRecords) $('sourcesview').scrollTop = lastSourceScroll;
}
function command(str) {
  const [c, v] = str.split(':');
  const dismiss = () => $('modal').close();
  if (['share', 'locate', 'journal', 'markRead', 'closeCurrent', 'openTab', 'reopen'].includes(c)) dismiss();
  switch (c) {
    case 'editions':
      return editions();
    case 'edition':
      return chooseEdition(v);
    case 'tours':
      return tourChooser();
    case 'previewTour':
      return tourDetail(+v);
    case 'tour':
      return showTour(v);
    case 'saveTour':
      return saveTour(+v);
    case 'newPath':
      return newRoute();
    case 'clearPath':
      return clearPath();
    case 'prev':
      return moveHistory(-1);
    case 'next':
      return moveHistory(1);
    case 'tab':
      return renderTab(v);
    case 'wide':
      return wideRead(v);
    case 'close':
      return hideReader();
    case 'dismiss':
      return dismiss();
    case 'save':
      return toggleSave();
    case 'random': {
      const options = selection.filter((i) => i !== active);
      if (selection.length) selectWork(options[Math.floor(Math.random() * options.length)] ?? selection[0]);
      return;
    }
    case 'help':
      return help();
    case 'in':
    case 'out':
      return zoomTo(zoom * (c === 'in' ? 1.45 : 1 / 1.45));
    case 'fit':
      return fitRoute();
    case 'clear':
      return resetFilters();
    case 'apply':
      return applyDraft();
    case 'chu':
    case 'methods':
    case 'source':
      dismiss();
      sourcePage = c === 'source' ? v : c;
      return setView('sources');
    case 'archive':
      return openArchive(v);
    case 'group':
      return openSet(+v);
    case 'moreSource':
      sourceLimit += 120;
      return archiveRows();
    case 'moreIndex':
      indexLimit += 160;
      return renderList();
    case 'filterChu':
      filter = initialFilter();
      filter.qc = true;
      active = DEFAULT;
      tab = 'overview';
      collapsed = mq.matches;
      setView('map');
      return fitRoute();
    case 'searchAll':
      return applySearch($('query').value);
    case 'searchMine':
      return applySearch($('query').value, 'mine');
    case 'everywhere':
      applyEdition('expanded');
      filter = initialFilter();
      return applySearch($('query').value);
    case 'searchInside':
      return searchWithin($('query').value);
    case 'nextHit':
      return jumpToHit(1);
    case 'prevHit':
      return jumpToHit(-1);
    case 'searchArchive':
      openArchive('', $('query').value.trim());
      $('query').value = '';
      return;
    case 'years':
      return applyFilter({ ...filter, from: MIN, to: MAX });
    case 'tabs':
      return tabMenu();
    case 'openTab':
      return selectWork(+v);
    case 'closeTab':
      return closeBook(+v);
    case 'closeCurrent':
      return closeBook();
    case 'menuClose':
      return closeBook(+v, true);
    case 'reopen':
      return reopenBook();
    case 'clearTabs':
      return clearBooks();
    case 'gather':
      return assignFolders(openBooks.map((t) => t.i));
    case 'background':
      return toggleBackground();
    case 'mapOptions':
      return mapOptions();
    case 'larger':
      return setReaderFont(1);
    case 'smaller':
      return setReaderFont(-1);
    case 'resetPosition':
      return resetPosition();
    case 'share':
      return copyLink();
    case 'locate':
      return locateCurrent();
    case 'retryEntry':
      return renderTab(tab, false);
    case 'readerOptions':
      return readerOptions();
    case 'float':
      return changeReaderMode(readerMode === 'float' ? 'dock' : 'float');
    case 'fullscreen':
      return changeReaderMode('wide');
    case 'filters':
      return openFacet();
    case 'pick':
      return showFilterPage(v);
    case 'dates':
      [draft.from, draft.to] = v.split('-').map(Number);
      return showFilterPage('more');
    case 'moreChoices':
      optionLimit += 120;
      return drawChoices();
    case 'resetDraft':
      draft = initialFilter();
      return showFilterPage(panelKey);
    case 'saveDraft':
      return applyDraft(true);
    case 'saveSearch':
      return saveSearch();
    case 'openPreset':
      return openPreset(v);
    case 'library':
      return showLibrary();
    case 'libraryFilter':
      return openLibraryFilter(v);
    case 'newFolder':
      return renameItem('folder');
    case 'renamefolder':
      return renameItem('folder', v);
    case 'renamepreset':
      return renameItem('preset', v);
    case 'removefolder':
      return removeItem('folder', v);
    case 'removepreset':
      return removeItem('preset', v);
    case 'openFolder':
      return openLibraryFilter('folder', v);
    case 'journal':
      return openJournal();
    case 'markRead':
      return markRead();
    case 'rate':
      return setRating(+v);
    case 'assign':
      return assignFolders([active]);
    case 'assignOne':
      return assignFolders([+v]);
    case 'assignBulk':
      return assignFolders([...checked]);
    case 'bulkTabs':
      addBehind([...checked]);
      return selectRows([...checked], false);
    case 'bulkStatus':
      return bulkStatus();
    case 'selectMatches':
      return selectRows(ordered, true);
    case 'uncheck':
      return selectRows([...checked], false);
    case 'bookmark':
      return toggleSave(+v);
    case 'sync':
      return showSync();
    case 'connect':
      return connectDrive();
    case 'disconnect':
      return disconnectDrive();
    case 'syncNow':
      return syncDrive();
    case 'eraseDrive':
      return eraseDrive();
    case 'localConflict':
      return reviewLocalConflicts();
    case 'export':
      return downloadList();
    case 'exportJournal':
      return exportJournal();
    case 'downloadReader':
      return ReaderDownload.prepare();
    case 'exportLibrary':
      return exportLibrary();
    case 'import':
      return importLibrary();
  }
}
function handleClick(e) {
  const b = e.target.closest('button');
  if (!e.target.closest('#searchbar')) closePop();
  if (e.target.closest('#reader.collapsed') && b?.dataset.do !== 'close') {
    collapsed = false;
    renderReader();
    focusReader();
    return;
  }
  if (e.target.matches('[data-select]')) {
    selectRow(+e.target.dataset.select, e.target.checked, e.shiftKey);
    return;
  }
  if (!b || b.disabled) return;
  const t = b.dataset;
  if (b.id === 'home') home();
  else if (b.id === 'reset') resetFilters();
  else if (b.id === 'storageWarning' && localConflict) reviewLocalConflicts();
  else if (b.id === 'resetYears') command('years');
  else if (t.do) command(t.do);
  else if (t.view) changeView(t.view);
  else if ('dest' in t) makePath(+t.dest);
  else if ('via' in t) {
    selectWork(+t.via);
    renderTab('near');
  } else if ('work' in t) {
    if ($('modal').open) $('modal').close();
    if (!e.shiftKey) {
      $('query').value = '';
      closePop();
    }
    openFromAtlas(+t.work, e);
  } else if (t.facet) openFacet(t.facet);
  else if (t.tag) viewMatches('tag', t.tag);
  else if (t.author) viewMatches('author', t.author);
  else if (t.theme) {
    const f = initialFilter();
    f.cluster = [t.theme];
    saveTabPlace();
    leaveWide();
    if (mq.matches) collapsed = true;
    applyFilter(f, 'map');
    slideTo(...C[t.theme].slice(2, 4), 2.24);
  } else if (t.drop) removeFilter(t);
  else if ('exclude' in t) changeChoice(t.exclude, true);
}
function keydown(e) {
  if (e.isComposing || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  if ($('modal').open) {
    if (e.key === 'Enter' && e.target.closest('#refine input') && !e.target.matches('[type=checkbox]')) {
      e.preventDefault();
      applyDraft();
    }
    return;
  }
  const target = e.target;
  if (e.key === 'Escape') {
    if (!$('suggest').hidden || target === $('query')) {
      e.preventDefault();
      closePop();
      $('query').blur();
    } else if (target.matches('input,select,textarea')) target.blur();
    else if (view !== 'sources' && active >= 0) {
      if (readerMode === 'wide') changeReaderMode('wide');
      else hideReader();
    }
    return;
  }
  if (target.matches('input,select,textarea') || target.isContentEditable) return;
  const key = e.key.toLowerCase();
  if (key === '/') {
    e.preventDefault();
    $('query').focus();
    $('query').select();
    return;
  }
  if (key === '?') {
    e.preventDefault();
    help();
    return;
  }
  if (key === 'm') {
    changeView(view === 'map' ? 'index' : 'map');
    return;
  }
  if (key === 't') {
    tabMenu();
    return;
  }
  if (key === 'g') {
    toggleBackground();
    return;
  }
  if (key === '[' || key === ']') {
    switchBook(key === '[' ? -1 : 1);
    return;
  }
  if (key === 'x' && e.shiftKey) {
    reopenBook();
    return;
  }
  if (view === 'sources') return;
  if (key === 'i') {
    openFacet();
    return;
  }
  if (key === 'l' && view === 'map') {
    toggleLabels();
    return;
  }
  if (key === '.') {
    command('random');
    return;
  }
  if (key === 'j' || key === 'k') {
    e.preventDefault();
    moveResult(key === 'j' ? 1 : -1);
    return;
  }
  const row = target.closest('.listrow');
  const i = row ? +row.dataset.work : target === cvs && hover >= 0 ? hover : active;
  if (i >= 0) {
    if (key === 'b') {
      if (!e.repeat) e.shiftKey ? assignFolders([i]) : toggleSave(i);
      return;
    }
    if (key === 'r') {
      if (!e.repeat) markRead(i);
      return;
    }
    if (key === 'n') {
      e.preventDefault();
      openJournal(i, 'myNote');
      return;
    }
    if (key === ' ' && view === 'index' && (row || !target.closest('button,a')) && showing.has(i)) {
      e.preventDefault();
      selectRow(i, !checked.has(i), e.shiftKey);
      return;
    }
  }
  if (active >= 0) {
    if (key === 'x' && !e.repeat) {
      closeBook();
      return;
    }
    if (key === 'f' && !mq.matches) {
      changeReaderMode('wide');
      return;
    }
    if (/^[1-5]$/.test(key)) {
      if (collapsed) {
        collapsed = false;
        renderReader();
      }
      renderTab(Object.keys(sections)[+key - 1]);
      return;
    }
  }
  if (view === 'index' && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    moveResult(e.key === 'ArrowDown' ? 1 : -1);
  }
  if (view !== 'map') return;
  if (key === '+' || key === '=') command('in');
  if (key === '-') command('out');
  if (key === '0') command('fit');
  if (target === cvs) {
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      moveArrow(e.key);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (hover >= 0 || active >= 0) openFromAtlas(hover >= 0 ? hover : active, e);
    }
  }
}

function bindEvents() {
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', keydown);
  document.addEventListener('mousedown', (e) => {
    if (e.button === 1 && e.target.closest('[data-work],.bookTab')) e.preventDefault();
  });
  document.addEventListener('auxclick', (e) => {
    const b = e.target.closest('[data-work],[data-do^="openTab:"]');
    if (e.button !== 1 || !b) return;
    e.preventDefault();
    if (b.dataset.work !== undefined) addBehind([+b.dataset.work]);
    else closeBook(+b.dataset.do.split(':')[1], !!b.closest('#tabsMenu'));
  });
  $('sort').onchange = (e) => {
    sort = e.target.value;
    indexLimit = 120;
    $('list').scrollTop = 0;
    renderList();
  };
  $('modal').addEventListener('click', (e) => {
    if (e.target === $('modal')) $('modal').close();
  });
  $('query').oninput = search;
  $('query').onfocus = () => {
    closePop();
    search();
  };
  $('query').onkeydown = (e) => {
    const list = $$('button', $('suggest'));
    if (!list.length || $('suggest').hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      searchPos = clamp(searchPos + (e.key === 'ArrowDown' ? 1 : -1), 0, list.length - 1);
      list.forEach((el, i) => el.classList.toggle('kbd', i === searchPos));
      list[searchPos].scrollIntoView({ block: 'nearest' });
      announce(list[searchPos].innerText);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      selectedSearch(e.shiftKey);
    }
  };
  window.addEventListener('hashchange', () => {
    if (history.state?.atlas === navSession) return;
    const params = new URLSearchParams(location.hash.slice(1)),
      i = idIndex.get(params.get('work'));
    if (i !== undefined) {
      if (params.get('edition') === 'readings' && W[i].essay && expanded) {
        applyEdition('readings');
        update();
      }
      selectWork(i);
    }
  });
  function fitPrompt() {
    const w = $('query').clientWidth;
    $('query').placeholder =
      w > 210 ? 'Search titles, authors, themes…' : w > 138 ? 'Titles, authors…' : 'Search…';
  }
  fitPrompt();
  new ResizeObserver(fitPrompt).observe($('query'));
  window.addEventListener('resize', () => {
    if (!mq.matches && $('reader').offsetWidth > window.innerWidth * 0.62 && readerMode === 'dock')
      setReaderWidth(window.innerWidth * 0.62);
    layoutReader();
  });
  const observes = new ResizeObserver(() => {
    if (view === 'map') {
      redraw();
      drawHist();
    }
  });
  observes.observe($('sky'));
  observes.observe($('hist'));
  mq.addEventListener('change', () => {
    saveTabPlace();
    collapsed = mq.matches;
    readerMode = 'dock';
    renderReader();
    redraw();
  });
  window.addEventListener('pagehide', saveTabPlace);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveTabPlace();
  });
}
async function boot() {
  icons();
  try {
    initData(await Catalogue.start());
    await initStorage();
    restoreTabs();
    setHist();
    const params = new URLSearchParams(location.hash.slice(1));
    const work = idIndex.get(params.get('work'));
    applyEdition(
      params.get('edition') || (work !== undefined ? 'expanded' : readSetting('edition', 'expanded'))
    );
    if (work !== undefined && !inEdition(work)) applyEdition('expanded');
    const target = params.get('view');
    view = ['index', 'sources'].includes(target) ? target : 'map';
    active = work ?? (view === 'map' ? DEFAULT : -1);
    if (active >= 0) {
      tab = ensureTab(active).section;
      historyStack = [active];
    } else histCursor = -1;
    collapsed = mq.matches && work === undefined;
    bindEvents();
    setView(view, false);
    renderReader();
    update();
    programHash();
    document.fonts.ready.then(() => {
      redraw();
      drawHist();
    });
    $('splash').hidden = true;
    prepareOffline();
  } catch (err) {
    console.error(err);
    $('progress').hidden = true;
    $('retry').hidden = false;
    $('progressText').textContent =
      location.protocol === 'file:' && !Catalogue.standalone
        ? 'Serve the docs folder with a local HTTP server or open the standalone HTML file.'
        : 'The atlas could not load. Check your connection and try again.';
    $('retry').onclick = () => location.reload();
  }
}
boot();
