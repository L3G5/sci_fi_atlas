function randomFrom(x) {
  let k = x >>> 0;
  return () => {
    k += 0x6d2b79f5;
    let t = Math.imul(k ^ (k >>> 15), 1 | k);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function basis(seed) {
  let r = randomFrom(seed),
    z = new Float32Array(256 * 256);
  for (let i = 0; i < z.length; i++) z[i] = r();
  const p = (x, y) => z[(x & 255) + 256 * (y & 255)],
    curve = (t) => t * t * (3 - 2 * t);
  function n(x, y) {
    let a = Math.floor(x),
      b = Math.floor(y),
      f = curve(x - a),
      g = curve(y - b);
    return (
      (1 - g) * ((1 - f) * p(a, b) + f * p(a + 1, b)) + g * ((1 - f) * p(a, b + 1) + f * p(a + 1, b + 1))
    );
  }
  return (x, y) =>
    n(x, y) * 0.46 +
    n(x * 2.11, y * 2.11) * 0.25 +
    n(x * 4.3, y * 4.3) * 0.15 +
    n(x * 9.17, y * 9.17) * 0.095 +
    n(x * 21, y * 21) * 0.045;
}
function rgb(h) {
  return [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
}
function makeCanvas(w, h) {
  const e = document.createElement('canvas');
  e.width = w;
  e.height = h;
  return e;
}
function circle(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
function glow(g, x, y, r, colors) {
  let z = g.createRadialGradient(x, y, 0, x, y, r);
  colors.forEach((c, i) => z.addColorStop(i / (colors.length - 1), c));
  g.fillStyle = z;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
function line(g, x, y, a, b) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(a, b);
  g.stroke();
}
let skyTexture;
function backdrop() {
  if (skyTexture) return skyTexture;
  const w = 1440,
    h = 980,
    c = makeCanvas(w, h),
    g = c.getContext('2d'),
    rng = randomFrom(4331);
  const small = makeCanvas(720, 490),
    s = small.getContext('2d'),
    im = s.createImageData(720, 490),
    noise = basis(97564);
  for (let y = 0, p = 0; y < 490; y++)
    for (let x = 0; x < 720; x++, p += 4) {
      const v = noise(x / 91 + 2, y / 72 + 7),
        v2 = noise(x / 120 + v * 1.8, y / 74 + v * 1.26);
      const milky = Math.exp(-Math.pow((y - 430 + x * 0.49 + 110 * (v - 0.5)) / 118, 2)),
        light = Math.max(0, v2 - 0.23) ** 2 * (0.53 + milky * 0.77) * 54;
      im.data[p] = 7 + light * 0.49;
      im.data[p + 1] = 13 + light * 0.7;
      im.data[p + 2] = 24 + light * 1.13;
      im.data[p + 3] = 255;
    }
  s.putImageData(im, 0, 0);
  g.drawImage(small, 0, 0, w, h);
  g.globalCompositeOperation = 'screen';
  for (let k in C) {
    let [, col, x, y] = C[k];
    x += 120;
    y += 90;
    g.save();
    g.translate(x, y);
    g.rotate((rng() - 0.5) * 2);
    g.scale(1, 0.68);
    glow(g, 0, 0, 247, [col + '13', col + '09', col + '00']);
    g.restore();
  }
  for (let i = 0; i < 3400; i++) {
    let x = rng() * w,
      y = rng() * h,
      a = rng() ** 4 * 0.31 + 0.04,
      r = rng() ** 4 * 0.68 + 0.18;
    g.fillStyle = 'rgba(197,217,255,' + a + ')';
    circle(g, x, y, r);
  }
  g.lineWidth = 0.68;
  for (let j = 0; j < 2; j++) {
    g.save();
    g.translate(j ? 1040 : 558, j ? 521 : 479);
    g.scale(1, j ? 0.81 : 1);
    g.strokeStyle = j ? '#8aacd812' : '#8aacd819';
    for (let r of j ? [166, 245, 384, 560] : [105, 215, 370, 497, 625]) {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
      if (!j && r === 370)
        for (let i = 0; i < 240; i++) {
          let a = (i * Math.PI) / 120;
          line(
            g,
            Math.cos(a) * r,
            Math.sin(a) * r,
            Math.cos(a) * (r + (i % 10 === 0 ? 8 : 2)),
            Math.sin(a) * (r + (i % 10 === 0 ? 8 : 2))
          );
        }
    }
    g.restore();
  }
  g.strokeStyle = '#7faac811';
  g.setLineDash([2, 6]);
  for (let i = 0; i < 10; i++) {
    let a = (i * Math.PI) / 5;
    line(g, 558 + 95 * Math.cos(a), 479 + 95 * Math.sin(a), 558 + 920 * Math.cos(a), 479 + 920 * Math.sin(a));
  }
  skyTexture = c;
  return c;
}
const artCache = new Map();
function drawArt(d) {
  let cv = $('artwork');
  if (!cv || collapsed) return;
  let key = d.id;
  if (!artCache.has(key)) {
    const w = 1000,
      h = 425,
      seed = parseInt(d.id.slice(0, 7), 16),
      rng = randomFrom(seed),
      n = basis(seed + 30),
      b = makeCanvas(w, h),
      g = b.getContext('2d');
    const hue = C[d.cluster][1],
      t = rgb(hue),
      v = (mult, base = [0, 0, 0]) =>
        'rgb(' + t.map((a, k) => Math.round(Math.min(255, a * mult + base[k]))).join(',') + ')';
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#07101f');
    bg.addColorStop(0.48, v(0.19, [3, 11, 23]));
    bg.addColorStop(0.78, v(0.7, [26, 19, 8]));
    bg.addColorStop(1, v(0.28, [4, 9, 16]));
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const cx = d.qc === 2 ? 607 : 304 + Math.floor(rng() * 402),
      cy = d.qc === 2 ? 213 : 135 + Math.floor(rng() * 137),
      R = d.qc === 2 ? 137 : 86 + Math.floor(rng() * 98);
    glow(g, cx, cy, R * 2.46, [hue + '9e', hue + '42', hue + '00']);
    let img = g.getImageData(0, 0, w, h),
      pix = img.data;
    for (let y = 0, p = 0; y < h; y++)
      for (let x = 0; x < w; x++, p += 4) {
        const cloud = n(x / 220, y / 103 + Math.sin(x / 200)) - 0.5;
        const a = Math.max(0, cloud * 2.6) * Math.sin((Math.PI * y) / h) * 0.34;
        for (let j = 0; j < 3; j++) pix[p + j] += t[j] * a;
      }
    g.putImageData(img, 0, 0);
    for (let j = 0; j < 1250; j++) {
      let x = w * rng(),
        y = h * rng(),
        r = rng() ** 7 * 1.25 + 0.32;
      g.fillStyle = 'rgba(244,243,224,' + (0.09 + rng() * 0.69) + ')';
      circle(g, x, y, r);
      if (j % 79 === 2) {
        glow(g, x, y, 12, ['#fffff5ad', hue + '35', hue + '00']);
        g.strokeStyle = '#ffedd58f';
        g.lineWidth = 0.95;
        line(g, x - 6, y, x + 6, y);
        line(g, x, y - 7, x, y + 7);
      }
    }
    const angle = -0.32 + rng() * 0.26;
    g.save();
    g.translate(cx, cy);
    g.rotate(angle);
    for (let j = 0; j < 5; j++) {
      g.strokeStyle = 'rgba(255,231,187,' + (0.13 + rng() * 0.23) + ')';
      g.lineWidth = 1.15;
      g.beginPath();
      g.ellipse(0, 0, R * (1.75 + j * 0.41), R * (0.37 + j * 0.19), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    let illum = d.qc === 2 || seed % 3 !== 0,
      ball = g.createRadialGradient(
        cx - R * 0.51,
        cy - R * 0.58,
        R * 0.08,
        cx + R * 0.45,
        cy + R * 0.18,
        R * 1.53
      );
    ball.addColorStop(0, v(1.1, [13, 16, 20]));
    ball.addColorStop(0.48, v(0.77, [22, 9, 5]));
    ball.addColorStop(0.93, v(0.31, [26, 9, 22]));
    ball.addColorStop(1, '#172130');
    g.fillStyle = ball;
    circle(g, cx, cy, R);
    g.save();
    g.beginPath();
    g.arc(cx, cy, R - 0.2, 0, Math.PI * 2);
    g.clip();
    let planet = g.getImageData(cx - R, cy - R, R * 2, R * 2),
      data = planet.data;
    for (let y = 0, p = 0; y < R * 2; y++)
      for (let x = 0; x < R * 2; x++, p += 4) {
        let u = (x - R) / R,
          vv = (y - R) / R,
          r = Math.sqrt(u * u + vv * vv);
        if (r > 1) continue;
        let z = Math.sqrt(1 - r * r),
          lat = vv + 0.28 * u + 0.16 * z;
        let a =
          0.72 +
          0.23 * n(u * 6, vv * 6) +
          0.15 * n(u * 2, lat * 35) +
          0.085 * Math.cos(lat * 185 + 0.9 * n(u * 9, vv * 14));
        let l = illum
          ? clamp(-0.77 * u - 0.52 * vv - 0.08 * z + 0.26, 0, 1)
          : clamp(0.54 * u - 0.31 * vv - z * 0.66 + 0.17, 0, 1);
        if (d.qc === 2) l = clamp(-0.6 * u - 0.65 * vv + 0.61 * z + 0.37, 0, 1);
        for (let k = 0; k < 3; k++)
          data[p + k] = data[p + k] * a * l + [13, 23, 38][k] * (1 - l) + t[k] * 0.19 * Math.pow(r, 19);
      }
    g.putImageData(planet, cx - R, cy - R);
    g.restore();
    g.lineWidth = 1.5;
    g.strokeStyle = '#fff3cb91';
    g.beginPath();
    g.arc(cx, cy, R, 2, 5.83);
    g.stroke();
    if (seed % 2 === 1 || d.qc === 2) {
      g.save();
      g.translate(cx, cy);
      g.rotate(angle);
      for (let j = 0; j < 17; j++) {
        g.lineWidth = 1 + rng() * 2.3;
        g.strokeStyle = 'rgba(255,235,192,' + (0.11 + rng() * 0.31) + ')';
        g.beginPath();
        g.ellipse(0, 0, R * (1.64 + j * 0.075), R * (0.21 + j * 0.012), 0, -0.09, Math.PI + 0.05);
        g.stroke();
      }
      g.restore();
    }
    const moonX = cx > w / 2 ? cx - R * 1.8 : cx + R * 1.92,
      moonY = cy - R * 0.47;
    g.fillStyle = '#f5e4c3';
    circle(g, moonX, moonY, R * 0.122);
    g.fillStyle = '#273140';
    circle(g, moonX + R * 0.047, moonY + R * 0.02, R * 0.111);
    // Each ridge has its own relief and perspective.
    for (let k = 0; k < 5; k++) {
      let h0 = h * (0.66 + k * 0.057),
        dip = rng() * 720 + 120;
      g.beginPath();
      g.moveTo(-1, h + 2);
      for (let x = 0; x <= w + 1; x++)
        g.lineTo(
          x,
          h0 +
            (n(x / (183 - k * 14), 9.345 * k + 5.46) - 0.43) * (144 - 13 * k) -
            Math.abs(x - dip) * (0.08 + 0.02 * k) +
            n(x / 33, k * 50 + 1) * 15
        );
      g.lineTo(w + 1, h + 2);
      g.closePath();
      g.fillStyle = v(
        [0.45, 0.28, 0.16, 0.059, 0][k],
        [
          [14, 15, 22],
          [10, 15, 23],
          [10, 16, 22],
          [8, 15, 23],
          [11, 19, 30],
        ][k]
      );
      g.fill();
    }
    img = g.getImageData(0, 0, w, h);
    pix = img.data;
    for (let p = 0; p < pix.length; p += 4) {
      const v = (rng() + rng() - 1) * 26;
      pix[p] += v;
      pix[p + 1] += v;
      pix[p + 2] += v;
    }
    g.putImageData(img, 0, 0);
    if (artCache.size > 6) artCache.delete(artCache.keys().next().value);
    artCache.set(key, b);
  }
  cv.width = 1000;
  cv.height = 425;
  cv.getContext('2d').drawImage(artCache.get(key), 0, 0);
}
