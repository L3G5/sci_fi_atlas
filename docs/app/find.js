// The English plot and essay are already in the offline data. Only scan them on request.
let concordanceKey = '',
  concordance = new Map();
const textForm = (s) =>
  String(s || '')
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑–—]/g, '-')
    .replace(/[“”]/g, '"')
    .toLowerCase();
function countHits(s, q) {
  let n = 0,
    at = 0;
  const t = textForm(s);
  while ((at = t.indexOf(q, at)) >= 0) {
    n++;
    at += q.length;
  }
  return n;
}
function textMatches(i, query = filter.inside) {
  if (!query) return;
  if (query !== concordanceKey) {
    concordanceKey = query;
    concordance.clear();
    const needle = textForm(query.trim());
    if (needle)
      W.forEach((d, k) => {
        let essay = countHits(d.essay, needle),
          plot = countHits(d.plot, needle);
        if (essay || plot) concordance.set(k, { essay, plot });
      });
  }
  return concordance.get(i);
}
function hitInfo(i) {
  const stats = textMatches(i);
  if (!stats) return '';
  return (
    '<small class="hitbar">' +
    [stats.essay ? 'Reading · ' + fmt(stats.essay) : '', stats.plot ? 'Plot · ' + fmt(stats.plot) : '']
      .filter(Boolean)
      .join(' &nbsp; / &nbsp; ') +
    '</small>'
  );
}
function highlightArticle(root) {
  if (!filter.inside || !root) return;
  const find = textForm(filter.inside.trim());
  if (!find) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const pieces = [];
  for (let node = tw.nextNode(); node; node = tw.nextNode()) pieces.push(node);
  for (const node of pieces) {
    const raw = node.data,
      s = textForm(raw);
    let at = s.indexOf(find),
      offset = 0;
    if (at < 0) continue;
    const temp = document.createDocumentFragment();
    while (at >= 0) {
      const hit = document.createElement('mark');
      hit.textContent = raw.slice(at, at + find.length);
      temp.append(raw.slice(offset, at), hit);
      offset = at + find.length;
      at = s.indexOf(find, offset);
    }
    temp.append(raw.slice(offset));
    node.replaceWith(temp);
  }
}
let currentHit = -1;
function setupFind() {
  const article = $('article');
  currentHit = -1;
  if (!filter.inside || !['overview', 'plot'].includes(tab)) return;
  const body = article.querySelector('.lit');
  highlightArticle(body);
  const n = body?.querySelectorAll('mark').length;
  if (n)
    article
      .querySelector('.readlabel')
      ?.insertAdjacentHTML(
        'afterend',
        '<div data-find><span>' +
          counts(n, 'match', 'es') +
          '</span>' +
          action('prevHit', ico('back'), '', 'Previous match') +
          action('nextHit', 'Next ' + ico('next'), '', 'Next match') +
          '</div>'
      );
}
function jumpToHit(direction) {
  const area = $('readscroll'),
    matches = $$('#article .lit mark');
  if (!area || !matches.length) return;
  if (currentHit >= 0) matches[currentHit]?.classList.remove('current');
  if (currentHit < 0 && direction < 0) currentHit = 0;
  currentHit = (currentHit + direction + matches.length) % matches.length;
  const chosen = matches[currentHit];
  chosen.classList.add('current');
  const progress = currentHit + 1 + ' of ' + matches.length;
  $('article').querySelector('[data-find] span').textContent = progress;
  area.scrollTop +=
    chosen.getBoundingClientRect().top -
    area.getBoundingClientRect().top -
    Math.max(85, area.clientHeight * 0.42);
  announce('Match ' + progress);
}
