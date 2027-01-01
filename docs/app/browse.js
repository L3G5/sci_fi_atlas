const QURL = 'https://qchu.substack.com/p/science-fiction-recommendations';
const unique = (items) =>
  [...new Set(items.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
function options(values, value, label = '') {
  return (
    (label ? '<option value="">' + safe(label) + '</option>' : '') +
    values
      .map(
        (x) =>
          '<option value="' + safe(x) + '" ' + (value === x ? 'selected' : '') + '>' + safe(x) + '</option>'
      )
      .join('')
  );
}
function openArchive(s = '', q = '') {
  sourceFilter = s;
  sourceQuery = q;
  sourceForm = '';
  sourceStatus = '';
  sourceLimit = 80;
  sourcePage = 'archive';
  setView('sources');
}
function openSet(k) {
  let a = A[k];
  if (!a?.members) return;
  modal(
    '<div class="help"><div class="cap">' +
      safe(a.award[0]) +
      ' · ' +
      a.award[1] +
      ' · ' +
      safe(a.form) +
      '</div><h2>' +
      safe(a.title) +
      '</h2><p>The ballot names the whole ' +
      a.scope +
      '. Select an individual work to read its entry.</p>' +
      a.members.map((id) => relation(idIndex.get(id))).join('') +
      '</div>'
  );
}
const onMap = (a) => !!(a.work || a.members);
function archiveRows() {
  let q = normalize(sourceQuery),
    out = [];
  let arr = A.filter(
    (a) =>
      (!sourceFilter || a.award[0] === sourceFilter) &&
      (!sourceForm || a.form === sourceForm) &&
      (!sourceStatus ||
        (sourceStatus === 'linked'
          ? onMap(a)
          : sourceStatus === 'unlinked'
            ? !onMap(a)
            : sourceStatus === 'winner'
              ? a.award[2]
              : a.award[0] !== 'Clarkesworld' && !a.award[2])) &&
      (!q ||
        normalize(
          [
            a.title,
            a.original,
            ...(a.aliases || []),
            a.author,
            a.translator,
            a.venue,
            a.award[1],
            a.issue,
            a.event,
            a.bibliography?.issue,
          ].join(' ')
        ).includes(q))
  ).sort((a, b) => b.award[1] - a.award[1] || b.award[2] - a.award[2] || a.title.localeCompare(b.title));
  $('archiveCount').textContent =
    counts(arr.length, 'source record') + ' · ' + fmt(arr.filter(onMap).length) + ' linked to map entries';
  for (let a of arr.slice(0, sourceLimit)) {
    let [name, y, won] = a.award;
    out.push(
      '<div class="archrow"><span class="archive-number">' +
        y +
        '</span><div><strong>' +
        safe(a.title) +
        (won ? '<span>WINNER</span>' : '') +
        '</strong>' +
        (a.original ? '<small>' + safe(a.original) + '</small>' : '') +
        '<small>' +
        safe(a.form) +
        (a.venue ? ' · ' + safe(a.venue) : '') +
        '</small>' +
        (a.bibliography ? '<small class="bib-links">' + bibLinks(a.bibliography, true) + '</small>' : '') +
        '</div><span class="who">' +
        safe(a.author) +
        (a.translator ? '<small>Translated by ' + safe(a.translator) + '</small>' : '') +
        '</span><span class="asource">' +
        ext(a.annual || a.source, name + ' ↗') +
        (a.issue
          ? '<small>' + safe(a.issue) + '</small>'
          : a.ceremony
            ? '<small>Ceremony ' + a.ceremony + '</small>'
            : name !== 'Clarkesworld'
              ? '<small>' + (won ? 'Winner' : 'Finalist') + '</small>'
              : '') +
        '</span>' +
        (a.members
          ? action('group:' + A.indexOf(a), a.members.length + ' works ' + ico('next'))
          : a.work
            ? '<button data-work="' + idIndex.get(a.work) + '">Open ' + ico('arrow') + '</button>'
            : '<span class="minor">Index only</span>') +
        '</div>'
    );
  }
  $('archiveRows').innerHTML =
    out.join('') +
    (arr.length > sourceLimit ? action('moreSource', 'More records', 'cta load') : '') +
    (!out.length ? '<div class="empty">No matching source records.</div>' : '');
}
function archiveHTML() {
  return (
    '<p>Browse award ballots and magazine issues. Each appearance has a separate record, so one work may appear several times. “Index only” means the record has no confirmed match in the plotted collection. The source link opens the annual results, a category history or the magazine story online. Some short fiction entries include the magazine issue or anthology, a bibliography and contemporary reviews.</p><div class="archive-controls"><input id="aq" type="search" placeholder="Title, author, venue, year…" aria-label="Search source records" value="' +
    safe(sourceQuery) +
    '"><select id="asource" aria-label="Archive source">' +
    options(sourceNames, sourceFilter, 'All sources') +
    '</select><select id="aform" aria-label="Archive form">' +
    options(unique(A.map((x) => x.form)), sourceForm, 'All forms') +
    '</select><select id="astatus" aria-label="Record status"><option value="">All records</option><option value="winner">Winners</option><option value="finalist">Other finalists</option><option value="linked">On the map</option><option value="unlinked">Index only</option></select></div><div class="archive-number" id="archiveCount"></div><div id="archiveRows"></div>'
  );
}
function chuGuide() {
  const qs = W.map((d, i) => [d, i])
      .filter(([d]) => d.qc)
      .sort(([a], [b]) => a.qc - b.qc),
    sets = [
      'Axiomatic',
      'Luminous',
      'Oceanic',
      'Instantiation',
      'Stories of Your Life and Others',
      'Exhalation: Stories',
    ];
  let s =
    '<h2>Q. Chu’s science fiction recommendations</h2><p>In ' +
    ext(QURL, 'the original post') +
    ', Chu puts Olaf Stapledon’s pair first. The rest are in no particular order. The individual stories below include the named favorites, sequels and other works he mentions in discussing the collections.</p>' +
    action('filterChu', 'Highlight named works on the map ' + ico('arrow'), 'cta');
  for (let [title, a, b, desc] of [
    [
      '1 · Olaf Stapledon',
      1,
      2,
      'Chu recommends reading the pair back to back. Begin with humanity over two billion years, then widen the field to the history of a universe.',
    ],
    [
      '2 · Roger Williams',
      3,
      3,
      'An intelligence that protects every human life also controls what a human life can be. Chu disputes the novel’s view of human nature and warns readers about the graphic opening.',
    ],
    [
      '3 · Simon Funk',
      4,
      4,
      'A scientist’s diary becomes a test of identity after copying. Chu groups Funk with Williams as a writer worth arguing with about human nature.',
    ],
    [
      '4 · Greg Egan',
      5,
      12,
      'Chu picks out <em>Unstable Orbits in the Space of Lies</em> for its anticipation of online group dynamics and <em>Luminous</em> and <em>Glory</em> for their alien mathematics. He dislikes the ending of <em>Glory</em>. He sees <em>Permutation City</em> as especially influential among readers interested in the Singularity.',
    ],
    [
      '5 · Ted Chiang',
      13,
      14,
      'Chu reads <em>Story of Your Life</em> as a story in which Louise learns real facts from the future. He takes issue with ' +
        ext('https://gwern.net/story-of-your-life', 'Gwern’s interpretation') +
        ' and thinks <em>Arrival</em> loses something crucial. His pick from <em>Exhalation</em> asks what it takes to raise an artificial mind.',
    ],
  ]) {
    s +=
      '<h2>' +
      title +
      '</h2><p>' +
      desc +
      '</p>' +
      qs
        .filter(([d]) => d.qc >= a && d.qc <= b)
        .map(([, j]) => relation(j))
        .join('');
  }
  s +=
    '<h2>The story collections</h2><p>Chu praises the first three Egan collections and both Chiang collections. He mentions reading three linked stories from <em>Instantiation</em>. Each list below includes all the stories in that collection.</p>';
  for (let title of sets) {
    const matches = W.map((d, j) => [d, j]).filter(([d]) => d.collection === title);
    s +=
      '<details class="inlinecard"><summary>' +
      safe(title) +
      ' · ' +
      matches.length +
      ' mapped</summary>' +
      matches.map(([, j]) => relation(j)).join('') +
      '</details>';
  }
  return (
    s +
    '<h2>Further reading</h2><p>Chu also points to ' +
    ext(
      'https://stoates.substack.com/p/programmer-science-fiction',
      'Sam T. Oates on programmer science fiction'
    ) +
    ' and to ' +
    ext('https://permutation.ink/one/', 'Permutation, Issue One') +
    '. This guide follows the supplied copy of Chu’s post.</p>'
  );
}
function methods() {
  return (
    '<h2>What a point means</h2><p>Each star is an individual literary work. The map uses the earliest identified publication of that version where possible. A serial, revised book and translation can carry different dates. Check the publication record for details. A shared story cycle does not collapse its members into one point.</p><p>The colors identify ten broad reading questions. A book can belong to several traditions, even though it has one home on this chart. The map includes speculative works at the edges of science fiction, particularly where they cross its award ballots or share its ideas. Some outlying fantasies occupy the myth and magic region.</p>' +
    Object.values(C)
      .map(
        ([label, col, , , desc]) =>
          '<div class="inlinecard"><strong style="color:' +
          col +
          '">' +
          safe(label) +
          '</strong>' +
          safe(desc) +
          '</div>'
      )
      .join('') +
    '<h2>How neighboring works are chosen</h2><p>We break each full English synopsis into short passages, keeping sentences together where possible. We embed every chunk with ' +
    ext('https://huggingface.co/BAAI/bge-base-en-v1.5', 'BAAI’s BGE base English v1.5') +
    ', combine them with length weighting, center the vectors across the library and compare them by cosine similarity. The score adds shared wording, editorial tags, common theme, named literary comparisons and series membership.</p><p>The exact score is 0.42 × positive semantic cosine + 0.14 × word TF–IDF cosine + 0.23 × tag cosine + 0.065 for a shared theme + 0.233 for an explicit critical pairing + 0.13 for a common series. We limit repeats by the same writer so each neighborhood offers other routes. Year, language, awards and popularity do not enter the score.</p><p>Each theme occupies a region of the map. We position works using their similarities, make room between points, then swap points of similar size within the same theme to bring more of the highest-ranked neighbors together. Some strong connections still cross the map. Use Connections for the actual ranked neighbors. Lines and comparisons are suggested readings. Only the Influence and Details notes make historical claims. Point size and label priority reflect a curated selection, connections and available references. They are not quality ratings.</p>' +
    '<h2>What the archive covers</h2><p>The Hugo and Nebula indexes cover novel, novella, novelette and short-story ballots, including available Retro Hugo ballots. The Hugo year is normally the ceremony year. The Nebula index uses the award year, with the ceremony often held the following year. Annual links lead to the World Science Fiction Society or the Science Fiction Awards Database. Links to a category history lead to Wikipedia. The other awards are selections. Supplementary issue records for short fiction use exact author and title matches from ' +
    ext('https://www.freesfonline.net/', 'Free Speculative Fiction Online') +
    ', with additional links to the Internet Speculative Fiction Database (ISFDB) and issue reviews. The magazine index follows the fiction sections in Clarkesworld’s yearly archives, including translations. Magazine dates refer to issues. A separate appearance stays in the archive even if its work is also on the map.</p><p>The map emphasizes works with a plot and an individual critical reading. Award records can lead to an author, series or anthology page. Where there is no reliable match, the record remains searchable in the source index. The largest gap is shorter fiction, particularly work without an available synopsis. English reference sources also skew which titles are easiest to find.</p>' +
    '<h2>Evidence and reuse</h2><p>All prose headed “A close reading” is interpretation written for this atlas. Plots can include spoilers. Reference sections are identified beside their text and linked to Wikipedia contributors and, where available, the exact revision. They are reproduced or adapted under ' +
    ext(ccLink, 'CC BY-SA 4.0') +
    '. We retain the prose of the identified plot sections without a length limit. The source may itself be brief or leave the resolution open. Reference markers, images, infoboxes, block quotations and maintenance notices are omitted. Keep the attribution and license when reusing those sections.</p>' +
    '<p>Structured data from ' +
    ext('https://www.wikidata.org/wiki/Wikidata:Licensing', 'Wikidata') +
    ' are CC0. ' +
    ext('https://openlibrary.org/', 'Open Library') +
    ' records show edition counts and reader ratings for matched works, with sample sizes. Different editions can be catalogued separately. Missing sales, ratings and printing figures are unknown. A language link identifies an encyclopedia article, not proof of a published translation.</p><p>The map, fonts and texts are bundled with this edition. External references need an internet connection. Your library stays in this browser unless you export it or opt into Drive sync. Open Library to manage your data.</p>' +
    '<p>Explore the ' +
    ext(atlasConfig.repository, 'reader source, data and build instructions') +
    ' or browse the ' +
    ext(atlasConfig.repository + '/blob/main/COVERAGE.md', 'coverage by language and source') +
    '. The library and Drive tools adapt code from ' +
    ext('https://github.com/L3G5/soviet_movies', 'the film catalogue') +
    ' under ' +
    ext(atlasConfig.repository + '/blob/main/0BSD.txt', '0BSD') +
    '.</p>' +
    Object.entries(LICENSES)
      .map(
        ([name, txt]) =>
          '<details class="inlinecard"><summary>' +
          safe(name) +
          '</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">' +
          safe(txt) +
          '</pre></details>'
      )
      .join('')
  );
}
function guide() {
  const n = (s) => fmt(A.filter((a) => s.includes(a.award[0])).length);
  let rows = [
    [
      'Q. Chu',
      'A reading path from Olaf Stapledon to simulated minds, mathematical worlds and Ted Chiang’s stories. The guide separates individual mentions from the contents of six collections.',
      QURL,
      'Original post',
      'chu',
      'Reading guide',
    ],
    [
      'Hugo Awards',
      n(['Hugo']) +
        ' entries in four prose categories. Select Retro Hugo in Records for ' +
        n(['Retro Hugo']) +
        ' historical ballot entries. The archive records winners and other finalists.',
      'https://www.thehugoawards.org/hugo-history/',
      'Official history',
      'archive:Hugo',
      'Hugo records',
    ],
    [
      'Nebula Awards',
      n(['Nebula']) +
        ' ballot entries in four prose categories, following the award years used by the reference lists.',
      'https://sfwa.org/nebulas/works/',
      'SFWA archive',
      'archive:Nebula',
      'Nebula records',
    ],
    [
      'Clarkesworld',
      n(['Clarkesworld']) +
        ' issue listings, with story links and translators where credited. The magazine’s fiction index also includes fantasy.',
      'https://clarkesworldmagazine.com/prior/',
      'Back issues',
      'archive:Clarkesworld',
      'Browse issues',
    ],
    [
      'World awards',
      'Selected French, German, Chinese, Japanese, Polish and Russian-language awards, alongside the BSFA, Locus and Arthur C. Clarke listings. Filter the source records by award.',
      'https://www.sfadb.com/',
      'Science Fiction Awards Database',
      'archive:',
      'All records',
    ],
    [
      'Wikipedia',
      'Full plot sections and additional reading on themes, reception, adaptations and publication history. Individual entries link to their sources and contributor histories.',
      'https://en.wikipedia.org/wiki/List_of_science_fiction_novels',
      'Novel list',
      'methods',
      'Credits & method',
    ],
    [
      'Library records',
      'Wikidata identifies editions, original-language references and related works. Open Library supplies selected ratings and edition counts.',
      'https://openlibrary.org/',
      'Open Library',
      'methods',
      'About the data',
    ],
  ];
  return rows
    .map(
      ([t, desc, u, l, cmd, b]) =>
        '<div class="source-row"><div><h2>' +
        safe(t) +
        '</h2>' +
        ext(u, l + ' ↗') +
        '</div><p>' +
        safe(desc) +
        '</p>' +
        action(cmd, b + ' ' + ico('arrow'), 'quiet') +
        '</div>'
    )
    .join('');
}
function renderSources() {
  let p = $('sourcesview');
  p.scrollTop = 0;
  p.innerHTML =
    '<div class="page"><div class="cap">Science Fiction Atlas' +
    (expanded ? ' · Expanded map' : '') +
    '</div><h1>Sources & reading paths</h1><p class="lede">' +
    fmt(editionCount()) +
    ' mapped works in ' +
    fmt(unique(W.map((d) => d.lang)).length) +
    ' original languages. ' +
    (expanded
      ? fmt(readingCount) +
        ' have a close reading. The other ' +
        fmt(W.length - readingCount) +
        ' have reference accounts. Choose Close readings from the edition menu for the original map. '
      : 'Each work has a synopsis and a close reading. ') +
    'Explore the sources and ' +
    fmt(A.length) +
    ' individual award and magazine records.</p><nav>' +
    [
      ['guide', 'Sources'],
      ['chu', 'Q. Chu'],
      ['archive', 'Records'],
      ['methods', 'Method & credits'],
    ]
      .map(([k, t]) => action('source:' + k, t, sourcePage === k ? 'on' : ''))
      .join('') +
    '</nav>' +
    (sourcePage === 'chu'
      ? chuGuide()
      : sourcePage === 'archive'
        ? archiveHTML()
        : sourcePage === 'methods'
          ? methods()
          : guide()) +
    '</div>';
  if (sourcePage === 'archive') {
    $('astatus').value = sourceStatus;
    archiveRows();
    $('aq').oninput = (e) => {
      sourceQuery = e.target.value;
      sourceLimit = 80;
      archiveRows();
    };
    $('asource').onchange = (e) => {
      sourceFilter = e.target.value;
      sourceLimit = 80;
      archiveRows();
    };
    $('aform').onchange = (e) => {
      sourceForm = e.target.value;
      sourceLimit = 80;
      archiveRows();
    };
    $('astatus').onchange = (e) => {
      sourceStatus = e.target.value;
      sourceLimit = 80;
      archiveRows();
    };
  }
}

const checked = new Set();
let lastListFilter = '',
  ordered = [],
  rangeAnchor = -1;
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
function rowOrder(a, b) {
  const x = W[a],
    y = W[b];
  switch (sort) {
    case 'importance':
      return byRank(a, b);
    case 'author':
      return collator.compare(x.author, y.author) || x.year - y.year || collator.compare(x.title, y.title);
    case 'title':
      return collator.compare(x.title, y.title) || x.year - y.year;
    case 'score':
      return (entryFor(b).rating || 0) - (entryFor(a).rating || 0) || byRank(a, b);
    case 'recent':
      return (entryFor(b).status?.date || '').localeCompare(entryFor(a).status?.date || '') || byRank(a, b);
    case 'community':
      return (y.library?.ratings_average || 0) - (x.library?.ratings_average || 0) || rowOrderByCount(a, b);
    case 'popular':
      return rowOrderByCount(a, b);
    default:
      return (x.year - y.year) * (sort === '-year' ? -1 : 1) || collator.compare(x.title, y.title);
  }
}
function rowOrderByCount(a, b) {
  return (W[b].library?.ratings_count || 0) - (W[a].library?.ratings_count || 0) || byRank(a, b);
}
function renderBulk() {
  const shown = ordered.slice(0, indexLimit);
  const n = shown.filter((i) => checked.has(i)).length;
  $('bulk').hidden = !ordered.length;
  $('bulk').innerHTML =
    '<label class="checkRow"><input type="checkbox" id="checkVisible" aria-label="Select visible works" ' +
    (n && n === shown.length ? 'checked' : '') +
    '>' +
    (checked.size ? fmt(checked.size) + ' selected' : 'Select visible') +
    '</label>' +
    (ordered.length > shown.length && checked.size !== ordered.length
      ? action('selectMatches', 'All ' + fmt(ordered.length), 'quiet')
      : '') +
    (checked.size
      ? action('assignBulk', ico('folder') + ' Folders', 'tag') +
        action('bulkStatus', 'Status', 'tag') +
        (checked.size <= 30 ? action('bulkTabs', ico('windows') + ' Open tabs', 'tag') : '') +
        action('uncheck', 'Clear', 'quiet')
      : action(
          'background',
          ico('newTab') + ' Background tabs',
          'quiet toggleBg',
          'Open results in background tabs'
        ));
  $$('[data-do="background"]').forEach((b) => b.setAttribute('aria-pressed', String(backgroundTabs)));
  const cb = $('checkVisible');
  cb.indeterminate = !!n && n < shown.length;
  cb.onchange = () => selectRows(shown, cb.checked);
}
function selectRows(items, on) {
  for (const i of items)
    if (on) checked.add(i);
    else checked.delete(i);
  for (const el of $$('#list [data-select]')) {
    el.checked = checked.has(+el.dataset.select);
    el.closest('.workRow').classList.toggle('marked', el.checked);
  }
  renderBulk();
}
function selectRow(i, on, through = false) {
  let a = ordered.indexOf(rangeAnchor),
    b = ordered.indexOf(i);
  selectRows(through && a >= 0 && b >= 0 ? ordered.slice(Math.min(a, b), Math.max(a, b) + 1) : [i], on);
  rangeAnchor = i;
}
function rowBadges(i) {
  const e = entryFor(i),
    d = W[i],
    info = [];
  if (e.status) info.push(statusNames[e.status.state] + (e.status.date ? ' · ' + e.status.date : ''));
  if (e.rating) info.push('★ ' + e.rating + '/5');
  if (e.review) info.push('Review');
  if (e.note) info.push('Note');
  if (filter.scope === 'mine' && filter.text) {
    const match = [e.review, e.note].find(
      (s) => s && queryTerms(filter.text).some((t) => normalize(s).includes(t))
    );
    if (match) info.push(match.slice(0, 120) + (match.length > 120 ? '…' : ''));
  }
  if (['community', 'popular'].includes(sort) && d.library?.ratings_count)
    info.push(
      'Open Library ' +
        Number(d.library.ratings_average).toFixed(2) +
        ' · ' +
        counts(d.library.ratings_count, 'rating')
    );
  return info.length ? '<small class="hitbar">' + info.map(safe).join(' · ') + '</small>' : '';
}
function renderList() {
  const key = JSON.stringify([editionKey(), filter, sort]);
  if (key !== lastListFilter) {
    lastListFilter = key;
    $('list').scrollTop = 0;
    indexLimit = 120;
    rangeAnchor = -1;
  }
  for (const i of checked) if (!showing.has(i)) checked.delete(i);
  ordered = selection.slice().sort(rowOrder);
  const folder = filter.folder.length === 1 ? lib.folders.get(filter.folder[0]) : null;
  $('indexTitle').textContent = folder?.name || statusFilters[filter.status] || 'Index';
  $('indexTotal').textContent = counts(ordered.length, 'work');
  $('sort').value = sort;
  renderBulk();
  const fragment = ordered
    .slice(0, indexLimit)
    .map((i) => {
      const d = W[i],
        alt = original(d),
        saved = isSaved(i),
        title = safe(d.title);
      return (
        '<div class="workRow ' +
        (checked.has(i) ? 'marked' : '') +
        '" style="--tone:' +
        C[d.cluster][1] +
        '">' +
        '<label><input type="checkbox" data-select="' +
        i +
        '" aria-label="Select ' +
        title +
        '" ' +
        (checked.has(i) ? 'checked' : '') +
        '></label>' +
        '<button class="listrow ' +
        (i === active ? 'selected' : '') +
        '" data-work="' +
        i +
        '">' +
        dot(d) +
        '<span><strong>' +
        title +
        '</strong>' +
        (alt ? '<small>' + safe(alt) + '</small>' : '') +
        '<small><span class="mobauthor">' +
        safe(d.author) +
        ' · </span>' +
        safe(language(d.lang)) +
        ' · ' +
        safe(d.form) +
        '</small>' +
        hitInfo(i) +
        rowBadges(i) +
        '</span><span class="author">' +
        safe(d.author) +
        '</span><span class="count">' +
        d.year +
        '</span></button>' +
        '<button data-do="bookmark:' +
        i +
        '" class="rowSave" title="' +
        (saved ? 'Remove bookmark' : 'Bookmark') +
        '" aria-pressed="' +
        saved +
        '" aria-label="Bookmark ' +
        title +
        '">' +
        ico('bookmark', saved) +
        '</button></div>'
      );
    })
    .join('');
  $('list').innerHTML = ordered.length
    ? fragment + (ordered.length > indexLimit ? action('moreIndex', 'Show more works', 'cta load') : '')
    : '<div class="empty">' +
      (folder && !folder.ids.size
        ? 'This folder is empty. Add works with the folder button in the reader.'
        : 'No matching works.') +
      ' ' +
      action('clear', 'Clear filters', 'quiet') +
      '</div>';
}
function moveResult(offset) {
  const items = view === 'index' ? ordered : selection;
  if (!items.length) return;
  let k = items.indexOf(active);
  k = k === -1 ? (offset > 0 ? 0 : items.length - 1) : clamp(k + offset, 0, items.length - 1);
  if (view === 'index') indexLimit = Math.max(indexLimit, k + 1);
  selectWork(items[k]);
  if (view === 'index') document.querySelector('.listrow.selected')?.scrollIntoView({ block: 'nearest' });
}
function search() {
  const q = $('query').value.trim(),
    s = normalize(q),
    el = $('suggest');
  searchPos = -1;
  if (!s) {
    el.hidden = true;
    return;
  }
  const candidates = [],
    f = { ...filter, text: q, scope: 'catalogue' };
  let mine = 0;
  const notes = { ...filter, text: q, scope: 'mine' };
  for (let i = 0; i < W.length; i++) {
    if (lib.entries.has(W[i].id) && passes(i, true, notes)) mine++;
    if (!passes(i, true, f)) continue;
    const keys = searchKeys[i];
    const score =
      keys[0] === s || keys[1] === s
        ? 12
        : keys[0].startsWith(s) || keys[1].startsWith(s)
          ? 9
          : keys[2] === s
            ? 8
            : keys[2].startsWith(s)
              ? 7
              : keys[0].includes(s)
                ? 6
                : keys[2].includes(s)
                  ? 5
                  : keys[3].includes(s)
                    ? 4
                    : 1;
    candidates.push([i, score]);
  }
  candidates.sort((a, b) => b[1] - a[1] || byRank(a[0], b[0]));
  let text = candidates
    .slice(0, 6)
    .map(([i]) => {
      const d = W[i];
      return (
        '<button class="result" data-work="' +
        i +
        '">' +
        dot(d) +
        '<span><strong>' +
        safe(d.title) +
        '</strong><span class="who">' +
        safe(d.author) +
        ' · ' +
        d.year +
        (original(d) ? ' · ' + safe(original(d)) : '') +
        '</span></span>' +
        ico('next') +
        '</button>'
      );
    })
    .join('');
  el.innerHTML =
    text +
    (candidates.length
      ? '<hr>' +
        action(
          'searchAll',
          'Show ' + counts(candidates.length, 'match', 'es') + ' in the index ' + ico('arrow'),
          'quiet'
        )
      : '<div class="minor" style="padding:12px">No matching works' +
        (hasFilter(filter) ? ' under these filters' : '') +
        '.</div>') +
    (mine
      ? action('searchMine', counts(mine, 'match', 'es') + ' in my notes and reviews ' + ico('next'), 'quiet')
      : '') +
    (hasFilter(filter) || !expanded
      ? action('everywhere', 'Search the entire atlas ' + ico('next'), 'quiet')
      : '') +
    action('searchInside', 'Search inside plots and readings ' + ico('next'), 'quiet') +
    action('searchArchive', 'Search the source records ' + ico('next'), 'quiet');
  el.hidden = false;
  announce(counts(candidates.length, 'match', 'es'));
}
function selectedSearch(background = false) {
  let q = $('query').value.trim();
  if (!q) return;
  const button = searchPos >= 0 ? $$('button', $('suggest'))[searchPos] : null;
  const result = button || $('suggest').querySelector('.result');
  if (background && result?.dataset.work) {
    addBehind([+result.dataset.work]);
    return;
  }
  if (button) {
    button.click();
    return;
  }
  if (result && searchKeys[+result.dataset.work].slice(0, 2).includes(normalize(q))) result.click();
  else if (!result && $('suggest').querySelector('[data-do="searchMine"]')) applySearch(q, 'mine');
  else applySearch(q);
  $('query').value = '';
  $('query').blur();
}
