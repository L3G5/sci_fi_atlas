const cvs = $('chart'),
  g = cvs.getContext('2d');
let width = 0,
  height = 0,
  dpr = 1,
  scale = 1,
  sy = 1,
  zoom = 1,
  camX = 600,
  camY = 402,
  origin = [0, 0],
  positions = [],
  labels = [],
  pending = false,
  layoutOrder = [],
  edges = [],
  mapHover = -1,
  autoMove = 0;
const byRank = (a, b) => W[b].importance - W[a].importance || a - b;
function refreshSky() {
  layoutOrder = selection.slice().sort(byRank);
  edges = [];
  for (let i of selection) {
    let seen = 0;
    for (let [j] of W[i].near) {
      if (!showing.has(j)) continue;
      const a = W[i],
        b = W[j],
        dist = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]);
      if (((dist < 183 && a.cluster === b.cluster) || (dist < 214 && a.importance > 9)) && seen < 3) {
        edges.push([i, j, dist]);
        seen++;
      }
    }
  }
  redraw();
}
function prepare(c, w, h) {
  let px = Math.min(window.devicePixelRatio || 1, 2.5);
  let a = Math.max(1, Math.round(w * px)),
    b = Math.max(1, Math.round(h * px));
  if (c.width !== a || c.height !== b) {
    c.width = a;
    c.height = b;
  }
  let ctx = c.getContext('2d');
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}
function measure() {
  width = cvs.clientWidth;
  height = cvs.clientHeight;
  scale = Math.max(0.05, Math.min((width - 16) / 1200, (height - 78) / 810));
  sy = width < 670 ? clamp((height - 118) / (scale * 810), 1, 1.76) : 1;
  origin = [width / 2, height / 2 + 23];
  if (shortScreen()) {
    const usableH = Math.max(92, height - 51);
    scale = Math.min((width - 98) / 1200, usableH / 402);
    sy = Math.min(1, usableH / (scale * 810));
    origin = [width / 2 - 6, height / 2 + 13];
  }
}
function shortScreen() {
  return height < 340 && width > 360 && window.innerHeight <= 535;
}
const proj = (x, y) => [origin[0] + (x - camX) * scale * zoom, origin[1] + (y - camY) * scale * zoom * sy];
const inverse = (x, y) => [
  (x - origin[0]) / (scale * zoom) + camX,
  (y - origin[1]) / (scale * zoom * sy) + camY,
];
function redraw() {
  if (!pending) {
    pending = true;
    requestAnimationFrame(paint);
  }
}
const within = ([x, y], m) => x >= -m && x <= width + m && y >= -m && y <= height + m;
function paint() {
  $('stopRoute').hidden = !pathNodes.length;
  $('surprise').hidden = !!pathNodes.length;
  pending = false;
  if (view !== 'map' || !cvs.clientWidth) return;
  measure();
  prepare(cvs, width, height);
  const z = scale * zoom,
    small = width < 580 || shortScreen();
  g.fillStyle = '#080e18';
  g.fillRect(0, 0, width, height);
  const texture = backdrop(),
    s = Math.max(width / 1440, height / 980) * Math.min(1.55, 1 + 0.1 * (zoom - 1));
  g.drawImage(
    texture,
    (width - 1440 * s) / 2 + (600 - camX) * s * 0.1,
    (height - 980 * s) / 2 + (405 - camY) * s * 0.1,
    1440 * s,
    980 * s
  );
  labels = [];
  positions = W.map((d) => proj(...d.pos));
  const featured = hover >= 0 ? hover : active;
  const on = featured >= 0 && showing.has(featured);
  const neighborhood = new Set(on ? W[featured].near.map((v) => v[0]) : []);
  g.save();
  const grouped = new Map();
  for (let i of selection) {
    let d = W[i];
    if (!grouped.has(d.cluster)) grouped.set(d.cluster, []);
    grouped.get(d.cluster).push(i);
  }
  for (let [k, list] of grouped) {
    const [, col, cx, cy] = C[k];
    let [x, y] = proj(cx, cy);
    if (within([x, y], 230 * z)) {
      g.save();
      g.translate(x, y);
      g.scale(1, 0.76);
      const R = clamp(210 * z, 64, 410);
      glow(g, 0, 0, R, [col + '0d', col + '08', col + '00']);
      g.restore();
    }
  }
  g.lineWidth = small ? 0.55 : 0.7;
  g.globalCompositeOperation = 'lighter';
  for (let [i, j, dist] of edges) {
    let a = positions[i],
      b = positions[j];
    if (!within(a, 50) && !within(b, 50)) continue;
    g.globalAlpha = clamp((1 - dist / 215) * (0.12 + 0.028 * zoom), 0.025, 0.24);
    g.strokeStyle = C[W[i].cluster][1];
    line(g, ...a, ...b);
  }
  g.globalAlpha = 1;
  let visible = layoutOrder.filter((i) => within(positions[i], 10));
  for (let idx = visible.length - 1; idx >= 0; idx--) {
    const i = visible[idx],
      d = W[i],
      [x, y] = positions[i],
      col = C[d.cluster][1];
    const prominent = d.importance >= 9,
      select = i === featured,
      lit = neighborhood.has(i) && on;
    let r = clamp(
      (1.14 + Math.min(2.9, d.importance * 0.135) + ((i * 37) % 29) * 0.025) * Math.pow(z, 0.3),
      small ? 0.78 : 1,
      6.25
    );
    if (small && zoom < 1.5) r *= 0.77;
    if (lit) r += 0.72;
    if (select) r = Math.max(4.4, r + 1.05);
    if (prominent || select || lit || z > 1.2) {
      glow(g, x, y, r * (select ? 6 : 3.7), [
        col + (select ? '96' : '59'),
        col + (select ? '3a' : '19'),
        col + '00',
      ]);
    }
    g.globalAlpha =
      select || lit
        ? 1
        : clamp(0.58 + Math.min(d.importance, 12) * 0.023 + ((i * 19) % 11) * 0.021, 0.35, 0.98);
    g.fillStyle = col;
    circle(g, x, y, r);
    if (prominent || lit || select) {
      g.fillStyle = '#ffffffbe';
      circle(g, x, y, r * 0.5);
    }
    g.globalAlpha = 1;
  }
  g.globalCompositeOperation = 'source-over';
  if (on) {
    let start = positions[featured],
      col = C[W[featured].cluster][1],
      n = 0;
    for (let [idx] of W[featured].near) {
      if (!showing.has(idx) || n >= 5) continue;
      let p = positions[idx];
      if (!within(p, 2)) continue;
      n++;
      let [x, y] = start,
        [u, v] = p,
        dist = Math.hypot(x - u, y - v);
      if (dist > Math.max(width, height) * 0.84 || !within(start, 30)) continue;
      g.lineWidth = 1.15;
      g.strokeStyle = col + '92';
      g.setLineDash(dist > 130 ? [3, 4] : []);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + u) / 2 - (v - y) * 0.105, (y + v) / 2 + (u - x) * 0.105, u, v);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = C[W[idx].cluster][1] + 'a5';
      g.lineWidth = 0.9;
      g.beginPath();
      g.arc(u, v, 5.8, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.restore();
  for (let i of new Set([active, hover])) {
    if (i < 0 || !showing.has(i) || !within(positions[i], 20)) continue;
    let [x, y] = positions[i],
      col = C[W[i].cluster][1];
    g.strokeStyle = i === active ? '#ffe6b2' : col;
    g.lineWidth = 1.25;
    g.beginPath();
    g.arc(x, y, 10.3, 0, Math.PI * 2);
    g.stroke();
    if (i === active) {
      g.beginPath();
      g.strokeStyle = col + '58';
      g.arc(x, y, 14.5, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#fff1cd';
      circle(g, x, y, 4);
    }
  }
  if (pathNodes.length) {
    g.save();
    g.fillStyle = '#060b17aa';
    g.fillRect(0, 0, width, height);
    g.restore();
    spaceRoute();
    showRoute(g);
  }
  const tools = $('maptools');
  const boxes = shortScreen()
    ? [
        [0, 0, Math.min(width, 440), 44],
        [0, 0, 150, 65],
        [width - 52, height - 119, width, height],
        [0, height - 45, $('lower').offsetWidth + 12, height],
      ]
    : [
        [0, 0, Math.min(604, width), 70],
        [0, 0, 232, 96],
        [width - 64, height - 132, width, height],
        [0, height - 56, $('lower').offsetWidth + 30, height],
      ];
  boxes.push([tools.offsetLeft - 4, tools.offsetTop - 4, width, height]);
  function reserve(x, y, w, h, pad = 5) {
    let b = [x - pad, y - pad, x + w + pad, y + h + pad];
    if (
      b[0] < 2 ||
      b[1] < 2 ||
      b[2] > width - 2 ||
      b[3] > height - 2 ||
      boxes.some((c) => c[2] > b[0] && b[2] > c[0] && c[3] > b[1] && b[3] > c[1])
    )
      return false;
    boxes.push(b);
    return true;
  }
  function lettering(s, x, y, col, font, align = 'center', outline = 4.4) {
    g.font = font;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = outline;
    g.strokeStyle = '#0a1220ee';
    g.strokeText(s, x, y);
    g.fillStyle = col;
    g.fillText(s, x, y);
  }
  function workLabel(i, must = false) {
    if (i < 0 || !showing.has(i)) return false;
    let d = W[i],
      [x, y] = positions[i];
    if (!within([x, y], 0)) return false;
    const title = mapTitle(d),
      focus = i === active || i === hover;
    const fs = clamp((small ? 10.5 : 11.4) + Math.log2(zoom) * 0.53 + (focus ? 1.45 : 0), 10.3, 15);
    const font = (focus ? '580 ' : '455 ') + fs + 'px Atlas, sans-serif';
    g.font = font;
    let w = g.measureText(title).width;
    if (w > (must ? width * 0.84 : Math.min(width * 0.39, 130 + zoom * 22))) return false;
    let h = fs + 3,
      dx = focus || pathNodes.includes(i) ? 21 : 7.6,
      dy = focus || pathNodes.includes(i) ? 21 : 9;
    let opts = [
      [x + dx, y - h / 2],
      [x - dx - w, y - h / 2],
      [x - w / 2, y + dy],
      [x - w / 2, y - h - dy],
    ];
    for (let [u, v] of opts)
      if (reserve(u, v, w, h, focus ? 5 : 3.5)) {
        if (focus) {
          g.fillStyle = '#101722ee';
          g.strokeStyle = C[d.cluster][1] + '9a';
          g.lineWidth = 0.8;
          g.beginPath();
          g.roundRect(u - 6, v - 3, w + 12, h + 6, 5);
          g.fill();
          g.stroke();
        }
        lettering(title, u, v + h / 2 + 1, focus ? '#ffe5b8' : '#d2dce9', font, 'left', 3.8);
        labels.push({ x: u - 4, y: v - 3, w: w + 8, h: h + 6, i });
        return true;
      }
    return false;
  }
  if (!$('mapBadges').hidden) {
    const f = $('mapBadges');
    boxes.push([f.offsetLeft, f.offsetTop, f.offsetLeft + f.offsetWidth, f.offsetTop + f.offsetHeight]);
  }
  if (pathNodes.length) {
    for (let i of pathNodes) {
      if (!showing.has(i)) continue;
      let [x, y] = positions[i];
      boxes.push([x - 12, y - 12, x + 12, y + 12]);
    }
    pathNodes.forEach((i) => workLabel(i, true));
  }
  if (!pathNodes.includes(active)) workLabel(active, true);
  if (hover !== active) workLabel(hover, true);
  if (pathNodes.length) return;
  if (!mapPrefs.labels) return;
  if (zoom < 2.38) {
    for (let [k, list] of grouped) {
      let [name, col, cx, cy] = C[k],
        count = list.length;
      if (count < 2) continue;
      let [x, y] = proj(cx, cy);
      let fs = clamp(width / 88, small ? 9 : 10.8, 13);
      if (zoom > 1.3) fs += 0.8;
      let title = name.toUpperCase(),
        font = '570 ' + fs + 'px Atlas, sans-serif';
      g.font = font;
      g.letterSpacing = (small ? 1.05 : 1.65) + 'px';
      let w = g.measureText(title).width,
        h = fs + 5;
      const offset = Math.min(61, 74 * z * sy);
      let u = clamp(x - w / 2, 9, width - w - 9);
      let ys = [y - offset, y + offset, y - offset * 0.36, y + offset * 0.36, y - offset - 24];
      for (let v of ys) {
        if (Math.abs(u + w / 2 - x) > 45) break;
        if (!reserve(u, v - h / 2, w, h, 5)) continue;
        lettering(title, u + w / 2, v, col, font, 'center', 6);
        labels.push({ x: u, y: v - h / 2, w, h, theme: k });
        break;
      }
      g.letterSpacing = '0px';
    }
  }
  let limit = clamp(Math.round(((width * height) / (small ? 21000 : 21100)) * Math.pow(zoom, 0.7)), 5, 130),
    numText = 0;
  for (let i of visible) {
    if (i === hover || i === active || pathNodes.includes(i)) continue;
    if (numText >= limit || (shortScreen() && height < 205 && zoom < 1.2)) break;
    if (workLabel(i)) numText++;
  }
}
function fitMap() {
  zoom = 1;
  camX = 600;
  camY = 402;
  autoMove++;
  redraw();
}
function slideTo(x, y, z) {
  let a = camX,
    b = camY,
    c = zoom,
    id = ++autoMove,
    t0 = performance.now();
  function step(t) {
    if (id !== autoMove) return;
    let p = motion.matches ? 1 : clamp((t - t0) / 330, 0, 1);
    p = 1 - (1 - p) ** 3;
    camX = a + (x - a) * p;
    camY = b + (y - b) * p;
    zoom = c + (z - c) * p;
    redraw();
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
function reveal(i) {
  if (view !== 'map' || i < 0) return;
  if (pathNodes.includes(i) && within(positions[i] || [-1, -1], -30)) return;
  measure();
  let [x, y] = W[i].pos,
    p = proj(x, y);
  if (zoom > 1.17 || !within(p, -80)) slideTo(x, y, Math.max(1.85, zoom));
}
function zoomTo(f, x = origin[0], y = origin[1]) {
  const p = inverse(x, y);
  zoom = clamp(f, 0.65, 16);
  autoMove++;
  camX = clamp(p[0] - (x - origin[0]) / (zoom * scale), -40, 1240);
  camY = clamp(p[1] - (y - origin[1]) / (zoom * scale * sy), -30, 842);
  if (zoom <= 1) {
    camX = 600;
    camY = 402;
  }
  redraw();
}
function coords(e) {
  let r = cvs.getBoundingClientRect();
  return [e.clientX - r.x, e.clientY - r.y];
}
function pick(x, y, rad = 10) {
  if (pathNodes.length) {
    let closest = null,
      limit = Math.max(rad, 13);
    for (let i of pathNodes) {
      if (!showing.has(i) || !positions[i]) continue;
      let d = Math.hypot(x - positions[i][0], y - positions[i][1]);
      if (d < limit) {
        closest = { i };
        limit = d;
      }
    }
    if (closest) return closest;
  }
  for (let b of labels) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return b;
  if (pathNodes.length) return null;
  let v = -1,
    r = rad * rad;
  for (let i of selection) {
    if (!positions[i]) continue;
    let a = positions[i][0] - x,
      b = positions[i][1] - y,
      d = a * a + b * b;
    if (d < r) {
      r = d;
      v = i;
    }
  }
  return v < 0 ? null : { i: v };
}
function vanish() {
  hover = -1;
  $('tips').hidden = true;
  cvs.style.cursor = 'grab';
  redraw();
}
function point(x, y) {
  let hit = pick(x, y, 8),
    i = hit?.i ?? -1;
  if (i !== hover) {
    hover = i;
    redraw();
  }
  cvs.style.cursor = hit ? 'pointer' : 'grab';
  let el = $('tips');
  el.hidden = !hit;
  if (!hit) return;
  if (i >= 0) {
    let d = W[i];
    el.innerHTML =
      '<strong>' +
      safe(d.title) +
      '</strong><small>' +
      safe(d.author) +
      ' · ' +
      d.year +
      '</small><div class="minor" style="color:' +
      C[d.cluster][1] +
      '">' +
      safe(C[d.cluster][0]) +
      '</div>' +
      tipDetails(i);
  } else {
    el.innerHTML = '<strong>' + safe(C[hit.theme][0]) + '</strong><small>Zoom into this theme</small>';
  }
  let left = x + 17,
    top = y - el.offsetHeight - 14;
  el.style.left =
    clamp(left + el.offsetWidth > width ? x - el.offsetWidth - 16 : left, 6, width - el.offsetWidth - 6) +
    'px';
  el.style.top = clamp(top < 7 ? y + 17 : top, 7, height - el.offsetHeight - 7) + 'px';
}
let drag = null,
  touches = new Map(),
  pinch = 0;
cvs.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  closePop();
  autoMove++;
  let p = coords(e);
  cvs.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, p);
  vanish();
  cvs.style.cursor = 'grabbing';
  drag = { p, x: camX, y: camY, move: touches.size > 1 };
  if (touches.size === 2) {
    let [a, b] = touches.values();
    pinch = Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
});
cvs.addEventListener('pointermove', (e) => {
  let [x, y] = coords(e);
  if (!drag) {
    if (e.pointerType !== 'touch') point(x, y);
    return;
  }
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, [x, y]);
  if (touches.size > 1) {
    let [a, b] = touches.values(),
      dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (pinch) zoomTo((zoom * dist) / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    pinch = dist;
    drag.move = true;
    return;
  }
  let dx = x - drag.p[0],
    dy = y - drag.p[1];
  if (Math.hypot(dx, dy) > 4 || drag.move) {
    drag.move = true;
    camX = clamp(drag.x - dx / (scale * zoom), -40, 1240);
    camY = clamp(drag.y - dy / (scale * zoom * sy), -30, 842);
    redraw();
  }
});
cvs.addEventListener('pointerleave', () => {
  if (!drag) vanish();
});
function pointerEnd(e) {
  if (!drag) return;
  touches.delete(e.pointerId);
  if (touches.size) {
    drag = { p: touches.values().next().value, x: camX, y: camY, move: true };
    pinch = 0;
    return;
  }
  if (!drag.move && e.type === 'pointerup') {
    let h = pick(...coords(e), e.pointerType === 'touch' ? 18 : 11);
    if (h?.theme) {
      let [, , x, y] = C[h.theme];
      slideTo(x, y, 2.65);
    } else if (h) openFromAtlas(h.i, e, true);
  }
  drag = null;
  vanish();
}
cvs.addEventListener('auxclick', (e) => {
  if (e.button !== 1) return;
  e.preventDefault();
  const hit = pick(...coords(e), 11);
  if (hit?.i !== undefined) addBehind([hit.i]);
});
cvs.addEventListener('mousedown', (e) => {
  if (e.button === 1) e.preventDefault();
});
cvs.addEventListener('pointerup', pointerEnd);
cvs.addEventListener('pointercancel', pointerEnd);
cvs.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    vanish();
    zoomTo(zoom * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 17 : 1), -200, 200) * 0.0017), ...coords(e));
  },
  { passive: false }
);
function moveArrow(key) {
  const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  if (!d) return;
  let [x, y] = W[hover >= 0 ? hover : active >= 0 ? active : DEFAULT].pos;
  let i = -1,
    best = 1e8;
  for (let j of selection) {
    let [u, v] = W[j].pos,
      dx = u - x,
      dy = v - y,
      c = dx * d[0] + dy * d[1],
      dist = Math.hypot(dx, dy);
    if (c <= 0) continue;
    let score = dist ** 2 / c;
    if (score < best) {
      best = score;
      i = j;
    }
  }
  if (i < 0) return;
  hover = i;
  announce(qual(W[i]));
  redraw();
  if (!within(positions[i], -25)) slideTo(...W[i].pos, zoom);
}
let EARLY = 0;
function yearX(yr) {
  return EARLY
    ? yr <= 1840
      ? (EARLY * (yr - MIN)) / (1840 - MIN)
      : EARLY + ((1 - EARLY) * (yr - 1840)) / (MAX - 1840)
    : (yr - MIN) / (MAX - MIN);
}
function xYear(f) {
  return Math.round(
    EARLY
      ? f < EARLY
        ? MIN + ((1840 - MIN) * f) / EARLY
        : 1840 + ((MAX - 1840) * (f - EARLY)) / (1 - EARLY)
      : MIN + (MAX - MIN) * f
  );
}
function setHist() {
  EARLY = MIN < 1840 ? 0.12 : 0;
  const release = () => {
    if (timelineDragging)
      setTimeout(() => {
        timelineDragging = false;
        applyFilter({ ...filter });
      }, 0);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  for (let k of ['from', 'to']) {
    const el = $(k);
    el.min = 0;
    el.max = 10000;
    el.step = 1;
    const change = (year) => {
      filter[k] = clamp(Math.round(year), k === 'from' ? MIN : filter.from, k === 'to' ? MAX : filter.to);
      if (timelineDragging) update();
      else applyFilter({ ...filter });
    };
    el.addEventListener('pointerdown', () => {
      timelineDragging = true;
    });
    el.addEventListener('input', () => change(xYear(+el.value / 10000)));
    el.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 1;
      const moves = {
        ArrowLeft: -step,
        ArrowDown: -step,
        ArrowRight: step,
        ArrowUp: step,
        PageUp: 10,
        PageDown: -10,
      };
      if (e.key === 'Home' || e.key === 'End' || e.key in moves) {
        e.preventDefault();
        change(e.key === 'Home' ? MIN : e.key === 'End' ? MAX : filter[k] + moves[e.key]);
      }
    });
  }
}
function drawHist(years) {
  let e = $('bars'),
    w = e.clientWidth,
    h = e.clientHeight;
  if (!w) return;
  let c = prepare(e, w, h);
  if (!years) years = W.map((d, i) => (passes(i, false) ? d.year : 0)).filter(Boolean);
  let bins = Math.min(167, Math.floor(w / 4)),
    counts = new Uint16Array(bins);
  for (let y of years) counts[clamp(Math.floor(yearX(y) * bins), 0, bins - 1)]++;
  let largest = Math.max(...counts, 1);
  for (let j = 0; j < bins; j++) {
    let fraction = (j + 0.5) / bins,
      x = (j * w) / bins,
      bh = counts[j] ? Math.max(2, Math.sqrt(counts[j] / largest) * h) : 1;
    c.fillStyle = fraction >= yearX(filter.from) && fraction <= yearX(filter.to) ? '#9eabbeab' : '#7584993d';
    c.fillRect(x, h - bh, Math.max(1, w / bins - 1.45), bh);
  }
  let ticks =
    w > 520
      ? [MIN, 1850, 1900, 1925, 1950, 1975, 2000, MAX]
      : w > 340
        ? [MIN, 1900, 1950, 2000, MAX]
        : [MIN, 1900, 1960, MAX];
  let last = -100;
  $('ticks').innerHTML = ticks
    .filter((t) => {
      let x = yearX(t) * w;
      if (t === MAX) return true;
      if (x - last < 38 || w - x < 39 || x < 0) return false;
      last = x;
      return true;
    })
    .map((t) => '<span style="left:' + yearX(t) * 100 + '%">' + t + '</span>')
    .join('');
  for (let k of ['from', 'to']) {
    $(k).value = yearX(filter[k]) * 10000;
    $(k).setAttribute('aria-valuetext', filter[k]);
  }
  $('from').style.zIndex = filter.from === MAX ? '2' : '1';
  $('to').style.zIndex = filter.from === MAX ? '1' : '2';
}
