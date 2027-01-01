'use strict';

const groups = {
  cluster: 'Themes',
  lang: 'Languages',
  form: 'Forms',
  author: 'Authors',
  tag: 'Subjects',
  source: 'Awards & magazines',
  folder: 'Folders',
};
const groupKeys = Object.keys(groups);
const multiValue = ['tag', 'source', 'folder'];
const flagLabels = {
  wins: 'Award winners',
  qc: 'Named by Q. Chu',
  translated: 'Translation notes',
  screen: 'Adaptation notes',
  influence: 'Influence notes',
  copies: 'Print or sales figures',
  written: 'Writing dates',
  ratings: 'Reader ratings',
  extra: 'Plots in other languages',
  publicText: 'Project Gutenberg editions',
  reading: 'Individual close readings',
  reception: 'Critical reception',
  series: 'Part of a series',
  hasNote: 'With my notes',
  hasReview: 'With my reviews',
  rated: 'Rated by me',
};
const journalFlags = ['hasNote', 'hasReview', 'rated'];
const statusNames = {
  want: 'Want to read',
  reading: 'Reading',
  finished: 'Finished',
  paused: 'On hold',
  stopped: 'Did not finish',
};
const statusFilters = {
  ...statusNames,
  unread: 'Not finished',
  untouched: 'No status',
  any: 'Any reading status',
};
const scopes = {
  catalogue: 'All catalogue fields',
  title: 'Title and aliases',
  author: 'Author',
  subject: 'Themes and subjects',
  mine: 'My reviews and notes',
};
const sortModes = [
  'title',
  'author',
  'year',
  '-year',
  'importance',
  'score',
  'recent',
  'community',
  'popular',
];
const filterSections = {
  more: 'Search & dates',
  ...groups,
  features: 'Available details',
  journal: 'My reading',
};
let sourceNames, groupValues, groupLabels, awardsByWork, winningByWork, titleKeys, authorKeys;
function initialFilter() {
  const emptyGroups = () => Object.fromEntries(groupKeys.map((key) => [key, []]));
  return {
    ...emptyGroups(),
    omit: emptyGroups(),
    all: [],
    from: MIN,
    to: MAX,
    ...Object.fromEntries(Object.keys(flagLabels).map((key) => [key, false])),
    text: '',
    scope: 'catalogue',
    inside: '',
    status: '',
    stars: 0,
    average: 0,
    votes: 0,
  };
}
function safeFilter(input) {
  const f = initialFilter();
  if (!input || typeof input !== 'object') return f;
  const strings = (x) =>
    Array.isArray(x) ? [...new Set(x.filter((v) => typeof v === 'string' && v.length <= 500))] : [];
  for (const key of groupKeys) {
    f[key] = strings(input[key]);
    f.omit[key] = strings(input.omit?.[key]);
  }
  f.all = strings(input.all).filter((k) => multiValue.includes(k));
  for (const key of Object.keys(flagLabels)) f[key] = input[key] === true;
  for (const key of ['text', 'inside'])
    if (typeof input[key] === 'string') f[key] = input[key].trim().slice(0, 500);
  if (typeof input.scope === 'string' && Object.hasOwn(scopes, input.scope)) f.scope = input.scope;
  if (typeof input.status === 'string' && Object.hasOwn(statusFilters, input.status)) f.status = input.status;
  for (const key of ['from', 'to', 'stars', 'average', 'votes']) {
    const min = key === 'from' ? MIN : key === 'to' ? f.from : 0;
    const max = key === 'stars' || key === 'average' ? 5 : key === 'votes' ? 10000000 : MAX;
    if (Number.isInteger(input[key])) f[key] = clamp(input[key], min, max);
  }
  return f;
}
function hasFilter(f) {
  return !!(
    f.text ||
    f.inside ||
    f.status ||
    f.stars ||
    f.average ||
    f.votes ||
    f.from !== MIN ||
    f.to !== MAX ||
    groupKeys.some((k) => f[k].length || f.omit[k].length) ||
    Object.keys(flagLabels).some((k) => f[k])
  );
}
function initFacets() {
  sourceNames = unique(A.map((a) => a.award[0]));
  awardsByWork = W.map((_, i) => [...new Set(bucket(i).map((a) => a.award[0]))]);
  winningByWork = W.map((_, i) => [
    ...new Set(
      bucket(i)
        .filter((a) => a.award[2])
        .map((a) => a.award[0])
    ),
  ]);
  titleKeys = W.map((d) =>
    [d.title, d.original, ...(d.aliases || []), ...Object.values(d.wikis || {})].map(normalize)
  );
  authorKeys = W.map((d) => [d.author, d.nativeByline, ...(d.writerNames || [])].map(normalize));
  groupValues = {
    cluster: Object.keys(C),
    lang: unique(W.map((d) => d.lang)).sort((a, b) => language(a).localeCompare(language(b))),
    form: unique(W.map((d) => d.form)),
    author: unique(W.map((d) => d.author)),
    tag: unique(W.flatMap((d) => d.tags)),
    source: unique(awardsByWork.flat()),
    folder: [],
  };
  groupLabels = Object.fromEntries(
    groupKeys.map((k) => [
      k,
      new Map(groupValues[k].map((x) => [x, k === 'lang' ? language(x) : k === 'cluster' ? C[x][0] : x])),
    ])
  );
}
function groupName(k, v) {
  return k === 'folder' ? lib.folders.get(v)?.name || 'Missing folder' : groupLabels[k].get(v) || v;
}
function groupItems(i, k, wins = false) {
  const d = W[i];
  if (k === 'tag') return d.tags;
  if (k === 'source') return (wins ? winningByWork : awardsByWork)[i];
  if (k === 'folder') return lib.memberships.get(d.id) || [];
  return [d[k]];
}
const queries = new Map();
function queryTerms(s) {
  if (!queries.has(s)) {
    if (queries.size > 30) queries.clear();
    const terms = (s.match(/"[^"]+"|\S+/g) || []).map(normalize).filter(Boolean);
    queries.set(s, terms);
  }
  return queries.get(s);
}
function includes(i, s, scope = 'catalogue') {
  const terms = queryTerms(s);
  if (!terms.length) return false;
  const d = W[i],
    entry = entryFor(i);
  const vals =
    scope === 'mine'
      ? [normalize(entry.note), normalize(entry.review)]
      : scope === 'title'
        ? titleKeys[i]
        : scope === 'author'
          ? authorKeys[i]
          : scope === 'subject'
            ? [searchKeys[i][3]]
            : searchKeys[i];
  return terms.every((t) => vals.some((v) => v.includes(t)));
}
function passes(i, dates = true, f = filter, skip = '') {
  if (!inEdition(i)) return false;
  const d = W[i];
  if (dates && (d.year < f.from || d.year > f.to)) return false;
  if (f.wins && !winningByWork[i].length) return false;
  for (const k of groupKeys) {
    if (k === skip || (!f[k].length && !f.omit[k].length)) continue;
    const values = groupItems(i, k, f.wins);
    if (f.omit[k].some((x) => values.includes(x))) return false;
    if (
      f[k].length &&
      !(f.all.includes(k) ? f[k].every((x) => values.includes(x)) : f[k].some((x) => values.includes(x)))
    )
      return false;
  }
  if ((f.text && !includes(i, f.text, f.scope)) || (f.inside && !textMatches(i, f.inside))) return false;
  if (
    (f.copies && !d.circulation) ||
    (f.written && !d.written) ||
    (f.ratings && !d.library?.ratings_count) ||
    (f.reading && !d.essay) ||
    (f.influence && !(d.influence || d.chronicle || d.basedOn || d.influencedBy || d.hasImpact)) ||
    (f.qc && !d.qc) ||
    (f.screen && !(d.adaptations || d.hasAdapt)) ||
    (f.translated && !d.translation) ||
    (f.extra && !d.hasOther) ||
    (f.publicText && !d.editions) ||
    (f.reception && !d.features.includes('reviews')) ||
    (f.series && !(d.series || d.seriesName))
  )
    return false;
  if (
    (f.average && (d.library?.ratings_average || 0) < f.average) ||
    (f.votes && (d.library?.ratings_count || 0) < f.votes)
  )
    return false;
  const entry = entryFor(i),
    status = entry.status?.state;
  if (
    (f.hasNote && !entry.note?.trim()) ||
    (f.hasReview && !entry.review?.trim()) ||
    (f.rated && !entry.rating) ||
    f.stars > (entry.rating || 0)
  )
    return false;
  if (f.status === 'unread') return status !== 'finished';
  if (f.status === 'untouched') return !status;
  if (f.status === 'any') return !!status;
  return !f.status || status === f.status;
}
function filterChips(f) {
  const chips = [];
  function add(key, value, group = '', excluded = false) {
    chips.push({ key, value, group, excluded });
  }
  if (f.text) add('text', (f.scope === 'catalogue' ? '' : scopes[f.scope] + ' · ') + f.text);
  if (f.inside) add('inside', 'In text · ' + f.inside);
  if (f.from !== MIN || f.to !== MAX) add('years', f.from + '–' + f.to);
  for (const key of groupKeys) {
    for (const v of f[key])
      add(key, (f.all.includes(key) && f[key].length > 1 ? '& ' : '') + groupName(key, v), v);
    for (const v of f.omit[key]) add(key, '− ' + groupName(key, v), v, true);
  }
  if (f.status) add('status', statusFilters[f.status]);
  if (f.stars) add('stars', 'My rating ≥ ' + f.stars);
  if (f.average) add('average', 'Open Library ≥ ' + f.average);
  if (f.votes) add('votes', fmt(f.votes) + '+ ratings');
  for (const key of Object.keys(flagLabels)) if (f[key]) add(key, flagLabels[key]);
  return chips;
}
function chipButtons(chips) {
  return chips
    .map(
      ({ key, value, group, excluded }) =>
        '<button class="filtertoken" data-drop="' +
        key +
        '" data-value="' +
        safe(group) +
        '" data-minus="' +
        (excluded ? '1' : '0') +
        '" aria-label="Remove ' +
        safe(value) +
        '" title="Remove ' +
        safe(value) +
        '"><span>' +
        safe(value) +
        '</span>' +
        ico('close') +
        '</button>'
    )
    .join('');
}
function removeFilter(t) {
  const f = safeFilter(filter),
    k = t.drop;
  if (k === 'years') {
    f.from = MIN;
    f.to = MAX;
  } else if (groupKeys.includes(k)) {
    const group = t.minus === '1' ? f.omit : f;
    group[k] = group[k].filter((v) => v !== t.value);
  } else f[k] = initialFilter()[k];
  applyFilter(f);
}
function refreshFilters() {
  const all = filterChips(filter),
    compact = all.filter((c) => !['cluster', 'lang', 'form'].includes(c.key) || c.excluded);
  for (const el of $$('[data-facet]')) {
    const k = el.dataset.facet,
      items = all.filter((c) => c.key === k);
    if (k === 'more') {
      el.classList.toggle('applied', !!all.length);
      el.children[1].textContent = 'Filters' + (all.length ? ' · ' + all.length : '');
      continue;
    }
    el.classList.toggle('applied', !!items.length);
    const label =
      items.length === 1
        ? items[0].value
        : items.length
          ? items.length + ' ' + groups[k].toLowerCase()
          : 'All ' + groups[k].toLowerCase();
    el.children[1].textContent = label;
    el.title = items.map((c) => c.value).join(', ') || label;
  }
  $('mapBadges').innerHTML =
    chipButtons(compact.slice(0, 3)) +
    (compact.length > 3 ? action('filters', '+' + (compact.length - 3), 'filtertoken') : '');
  $('mapBadges').hidden = !compact.length;
  $('indexbadges').innerHTML =
    chipButtons(all) + (all.length ? action('saveSearch', 'Save search', 'tag') : '');
}
function applyFilter(next, show = view) {
  saveTabPlace();
  filter = safeFilter(next);
  lastFitted = '';
  indexLimit = 120;
  checked.clear();
  rangeAnchor = -1;
  closePop();
  if ($('modal').open) $('modal').close();
  if (active >= 0 && !passes(active)) {
    active = -1;
    leaveWide();
  }
  if (show === 'index' && mq.matches) collapsed = true;
  setView(show, false);
  renderReader();
  update();
  programHash(true);
}
function applySearch(value, scope = 'catalogue') {
  const f = safeFilter(filter);
  f.text = value.trim();
  f.scope = scope;
  $('query').value = '';
  $('query').blur();
  applyFilter(f, 'index');
}
async function searchWithin(value) {
  const f = safeFilter(filter);
  f.inside = value.trim();
  $('query').value = '';
  $('query').blur();
  closePop();
  if (await ensureTexts()) applyFilter(f, 'index');
}
async function ensureTexts() {
  if (Catalogue.complete()) return true;
  modal(
    '<div class="help" id="fetchTexts"><div class="cap">Full text search</div><h2>Opening all texts</h2><p id="loading">Loading plots and readings for both maps…</p><progress id="textProgress"></progress><p>Close this window to cancel the search.</p></div>'
  );
  const task = $('fetchTexts');
  try {
    await Catalogue.all((n, total) => {
      if ($('fetchTexts') === task) {
        $('textProgress').max = total;
        $('textProgress').value = n;
        $('loading').textContent = fmt(n) + ' of ' + fmt(total) + ' volumes ready';
      }
    });
    if ($('fetchTexts') !== task || !$('modal').open) return false;
    $('modal').close();
    return true;
  } catch {
    if ($('fetchTexts') === task && $('modal').open)
      task.innerHTML =
        '<h2>Some texts are unavailable</h2><p>Reconnect to the internet and try again. Search results will include every text once the download finishes.</p>';
    return false;
  }
}

let draft, panelKey, optionLimit;
function enumOptions(names, current, empty = '') {
  return (
    (empty ? '<option value="">' + safe(empty) + '</option>' : '') +
    Object.entries(names)
      .map(
        ([k, v]) =>
          '<option value="' +
          safe(k) +
          '" ' +
          (k === String(current) ? 'selected' : '') +
          '>' +
          safe(v) +
          '</option>'
      )
      .join('')
  );
}
function openFacet(key = 'more') {
  closePop();
  draft = safeFilter(filter);
  const nav = Object.entries(filterSections)
    .map(([k, v]) => '<button data-do="pick:' + k + '">' + v + '<small></small></button>')
    .join('');
  modal(
    '<section id="refine"><div class="cap">Explore the catalogue</div><h2>Filters</h2>' +
      '<div class="refineBody"><nav aria-label="Filter groups">' +
      nav +
      '</nav><select id="groupPicker" aria-label="Filter group">' +
      enumOptions(filterSections, key) +
      '</select>' +
      '<div id="refineContent"></div></div>' +
      '<footer>' +
      action('resetDraft', 'Clear all', 'quiet') +
      action('saveDraft', 'Save search', 'tag') +
      action('apply', 'Show matches', 'cta') +
      '</footer></section>'
  );
  $('groupPicker').onchange = (e) => showFilterPage(e.target.value);
  showFilterPage(key);
}
function flagOptions(keys) {
  return keys
    .map(
      (k) =>
        '<label class="checkRow"><input type="checkbox" data-toggle="' +
        k +
        '" ' +
        (draft[k] ? 'checked' : '') +
        '>' +
        flagLabels[k] +
        '</label>'
    )
    .join('');
}
function fieldControl(label, control) {
  return '<label class="field"><span>' + safe(label) + '</span>' + control + '</label>';
}
function ratingPicker(name, value) {
  return (
    '<select data-param="' +
    name +
    '">' +
    enumOptions(
      {
        0: 'Any rating',
        1: '1 star or more',
        2: '2 stars or more',
        3: '3 stars or more',
        4: '4 stars or more',
        5: '5 stars',
      },
      value
    ) +
    '</select>'
  );
}
function showFilterPage(key) {
  if (!Object.hasOwn(filterSections, key)) return;
  panelKey = key;
  optionLimit = 90;
  $('groupPicker').value = key;
  const content = $('refineContent');
  let html = '<h3>' + filterSections[key] + '</h3>';
  if (key === 'more') {
    html +=
      fieldControl(
        'Search in',
        '<select data-param="scope">' + enumOptions(scopes, draft.scope) + '</select>'
      ) +
      fieldControl(
        'Words or "exact phrase"',
        '<input type="search" data-param="text" aria-label="Search words" maxlength="500" value="' +
          safe(draft.text) +
          '" placeholder="Try time travel">'
      ) +
      '<div class="pair">' +
      ['from', 'to']
        .map((k) =>
          fieldControl(
            k === 'from' ? 'First year' : 'Last year',
            '<input type="number" data-param="' +
              k +
              '" min="' +
              MIN +
              '" max="' +
              MAX +
              '" value="' +
              draft[k] +
              '">'
          )
        )
        .join('') +
      '</div>' +
      '<div class="quickYears">' +
      [
        [MIN, MAX, 'All years'],
        [MIN, 1899, 'Before 1900'],
        [1900, 1949, '1900–49'],
        [1950, 1999, '1950–99'],
        [2000, MAX, 'Since 2000'],
      ]
        .map(([a, b, title]) => action('dates:' + a + '-' + b, title, 'tag'))
        .join('') +
      '</div>' +
      fieldControl(
        'Phrase inside English plots and readings',
        '<input type="search" data-param="inside" maxlength="500" value="' +
          safe(draft.inside) +
          '" placeholder="Search full texts">'
      ) +
      '<p class="minor">Combine filters from different groups to narrow the map and index. Full text search loads every volume.</p>';
  } else if (key === 'journal') {
    html +=
      fieldControl(
        'Reading status',
        '<select data-param="status">' + enumOptions(statusFilters, draft.status, 'All works') + '</select>'
      ) +
      fieldControl('My rating', ratingPicker('stars', draft.stars)) +
      flagOptions(journalFlags) +
      action('pick:folder', ico('folder') + ' Choose folders', 'quiet');
  } else if (key === 'features') {
    html +=
      '<div class="pair">' +
      fieldControl('Open Library rating', ratingPicker('average', draft.average)) +
      fieldControl(
        'Minimum ratings',
        '<input type="number" min="0" max="10000000" data-param="votes" value="' + draft.votes + '">'
      ) +
      '</div>' +
      flagOptions(
        Object.keys(flagLabels).filter(
          (x) => !journalFlags.includes(x) && x !== 'wins' && (x !== 'reading' || expanded)
        )
      );
  } else {
    html +=
      '<input type="search" id="facetSearch" maxlength="200" aria-label="Find ' +
      groups[key].toLowerCase() +
      '" placeholder="Find ' +
      groups[key].toLowerCase() +
      '…">';
    if (key === 'source') html += flagOptions(['wins']);
    if (multiValue.includes(key))
      html +=
        '<label class="checkRow"><input id="matchAll" type="checkbox" ' +
        (draft.all.includes(key) ? 'checked' : '') +
        '>Match all selected ' +
        groups[key].toLowerCase() +
        '</label>';
    html +=
      '<p class="minor">Check to include. Use the minus button to exclude.</p><div id="facetChoices"></div>';
  }
  html += '<div class="formError" id="filterError" role="alert"></div>';
  content.innerHTML = html;
  content.scrollTop = 0;
  content.oninput = (e) => {
    const el = e.target,
      t = el.dataset;
    if (el.id === 'facetSearch') {
      optionLimit = 90;
      drawChoices();
      return;
    }
    if (t.param)
      draft[t.param] =
        typeof draft[t.param] === 'number'
          ? el.value === ''
            ? initialFilter()[t.param]
            : Number(el.value)
          : el.value;
    if (t.toggle) draft[t.toggle] = el.checked;
    if (el.id === 'matchAll')
      draft.all = el.checked ? [...draft.all, key] : draft.all.filter((k) => k !== key);
    if (t.toggle === 'wins') drawChoices();
    if (el.hasAttribute('data-include')) changeChoice(el.dataset.include, false);
    draftSummary();
  };
  if (groupKeys.includes(key)) drawChoices();
  draftSummary();
}
function drawChoices() {
  const key = panelKey,
    needle = normalize($('facetSearch').value);
  const values = key === 'folder' ? [...lib.folders.keys()] : groupValues[key];
  const count = new Map();
  const preview = draft.inside && !Catalogue.complete() ? { ...draft, inside: '' } : draft;
  for (let i = 0; i < W.length; i++)
    if (passes(i, true, preview, key)) {
      for (const x of new Set(groupItems(i, key, draft.wins))) count.set(x, (count.get(x) || 0) + 1);
    }
  const chosen = (x) => draft[key].includes(x) || draft.omit[key].includes(x);
  const matching = values
    .filter((x) => !needle || normalize(groupName(key, x)).includes(needle) || normalize(x) === needle)
    .sort(
      (a, b) =>
        Number(chosen(b)) - Number(chosen(a)) ||
        (['author', 'tag', 'source'].includes(key) ? (count.get(b) || 0) - (count.get(a) || 0) : 0)
    );
  $('facetChoices').innerHTML =
    matching
      .slice(0, optionLimit)
      .map((x) => {
        const title = safe(groupName(key, x)),
          no = draft.omit[key].includes(x);
        return (
          '<div class="facetChoice ' +
          (no ? 'negative' : '') +
          '"><label><input type="checkbox" data-include="' +
          safe(x) +
          '" ' +
          (draft[key].includes(x) ? 'checked' : '') +
          '>' +
          (key === 'cluster' ? dot({ cluster: x }) : '') +
          '<span>' +
          title +
          '</span><small>' +
          fmt(count.get(x) || 0) +
          '</small></label>' +
          '<button data-exclude="' +
          safe(x) +
          '" title="Exclude ' +
          title +
          '" aria-label="Exclude ' +
          title +
          '" aria-pressed="' +
          no +
          '">' +
          ico('minus') +
          '</button></div>'
        );
      })
      .join('') +
    (matching.length > optionLimit ? action('moreChoices', 'Show more', 'quiet') : '') +
    (!matching.length ? '<p class="empty">No matching options.</p>' : '');
}
function changeChoice(x, minus) {
  const key = panelKey,
    has = (minus ? draft.omit : draft)[key].includes(x);
  for (const set of [draft, draft.omit]) set[key] = set[key].filter((a) => a !== x);
  if (!has) (minus ? draft.omit : draft)[key].push(x);
  const el = $$('#facetChoices [data-include]').find((el) => el.dataset.include === x);
  if (el) {
    el.checked = draft[key].includes(x);
    const row = el.closest('.facetChoice'),
      no = draft.omit[key].includes(x);
    row.classList.toggle('negative', no);
    row.querySelector('button').setAttribute('aria-pressed', String(no));
  }
  draftSummary();
}
function draftSummary() {
  const error = $('filterError');
  error.textContent =
    !Number.isInteger(draft.from) ||
    !Number.isInteger(draft.to) ||
    draft.from < MIN ||
    draft.to > MAX ||
    draft.from > draft.to
      ? 'Enter years in order between ' + MIN + ' and ' + MAX + '.'
      : !Number.isInteger(draft.votes) || draft.votes < 0 || draft.votes > 10000000
        ? 'Enter a valid minimum number of ratings.'
        : '';
  const chips = filterChips(draft);
  $$('nav button', $('refine')).forEach((b) => {
    const k = b.dataset.do.split(':')[1];
    b.classList.toggle('on', k === panelKey);
    const n = chips.filter(
      (c) =>
        k ===
        (groupKeys.includes(c.key)
          ? c.key
          : c.key === 'wins'
            ? 'source'
            : ['text', 'inside', 'years'].includes(c.key)
              ? 'more'
              : ['status', 'stars', ...journalFlags].includes(c.key)
                ? 'journal'
                : 'features')
    ).length;
    b.querySelector('small').textContent = n || '';
  });
  const apply = $('refine').querySelector('[data-do="apply"]');
  let label = 'Show matches';
  if (!error.textContent) {
    if (draft.inside && !Catalogue.complete()) label = 'Search all texts';
    else {
      let n = 0;
      for (let i = 0; i < W.length; i++) if (passes(i, true, draft)) n++;
      label = 'Show ' + counts(n, 'work');
    }
  }
  apply.textContent = label;
  apply.disabled = !!error.textContent;
  $('refine').querySelector('[data-do="saveDraft"]').disabled = !!error.textContent || !chips.length;
}
async function applyDraft(save = false) {
  if ($('filterError').textContent) return;
  const next = safeFilter(draft);
  if (next.inside && !(await ensureTexts())) return;
  applyFilter(next);
  if (save) saveSearch();
}
