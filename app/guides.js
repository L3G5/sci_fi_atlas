// Editorial sequences are distinct from machine-suggested paths.
let tours;
function initGuides() {
  tours = bundle.guides
    .map(({ title, summary, stops }) => {
      const stages = stops
        .map(([t, a, y, body]) => {
          let cand = W.map((d, i) => [d, i]).filter(
            ([d]) => normalize(t) === normalize(d.title) && normalize(a) === normalize(d.author)
          );
          if (!cand.length)
            cand = W.map((d, i) => [d, i]).filter(
              ([d]) => normalize(t) === normalize(d.title) && Math.abs(y - d.year) <= 1
            );
          let i = cand.length
            ? cand.sort(([a], [b]) => Math.abs(a.year - y) - Math.abs(b.year - y))[0][1]
            : -1;
          return { i, body };
        })
        .filter((o) => o.i >= 0);
      return { title, summary, stages };
    })
    .filter((t) => t.stages.length >= 3);
}
let guideIndex = -1;
function tourChooser() {
  const order = tours
    .map((t, k) => k)
    .sort(
      (a, b) => +tours[b].stages.some((x) => x.i === active) - tours[a].stages.some((x) => x.i === active)
    );
  let origin =
    active >= 0
      ? action(
          'newPath',
          ico('constellation') + ' Make a path from ' + safe(W[active].title),
          'tag customPath'
        )
      : '';
  modal(
    '<div id="tourMenu" class="help"><span class="cap">Field guide</span><h2>Reading paths</h2><p>Follow one question across books, periods and languages. Each stop opens the full plot and a close reading.</p>' +
      origin +
      '<div class="tourGrid">' +
      order
        .map((k) => {
          const t = tours[k],
            inks = t.stages.map(({ i }) => C[W[i].cluster][1]);
          return (
            '<button data-do="previewTour:' +
            k +
            '" class="tourTile"><span class="tourLine">' +
            inks.map((c) => '<i style="background:' + c + ';color:' + c + '"></i>').join('') +
            '</span><strong>' +
            safe(t.title) +
            '</strong><small>' +
            t.stages.length +
            ' works · ' +
            unique(t.stages.map(({ i }) => language(W[i].lang))).join(', ') +
            '</small></button>'
          );
        })
        .join('') +
      '</div></div>'
  );
}
function tourDetail(k) {
  let t = tours[k];
  if (!t) return;
  modal(
    '<div class="help" id="tourDetails">' +
      action('tours', ico('back') + ' Reading paths', 'quiet') +
      '<h2>' +
      safe(t.title) +
      '</h2><p>' +
      safe(t.summary) +
      '</p>' +
      action('tour:' + k, 'Trace on the map ' + ico('arrow'), 'cta') +
      action('saveTour:' + k, 'Save all ' + ico('bookmark'), 'quiet') +
      '<div class="tourStops">' +
      t.stages
        .map(({ i, body }, n) => {
          const d = W[i];
          return (
            '<button data-do="tour:' +
            k +
            '-' +
            n +
            '" class="tourStop" style="--hue:' +
            C[d.cluster][1] +
            '"><span>' +
            String(n + 1).padStart(2, '0') +
            '</span><span><strong>' +
            safe(d.title) +
            '</strong><small>' +
            safe(d.author) +
            ' · ' +
            d.year +
            ' · ' +
            safe(language(d.lang)) +
            '</small><span>' +
            safe(body) +
            '</span></span>' +
            ico('next') +
            '</button>'
          );
        })
        .join('') +
      '</div></div>'
  );
}
function showTour(spec) {
  let [k, n] = spec.split('-').map(Number);
  const t = tours[k];
  if (!t) return;
  $('modal').close();
  guideIndex = k;
  pathNodes = t.stages.map((x) => x.i);
  filter = initialFilter();
  setView('map');
  selectWork(pathNodes[n || 0]);
  collapsed = mq.matches && n === undefined;
  renderReader();
  fitRoute();
}
function saveTour(k) {
  const changes = Object.fromEntries(tours[k].stages.map(({ i }) => [memberKey('saved', W[i].id), true]));
  editLibrary(changes);
  let message = 'Bookmarked all ' + tours[k].stages.length + ' works';
  $('tourDetails').querySelector('[data-do^="saveTour"]').innerHTML = ico('check') + ' ' + message;
}
function relatedTours(i) {
  let matching = tours.map((t, k) => [t, k]).filter(([t]) => t.stages.some((x) => x.i === i));
  return matching.length
    ? '<h2>On a reading path</h2>' +
        matching
          .map(([t, k]) => action('previewTour:' + k, safe(t.title) + ' ' + ico('arrow'), 'tourLink'))
          .join('')
    : '';
}
