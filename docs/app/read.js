function paragraph(text) {
  const match = text.match(
    /^\[(Atlas paraphrase|Paraphrase des Atlas|Paráfrasis del Atlas|Paraphrase de l’Atlas|Parafrasi dell’Atlante|Пересказ для атласа|图集编者转述|Parafraza redakcji|編集部による要約)\] (.*)$/u
  );
  return match
    ? '<p class="bridge"><small>' + safe(match[1]) + '</small>' + safe(match[2]) + '</p>'
    : '<p>' + safe(text) + '</p>';
}
function prose(s) {
  return (s || '')
    .split(/\n+/)
    .filter(Boolean)
    .map((p) => (p.startsWith('## ') ? '<h3>' + safe(p.slice(3)) + '</h3>' : paragraph(p)))
    .join('');
}
const ccLink = 'https://creativecommons.org/licenses/by-sa/4.0/';
function credit(url, rev, lang = 'en') {
  let h = url.replace(/#.*$/, '') + '?action=history',
    v = rev ? 'https://' + lang + '.wikipedia.org/w/index.php?oldid=' + encodeURIComponent(rev) : url;
  return (
    '<div class="citation">From ' +
    ext(v, language(lang) + ' Wikipedia') +
    ' · ' +
    ext(h, 'contributors') +
    ' · ' +
    ext(ccLink, 'CC BY-SA 4.0') +
    '. Section text reformatted. Reference markers, illustrations, tables and block quotations omitted. Editorial paraphrases are marked.</div>'
  );
}
const field = (n, s) => (s ? '<dt>' + safe(n) + '</dt><dd>' + s + '</dd>' : '');
const labelLine = (txt, cmd = '') =>
  '<div class="readlabel"><span class="cap">' +
  safe(txt) +
  '</span>' +
  (cmd ? action('wide:' + cmd, ico('expand') + ' Expand', 'quiet', 'Open the full reading view') : '') +
  '</div>';
const tags = (d) =>
  '<div class="tags">' +
  d.tags.map((t) => '<button data-tag="' + safe(t) + '">' + safe(t) + '</button>').join('') +
  '</div>';
const sourceLinks = (d) => d.sources.map(([l, u]) => ext(u, l, 'extlink')).join('');
function plotHTML(i) {
  const d = W[i],
    x = extra(i);
  let html = '<div class="lit">' + prose(d.plot) + '</div>' + (d.reference ? credit(d.uri, d.revision) : '');
  if (x.volumeAccount) {
    let p = x.volumeAccount;
    html =
      '<div class="lit">' +
      prose(p.text) +
      '</div>' +
      credit(p.source, p.revision) +
      '<details><summary>Also in the series article</summary>' +
      html +
      '</details>';
  }
  if (x.referencePlot)
    html +=
      '<details><summary>Additional English plot · Wikipedia</summary><div class="lit">' +
      prose(x.referencePlot) +
      '</div>' +
      credit(d.uri, d.revision) +
      '</details>';
  if (x.setting)
    html +=
      '<details><summary>Setting and background</summary>' +
      prose(x.setting) +
      credit(d.uri, d.revision) +
      '</details>';
  if (x.otherPlots)
    for (let p of x.otherPlots)
      html +=
        '<details><summary>' +
        safe(language(p.lang)) +
        ' plot · Wikipedia</summary><div lang="' +
        p.lang +
        '" class="lit">' +
        prose(p.text) +
        '</div>' +
        credit(p.source, p.revision, p.lang) +
        '</details>';
  return html;
}
function relation(i, why) {
  let d = W[i];
  return (
    '<button class="relation" data-work="' +
    i +
    '" style="--hue:' +
    C[d.cluster][1] +
    '">' +
    dot(d) +
    '<span><strong>' +
    safe(d.title) +
    '</strong><span class="minor">' +
    safe(d.author) +
    ' · ' +
    d.year +
    '</span>' +
    (why ? '<em>' + why.map(safe).join(' · ') + '</em>' : '') +
    '</span>' +
    ico('next') +
    '</button>'
  );
}
function linkedList(d, key) {
  return d[key] ? d[key].map(([t, id]) => ext('https://www.wikidata.org/wiki/' + id, t)).join(', ') : '';
}
function extraSections(d, x, labels) {
  return Object.entries(labels)
    .filter(([k, t]) => x[k])
    .map(
      ([k, t]) =>
        '<details><summary>' + t + '</summary>' + prose(x[k]) + credit(d.uri, d.revision) + '</details>'
    )
    .join('');
}
function connections(i, d, x) {
  let rows = d.near.map(([j, why]) => relation(j, why)).join('');
  let s = pathHTML() + action('newPath', ico('constellation') + ' Find a reading path', 'tag pathBtn');
  if (d.chronicle || d.influence || d.basedOn || d.influencedBy || d.derivatives || x.impact) {
    s += labelLine('Influences & later works') + prose(d.influence);
    if (d.chronicle)
      s += d.chronicle
        .map((v) => {
          let j = idIndex.get(v.work),
            head = v.kind === 'in' ? 'Earlier source' : v.kind === 'out' ? 'Later work' : 'Context';
          return (
            '<div class="historyItem"><div class="cap">' +
            head +
            '</div>' +
            (j !== undefined ? relation(j) : '') +
            prose(v.text) +
            ext(v.source, 'Source · Wikipedia', 'minor') +
            '</div>'
          );
        })
        .join('');
    let f =
      field('Based on', linkedList(d, 'basedOn')) +
      field('Influenced by', linkedList(d, 'influencedBy')) +
      field('Derived works', linkedList(d, 'derivatives'));
    if (f) s += '<dl>' + f + '</dl>';
    s += extraSections(d, x, { impact: 'Influence and legacy · Wikipedia' });
  }
  const sequence = d.seriesName || d.series;
  const matches = sequence
    ? W.map((r, j) => [r, j])
        .filter(([r, j]) => j !== i && inEdition(j) && (r.seriesName || r.series) === sequence)
        .sort((a, b) => a[0].year - b[0].year)
    : [];
  if (d.across?.length)
    s +=
      '<details id="across"><summary>Across languages</summary>' +
      d.across.map(([j, why]) => relation(j, why.concat(language(W[j].lang)))).join('') +
      '</details>';
  if (matches.length)
    s +=
      '<details><summary>' +
      safe(sequence) +
      ' · ' +
      matches.length +
      ' more</summary>' +
      matches.map(([r, j]) => relation(j)).join('') +
      '</details>';
  if (d.collection) s += collectionList(i, d);
  s +=
    '<h2>Nearby works</h2><p class="minor">These are reading suggestions. Shared motifs, plots and critical comparisons explain the connections. Historical influence is identified separately.</p>' +
    rows;
  return s;
}
function collectionList(i, d) {
  let set = W.map((r, j) => [r, j])
    .filter(([r, j]) => inEdition(j) && r.collection === d.collection && j !== i)
    .sort((a, b) => a[0].year - b[0].year);
  return set.length
    ? '<details><summary>Also in ' +
        safe(d.collection) +
        '</summary>' +
        set.map(([r, j]) => relation(j)).join('') +
        '</details>'
    : '';
}
function awardText(a) {
  if (a.award[0] === 'Clarkesworld') return 'Clarkesworld · ' + a.issue;
  return (
    a.award[0] +
    ' ' +
    a.award[1] +
    ' · ' +
    a.form +
    ' · ' +
    (a.award[2] ? 'Winner' : 'Finalist') +
    (a.ceremony ? ' (ceremony ' + a.ceremony + ')' : '') +
    (a.members ? ' · ' + a.scope + ' nomination for ' + a.title : '')
  );
}
function bibLinks(v, compact = false) {
  let links = [
    ext(v.catalogue, (compact ? '' : (v.label || 'Free Speculative Fiction Online') + ' · ') + v.issue),
  ];
  if (v.isfdb) links.push(ext(v.isfdb, 'ISFDB'));
  for (const [n, u] of v.reviews || []) links.push(ext(u, n + ' review'));
  return links.join(' · ');
}
function detailsHTML(i, d, x) {
  const rows = [
    ['Original title', original(d)],
    ['Author name', d.nativeByline],
    ['Written', d.written],
    ['Published', String(d.year)],
    ['Language', language(d.lang)],
    ['Form', d.form],
    ['Series', d.series],
    ['Collection', d.collection],
    ['Publication', d.publishedin],
    ['Publisher', d.publisher],
    ['Country', d.publicationplace || d.country],
    ['Genre', d.genre],
    ['Translation', d.translation],
    ['Illustrations', d.illustrator],
    ['Cover', d.coverartist],
    ['Length', d.lengthLabel],
    ['Page count', d.pages],
    ['ISBN', d.isbn],
    ['OCLC', d.oclc],
  ];
  let s =
    labelLine('Publication record') +
    '<dl>' +
    rows.map(([l, v]) => field(l, safe(v))).join('') +
    field('Subjects', linkedList(d, 'subjects')) +
    field('Setting', linkedList(d, 'locations')) +
    '</dl>';
  if (d.pages || d.isbn || d.publisher)
    s +=
      '<div class="minor">Edition details can refer to a later book edition. The year on the map can reflect earlier serialization.</div>';
  if (d.note) s += '<div class="disclosure">' + safe(d.note) + '</div>';
  let rec = bucket(i);
  if (rec.length)
    s +=
      '<h2>Awards & magazines</h2>' +
      rec
        .map(
          (a) =>
            ext(a.annual || a.source, awardText(a), 'extlink') +
            (a.annual
              ? '<p class="minor ballot-event">' +
                (a.event ? safe(a.event) + ' · ' : '') +
                ext(a.source, 'Category history') +
                '</p>'
              : '')
        )
        .join('');
  let bib = rec.find((a) => a.bibliography)?.bibliography;
  if (bib) s += '<div class="inlinecard"><strong>Publication & reviews</strong>' + bibLinks(bib) + '</div>';
  if (d.circulation)
    s +=
      '<div class="inlinecard"><strong>' +
      safe(d.circulation[0]) +
      '</strong>' +
      safe(d.circulation[1]) +
      '<br>' +
      (d.revision
        ? ext('https://en.wikipedia.org/w/index.php?oldid=' + d.revision, 'Source · Wikipedia revision')
        : ext(d.sources.at(-1)[1], d.sources.at(-1)[0])) +
      '</div>';
  if (d.editions)
    s +=
      '<h2>Read the work online</h2><div class="minor">Project Gutenberg editions. These links need an internet connection.</div>' +
      d.editions
        .map((e) =>
          ext('https://www.gutenberg.org/ebooks/' + e.code, language(e.lang) + ' · ' + e.title, 'extlink')
        )
        .join('');
  if (d.library) {
    let l = d.library;
    const n = l.ratings_count || 0;
    s +=
      '<div class="inlinecard"><strong>' +
      ext('https://openlibrary.org' + l.key, 'Open Library') +
      '</strong>' +
      (n
        ? Number(l.ratings_average).toFixed(2) +
          ' / 5 across ' +
          fmt(n) +
          ' reader rating' +
          (n === 1 ? '' : 's') +
          '<br>'
        : '') +
      (l.edition_count
        ? fmt(l.edition_count) + ' catalogued edition' + (l.edition_count === 1 ? '' : 's')
        : '') +
      (l.language?.length ? ' · ' + l.language.length + ' language codes' : '') +
      '<br><span class="minor">Offline snapshot. Edition counts do not measure copies printed or sold.</span></div>';
  }
  if (d.facts) s += '<h2>Publication & reach</h2>' + prose(d.facts);
  if (d.adaptations || x.adapt) s += '<h2>Adaptations</h2>' + prose(d.adaptations);
  s += extraSections(d, x, {
    adapt: 'Adaptation history · Wikipedia',
    reviews: 'Critical reception · Wikipedia',
    pub: 'Publication and translation notes · Wikipedia',
  });
  s += '<h2>Sources</h2>' + sourceLinks(d);
  if (d.qc || (d.collection && ['Ted Chiang', 'Greg Egan'].includes(d.author)))
    s += ext(QURL, 'Q. Chu · Science fiction recommendations', 'extlink');
  if (d.writerQ)
    s += ext('https://www.wikidata.org/wiki/' + d.writerQ, 'Author · Wikidata ' + d.writerQ, 'extlink');
  if (d.qid) s += ext('https://www.wikidata.org/wiki/' + d.qid, 'Wikidata · ' + d.qid, 'extlink');
  if (d.wikis && Object.keys(d.wikis).length > 1)
    s +=
      '<details><summary>Wikipedia in other languages</summary>' +
      Object.entries(d.wikis)
        .filter(([c, t]) => c !== 'en' && /^[a-z-]{2,14}$/.test(c))
        .map(([c, t]) => ext(wiki(t, c), language(c) + ' · ' + t, 'extlink'))
        .join('') +
      '</details>';
  s +=
    '<button class="quiet" data-author="' +
    safe(d.author) +
    '">More by ' +
    safe(d.author) +
    ' ' +
    ico('arrow') +
    '</button>';
  return s;
}
function overview(i, d, x, wide = false) {
  let s = labelLine(
    d.essay ? 'A close reading' : x.analysis ? 'Themes · Wikipedia' : 'Plot',
    wide ? '' : 'overview'
  );
  if (!d.essay)
    s +=
      '<p class="minor">Expanded map · This entry has a reference account. Find related works under Connections.</p>';
  if (d.essay) s += '<div class="lit">' + prose(d.essay) + '</div>';
  else if (x.analysis) s += '<div class="lit">' + prose(x.analysis) + '</div>' + credit(d.uri, d.revision);
  else s += '<div class="lit">' + prose(d.plot) + '</div>' + (d.reference ? credit(d.uri, d.revision) : '');
  if (wide) return s;
  s += tags(d);
  s += relatedTours(i);
  if (d.qc)
    s +=
      '<div class="inlinecard"><strong>Q. Chu’s recommendations</strong>' +
      (d.qc <= 2
        ? 'Chu pairs the two Stapledon books and suggests reading <i>Last and First Men</i> first.'
        : 'This work is named individually in Chu’s reading list.') +
      '<br>' +
      action('chu', 'Explore the list ' + ico('arrow')) +
      '</div>';
  if (d.essay) s += extraSections(d, x, { analysis: 'More on the themes · Wikipedia' });
  if (d.influence) s += '<h2>Influence</h2>' + prose(d.influence);
  s +=
    '<h2>Read alongside</h2>' +
    d.near
      .slice(0, 3)
      .map(([j, why]) => relation(j, why))
      .join('') +
    action('tab:near', 'All connections ' + ico('arrow'), 'quiet');
  return s;
}
function wideRead(kind) {
  if (active < 0) return;
  let d = W[active];
  modal(
    '<div id="longread" style="--tone:' +
      C[d.cluster][1] +
      '"><span class="cap">' +
      safe(C[d.cluster][0]) +
      '</span><h1>' +
      safe(d.title) +
      '</h1><p class="muted">' +
      safe(d.author) +
      ' · ' +
      d.year +
      '</p><br>' +
      (kind === 'plot'
        ? labelLine('Plot · spoilers') + plotHTML(active)
        : overview(active, d, extra(active), true)) +
      '</div>'
  );
  highlightArticle($('longread').querySelector('.lit'));
}

function modal(markup) {
  const el = $('modal');
  $('dialogBody').innerHTML = action('dismiss', ico('close'), 'circle', 'Close dialog') + markup;
  el.setAttribute(
    'aria-label',
    $('dialogBody').querySelector('h1,h2')?.textContent || 'Science Fiction Atlas'
  );
  if (!el.open) el.showModal();
  else el.querySelector('button')?.focus({ preventScroll: true });
  el.scrollTop = 0;
}
function bodyHTML(i, section) {
  const d = W[i],
    x = extra(i);
  if (section === 'journal') return journalHTML(i);
  if (section === 'plot') return labelLine('Plot · spoilers', 'plot') + plotHTML(i);
  if (section === 'near') return connections(i, d, x);
  if (section === 'record') return detailsHTML(i, d, x);
  return overview(i, d, x);
}
function renderTab(t, move = true) {
  const sc = $('readscroll');
  if (active < 0 || !sc || !Object.hasOwn(sections, t)) return;
  const i = active,
    current = ensureTab(i);
  const previous = sc.dataset.section;
  if (previous && previous !== t) saveTabPlace();
  tab = t;
  current.section = t;
  sc.dataset.section = t;
  $$('#tabs button').forEach((b) => {
    const on = b.dataset.do === 'tab:' + tab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  });
  const scroll =
    previous === t
      ? sc.scrollTop
      : (current.pos[t] ?? (move ? Math.min(sc.querySelector('.start').offsetHeight, sc.scrollTop) : 0));
  const waiting = t !== 'journal' && !W[i].plot;
  const quick = waiting && t === 'overview' && W[i].essay;
  const display = () => {
    $('article').innerHTML = bodyHTML(i, t);
    setupFind();
    if (t === 'journal') bindJournal(i);
  };
  if (!waiting || quick) display();
  else $('article').innerHTML = '<div class="waiting minor" role="status">Opening this work…</div>';
  sc.scrollTop = scroll;
  if (waiting) {
    Catalogue.loadVolume(W[i].volume)
      .then(() => {
        if (sc !== $('readscroll') || active !== i || tab !== t) return;
        if (quick && !extra(i).analysis) return;
        const y = quick ? sc.scrollTop : scroll;
        display();
        sc.scrollTop = y;
      })
      .catch(() => {
        if (sc !== $('readscroll') || active !== i || tab !== t) return;
        if (!quick) $('article').innerHTML = '';
        $('article').insertAdjacentHTML(
          'beforeend',
          '<div class="waiting minor">The rest of this entry is unavailable. Reconnect and ' +
            action('retryEntry', 'try again', 'quiet') +
            '.</div>'
        );
      });
  }
  persistTabs();
}
function coverReader() {
  $('workspace').inert =
    !$('reader').hidden &&
    !collapsed &&
    (window.matchMedia('(max-width:600px)').matches || $('reader').classList.contains('maximized'));
}
function renderReader() {
  const panel = $('reader');
  panel.hidden = active < 0 || view === 'sources';
  panel.classList.toggle('collapsed', mq.matches && collapsed);
  if (panel.hidden) {
    panel.innerHTML = '';
    renderTabCount();
    coverReader();
    return;
  }
  const d = W[active],
    c = C[d.cluster];
  ensureTab(active);
  panel.style.setProperty('--tone', c[1]);
  layoutReader();
  const b = (cmd, icon, title, attr = '') =>
    '<button data-do="' +
    cmd +
    '" aria-label="' +
    title +
    '" title="' +
    title +
    '" ' +
    attr +
    '>' +
    ico(icon) +
    '</button>';
  const float = readerMode === 'float',
    big = readerMode === 'wide';
  panel.innerHTML =
    '<div id="resizer" role="separator" aria-orientation="vertical" aria-label="Resize reader" tabindex="0"></div>' +
    '<div id="stripSlot"></div><div id="art"><canvas id="artwork" aria-hidden="true"></canvas>' +
    '<div id="artbuttons">' +
    b('prev', 'back', 'Previous work', histCursor < 1 ? 'disabled' : '') +
    b('next', 'next', 'Next work', histCursor >= historyStack.length - 1 ? 'disabled' : '') +
    b('readerOptions', 'ellipsis', 'Reading options and share', 'class="push"') +
    b('assign', 'folder', 'Choose folders (Shift+B)') +
    b('save', 'bookmark', 'Bookmark this work', 'id="keep"') +
    (!mq.matches
      ? (big ? '' : b('float', float ? 'dock' : 'floating', float ? 'Dock reader' : 'Float reader')) +
        b('fullscreen', big ? 'shrink' : 'expand', big ? 'Restore reader (F)' : 'Expand reader (F)')
      : '') +
    b('close', 'close', 'Hide reader (Esc)') +
    '</div></div>' +
    '<div id="readscroll" class="scroller" data-i="' +
    active +
    '"><div class="start">' +
    '<button id="outside" data-do="locate" hidden>Outside filters · Show on map ' +
    ico('arrow') +
    '</button>' +
    '<button data-theme="' +
    d.cluster +
    '" class="cap category">' +
    dot(d) +
    safe(c[0]) +
    '</button>' +
    '<h1 tabindex="-1" class="' +
    (d.title.length > 29 ? 'long' : '') +
    '">' +
    safe(d.title) +
    '</h1>' +
    (original(d) ? '<div class="original" lang="' + safe(d.lang) + '">' + safe(d.original) + '</div>' : '') +
    '<button class="byline" data-author="' +
    safe(d.author) +
    '">' +
    safe(d.author) +
    '</button>' +
    '<div class="facts"><span>' +
    d.year +
    '</span><span>' +
    safe(language(d.lang)) +
    '</span><span>' +
    safe(d.form) +
    '</span></div></div>' +
    '<div id="tabs" role="group" aria-label="Work sections">' +
    Object.entries(sections)
      .map(([key, name]) => action('tab:' + key, name))
      .join('') +
    '</div>' +
    '<article id="article"></article></div>';
  drawStrip();
  refreshOutside();
  const sc = $('readscroll'),
    h = sc.querySelector('h1');
  const up = document.createElement('button');
  up.id = 'runningTitle';
  up.hidden = true;
  up.title = 'Return to beginning';
  up.setAttribute('aria-label', 'Return to beginning of ' + d.title);
  up.innerHTML =
    '<strong>' + safe(d.title) + '</strong><small>' + safe(d.author) + ' · ' + d.year + '</small>';
  $('art').appendChild(up);
  up.onclick = () => {
    sc.scrollTop = 0;
    focusReader();
  };
  sc.onscroll = () => {
    up.hidden = collapsed || h.getBoundingClientRect().bottom > sc.getBoundingClientRect().top + 2;
    clearTimeout(tabTimer);
    tabTimer = setTimeout(saveTabPlace, 140);
  };
  if (!collapsed) {
    renderTab(tab, false);
    bindResizer();
    // Skip expensive art for a work the reader has already navigated past.
    requestAnimationFrame(() => {
      if ($('readscroll') === sc) drawArt(d);
    });
  }
  saveState();
}
function readerOptions() {
  if (active < 0) return;
  modal(
    '<div id="readerOptions">' +
      heading('Reading options', W[active].title) +
      '<div class="menuList">' +
      action('share', ico('link') + ' Copy work link') +
      action('locate', ico('constellation') + ' Show on map') +
      action('assign', ico('folder') + ' Choose folders') +
      action('journal', ico('note') + ' Reviews & notes') +
      action(
        'markRead',
        ico('check') +
          (entryFor(active).status?.state === 'finished' ? ' Remove finished status' : ' Mark as finished')
      ) +
      action('mapOptions', ico('label') + ' Map & reading settings') +
      action('tabs', ico('windows') + ' Manage tabs') +
      action('closeCurrent', ico('close') + ' Close this tab') +
      '</div></div>'
  );
}
