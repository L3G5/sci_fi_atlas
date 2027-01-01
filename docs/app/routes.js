let pathNodes = [],
  pathSeed = -1,
  linksGraph;
function addEdge(a, b, why, weight) {
  if (a === b || a < 0 || b < 0) return;
  for (let [s, t] of [
    [a, b],
    [b, a],
  ]) {
    let old = linksGraph[s].get(t);
    if (!old || old.weight > weight) linksGraph[s].set(t, { weight, why });
  }
}
function constructGraph() {
  linksGraph = W.map(() => new Map());
  W.forEach((r, i) => {
    if (!inEdition(i)) return;
    r.near.forEach(([j, why], n) =>
      addEdge(
        i,
        j,
        why,
        1.5 + n * 0.065 - (why.includes('Editorial comparison') ? 0.4 : 0) - (why.length >= 3 ? 0.22 : 0)
      )
    );
    (r.across || []).forEach(([j, why], n) => addEdge(i, j, why, 2.2 + n * 0.07));
  });
}
function route(start, end) {
  if (!linksGraph) constructGraph();
  const dist = new Float64Array(W.length).fill(Infinity),
    from = new Int32Array(W.length).fill(-1),
    pool = new Set([start]);
  dist[start] = 0;
  while (pool.size) {
    let u = -1,
      best = Infinity;
    for (let i of pool)
      if (dist[i] < best) {
        u = i;
        best = dist[i];
      }
    if (u < 0 || u === end) break;
    pool.delete(u);
    for (let [v, e] of linksGraph[u]) {
      let next = best + e.weight;
      if (next < dist[v]) {
        dist[v] = next;
        from[v] = u;
        pool.add(v);
      }
    }
  }
  if (!isFinite(dist[end])) return [];
  let list = [];
  for (let i = end; i !== -1; i = from[i]) list.unshift(i);
  return list;
}
function newRoute() {
  pathSeed = active;
  modal(
    '<div class="help"><span class="cap">Reading path</span><h2>From ' +
      safe(W[active].title) +
      '</h2><p>Choose another work. The atlas will look for a short path through shared ideas and close comparisons across the whole collection.</p><input type="search" style="width:100%;font-size:16px" id="toWork" placeholder="Search for a destination" aria-label="Search for a destination"><div id="routeHits"></div></div>'
  );
  const show = () => {
    let q = $('toWork').value,
      results = [];
    if (q)
      results = W.map((d, i) => i)
        .filter((i) => i !== pathSeed && inEdition(i) && includes(i, q))
        .sort(
          (a, b) => (searchKeys[b][0] === normalize(q)) - (searchKeys[a][0] === normalize(q)) || byRank(a, b)
        )
        .slice(0, 9);
    else
      results = [
        ...new Set(
          (W[pathSeed].across || [])
            .map(([j]) => j)
            .concat(
              W.map((x, i) => i)
                .filter((i) => i !== pathSeed && inEdition(i))
                .sort(byRank)
                .slice(0, 9)
            )
        ),
      ].slice(-6);
    $('routeHits').innerHTML =
      '<br>' +
      (results.length
        ? results.map((i) => relation(i).replace('data-work', 'data-dest')).join('')
        : '<p>No matching destination.</p>');
  };
  $('toWork').oninput = show;
  show();
  $('toWork').focus();
}
function makePath(dest) {
  let p = route(pathSeed, dest);
  if (!p.length) {
    $('routeHits').innerHTML = '<div class="note">No path was found between these works. Try another.</div>';
    return;
  }
  guideIndex = -1;
  pathNodes = p;
  $('modal').close();
  filter = initialFilter();
  active = pathSeed;
  tab = 'near';
  collapsed = mq.matches;
  setView('map');
  fitRoute();
}
function clearPath() {
  guideIndex = -1;
  pathNodes = [];
  fitMap();
  if (active >= 0 && view !== 'sources') renderTab(tab, false);
  redraw();
}
function pathHTML() {
  if (!pathNodes.length) return '';
  if (guideIndex !== -1) {
    const tour = tours[guideIndex],
      n = pathNodes.indexOf(active);
    return (
      '<div class="inlinecard route"><div class="readlabel"><span class="cap">Reading path</span>' +
      action('clearPath', 'Clear', 'quiet') +
      '</div>' +
      action('previewTour:' + guideIndex, safe(tour.title) + ' ' + ico('arrow'), 'tourLink') +
      (n >= 0 ? '<p>' + safe(tour.stages[n].body) + '</p>' : '') +
      pathNodes
        .map(
          (i, n) =>
            '<div class="routeStep ' +
            (active === i ? 'here' : '') +
            '"><span>' +
            String(n + 1).padStart(2, '0') +
            '</span>' +
            relation(i, []).replace('data-work', 'data-via') +
            '</div>'
        )
        .join('') +
      '</div>'
    );
  }
  return (
    '<div class="inlinecard route"><div class="readlabel"><span class="cap">Reading path</span>' +
    action('clearPath', 'Clear', 'quiet') +
    '</div>' +
    pathNodes
      .map(
        (i, n) =>
          '<div class="routeStep"><span>' +
          String(n + 1).padStart(2, '0') +
          '</span>' +
          relation(i, n ? linksGraph[pathNodes[n - 1]].get(i).why : []).replace('data-work', 'data-via') +
          '</div>'
      )
      .join('') +
    '</div>'
  );
}
function fitRoute() {
  const route = pathNodes.length > 0;
  const ids = route ? pathNodes : selection;
  if (!ids.length || (!route && ids.length === editionCount()) || view !== 'map') return fitMap();
  measure();
  autoMove++;
  let xs = ids.map((i) => W[i].pos[0]),
    ys = ids.map((i) => W[i].pos[1]);
  let left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  let side = Math.min(width * 0.18, 94),
    north = shortScreen() ? 56 : 104,
    south = shortScreen() ? 46 : 79;
  zoom = clamp(
    Math.min(
      (width - 2 * side) / (scale * Math.max(1, right - left)),
      (height - north - south) / (scale * sy * Math.max(1, bottom - top))
    ),
    0.55,
    route ? 9 : 4.3
  );
  camX = (right + left) / 2 + (origin[0] - (width - 30) / 2) / (zoom * scale);
  camY = (bottom + top) / 2 + (origin[1] - (north + height - south) / 2) / (zoom * scale * sy);
  redraw();
}
function spaceRoute() {
  // Shift only the numbered map pins. Thin leaders point back to the underlying star.
  const ids = pathNodes.filter((i) => showing.has(i) && within(positions[i], 14));
  const pts = ids.map((i) => positions[i].slice());
  const gap = mq.matches ? 32 : 29;
  for (let n = 0; n < 80; n++) {
    let moving = false;
    for (let i = 0; i < ids.length; i++) {
      let p = pts[i];
      for (let j = 0; j < i; j++) {
        let q = pts[j],
          dx = q[0] - p[0],
          dy = q[1] - p[1],
          dist = Math.hypot(dx, dy);
        if (dist >= gap - 0.01) continue;
        if (dist < 0.01) {
          dx = 0.7;
          dy = 0.7;
          dist = 1;
        }
        const r = ((gap - dist) * 0.53) / dist;
        p[0] -= dx * r;
        p[1] -= dy * r;
        q[0] += dx * r;
        q[1] += dy * r;
        moving = true;
      }
      p[0] = clamp(p[0], 15, width - 15);
      p[1] = clamp(p[1], 15, height - 15);
      if (p[0] > width - 68 && p[1] > height - 145) p[0] = width - 68;
      if (p[0] < $('lower').offsetWidth + 40 && p[1] > height - (shortScreen() ? 55 : 71))
        p[1] = height - (shortScreen() ? 55 : 71);
      if (p[1] < (shortScreen() ? 49 : 82) && p[0] < Math.min(width, 615)) p[1] = shortScreen() ? 49 : 82;
    }
    if (!moving) break;
  }
  for (let k = 0; k < ids.length; k++) {
    const i = ids[k],
      p = positions[i];
    if (Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]) > 3) {
      g.save();
      g.strokeStyle = '#f9d596aa';
      g.lineWidth = 0.9;
      line(g, ...p, ...pts[k]);
      g.restore();
    }
    positions[i] = pts[k];
  }
}

function showRoute(g) {
  for (let n = 1; n < pathNodes.length; n++) {
    const a = pathNodes[n - 1],
      b = pathNodes[n];
    if (!showing.has(a) || !showing.has(b)) continue;
    const [x, y] = positions[a],
      [u, v] = positions[b];
    g.save();
    g.strokeStyle = '#f8ce91';
    g.lineWidth = 1.8;
    g.setLineDash([6, 3]);
    g.shadowColor = '#ffc877';
    g.shadowBlur = 6;
    line(g, x, y, u, v);
    g.restore();
  }
  for (let n = 0; n < pathNodes.length; n++) {
    let i = pathNodes[n];
    if (!showing.has(i)) continue;
    let [x, y] = positions[i];
    if (active === i) {
      g.beginPath();
      g.lineWidth = 1.5;
      g.strokeStyle = '#fff4da';
      g.arc(x, y, 13.3, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = '#f5d59f';
    circle(g, x, y, 10.5);
    g.fillStyle = '#131b29';
    g.font = '600 11px Atlas';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n + 1), x, y + 0.5);
  }
}
