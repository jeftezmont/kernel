// Proyección ortogonal de un núcleo icosaédrico fragmentado y sus órbitas.
const tau = Math.PI * 2;
type V = [number, number, number];
const phi = (1 + Math.sqrt(5)) / 2,
  verts: V[] = [];
for (const a of [-1, 1])
  for (const b of [-phi, phi]) verts.push([0, a, b], [a, b, 0], [b, 0, a]);
const faces: number[][] = [];
for (let i = 0; i < 12; i++)
  for (let j = i + 1; j < 12; j++)
    for (let k = j + 1; k < 12; k++) {
      const distance = (a: number, b: number) =>
        Math.hypot(...verts[a].map((v, n) => v - verts[b][n]));
      if (
        [distance(i, j), distance(i, k), distance(j, k)].every(
          (d) => Math.abs(d - 2) < 0.01,
        )
      )
        faces.push([i, j, k]);
    }
const hash = (i: number) => {
  const n = Math.sin(i * 178.91 + 4.1) * 13845;
  return n - Math.floor(n);
};
export function titleArt(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
) {
  c.clearRect(0, 0, w, h);
  c.fillStyle = "#080b11";
  c.fillRect(0, 0, w, h);
  const cx = w * (w < 620 ? 0.56 : 0.715),
    cy = h * (w < 620 ? 0.32 : 0.46),
    r = w < 620 ? Math.min(w * 0.2, h * 0.2) : Math.min(w * 0.19, h * 0.315);
  const glow = c.createRadialGradient(cx, cy, 1, cx, cy, r * 1.9);
  glow.addColorStop(0, "#3d1742");
  glow.addColorStop(0.55, "#191122");
  glow.addColorStop(1, "#080b1100");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  const line = (
    x: number,
    y: number,
    X: number,
    Y: number,
    col: string,
    width = 1,
  ) => {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  };
  for (let i = 0; i < 150; i++) {
    c.fillStyle = hash(i + 3) > 0.65 ? "#965c84" : "#4a6375";
    const size = hash(i + 1) * 1.5 + 0.4;
    c.fillRect(hash(i) * w, hash(i + 91) * h, size, size);
  }
  // Suelo en perspectiva y pistas de circuito.
  const horizon = h * 0.71;
  for (let i = -24; i <= 24; i++)
    line(cx + i * 8, horizon, cx + i * w * 0.12, h, "#183340", 0.7);
  for (let i = 0; i < 11; i++) {
    const y = horizon + (h - horizon) * (i / 10) ** 2;
    line(0, y, w, y, "#193340", 0.7);
  }
  for (let i = 0; i < 31; i++) {
    const x = hash(i + 17) * w,
      y = hash(i + 33) * h,
      k = 8 + hash(i + 24) * 28;
    line(x, y, x + k, y, "#18303b", 0.6);
    line(x + k, y, x + k + 7, y - 7, "#18303b", 0.6);
  }
  function orbit(
    rad: number,
    tilt: number,
    roll: number,
    start: number,
    end: number,
    col: string,
    width: number,
  ) {
    c.save();
    c.translate(cx, cy);
    c.rotate(roll);
    c.scale(1, tilt);
    c.beginPath();
    c.arc(0, 0, rad, start, end);
    c.restore();
    c.strokeStyle = col;
    c.lineWidth = width;
    c.stroke();
  }
  for (let j = 0; j < 4; j++) {
    const rad = r * (1.28 + j * 0.08);
    orbit(rad, 0.79, -0.73, 0, tau, "#493449", 0.7);
  }
  for (let i = 0; i < 102; i++) {
    const a = (i * tau) / 102;
    orbit(
      r * 1.57,
      0.79,
      -0.73,
      a,
      a + 0.018,
      i % 7 ? "#5f455f" : "#ff86a9",
      i % 7 ? 1 : 3,
    );
  }
  orbit(r * 1.56, 0.79, -0.73, 2.7, 3.8, "#ff528f", 2);
  orbit(r * 1.54, 0.79, -0.73, 5, 5.55, "#00d9ed", 2);
  const spin = t * 0.1 + 0.53;
  const project = (v: V): V => {
    const x = v[0] * Math.cos(spin) + v[2] * Math.sin(spin),
      z = -v[0] * Math.sin(spin) + v[2] * Math.cos(spin);
    return [
      cx + (x * 0.967 - v[1] * 0.255) * r * 0.52,
      cy + (v[1] * 0.967 + x * 0.255 - z * 0.22) * r * 0.52,
      z,
    ];
  };
  const triangles = faces
    .map((f, i) => {
      const center = f
        .map((j) => verts[j])
        .reduce((s, v) => s.map((n, k) => n + v[k] / 3) as V, [0, 0, 0] as V);
      const poly = f.map((j) =>
        project(
          verts[j].map(
            (n, k) => n * 0.85 + center[k] * (0.28 + hash(i) * 0.18),
          ) as V,
        ),
      );
      return { poly, i, z: poly.reduce((s, v) => s + v[2], 0) };
    })
    .sort((a, b) => a.z - b.z);
  for (const { poly: p, i, z } of triangles) {
    const path = (points: V[]) => {
      c.beginPath();
      points.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    };
    path(p);
    const g = c.createLinearGradient(p[0][0], p[0][1], p[2][0], p[2][1]);
    g.addColorStop(0, z > 0 ? "#ac245c" : "#451638");
    g.addColorStop(0.45, z > 0 ? "#4a1338" : "#1d1227");
    g.addColorStop(1, "#120f20");
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = z > 0 ? "#ff7bad" : "#b12a68";
    c.lineWidth = z > 0 ? 1.8 : 1;
    c.shadowColor = "#ff237a";
    c.shadowBlur = z > 0 ? 9 : 0;
    c.stroke();
    c.shadowBlur = 0;
    const mix = (a: V, b: V, t: number): V =>
      a.map((q, k) => q + (b[k] - q) * t) as V;
    for (let k = 1; k < 13; k++) {
      const a = mix(p[0], p[1], k / 13),
        b = mix(p[0], p[2], k / 13);
      line(a[0], a[1], b[0], b[1], i % 2 ? "#f94e882c" : "#ff78ab38", 0.8);
    }
    for (let k = 1; k < 5; k++) {
      const a = mix(p[1], p[0], k / 5),
        b = mix(p[1], p[2], k / 5);
      line(a[0], a[1], b[0], b[1], "#ff558b43", 0.7);
    }
  }
  for (let j = 0; j < 3; j++)
    orbit(
      r * (1.72 - j * 0.04),
      0.23,
      -0.38,
      0.03,
      3.08,
      j === 1 ? "#ffc0d5" : "#ff3986",
      j === 1 ? 1.6 : 0.8,
    );
  for (let i = 0; i < 24; i++) {
    const a = hash(i + 43) * tau + t * 0.03,
      rad = r * (1.04 + 0.33 * hash(i + 69)),
      x = cx + Math.cos(a) * rad,
      y = cy + Math.sin(a) * rad * 0.88,
      s = 2 + hash(i + 4) * 6;
    c.beginPath();
    c.moveTo(x, y - s);
    c.lineTo(x + s * 0.7, y + s * 0.4);
    c.lineTo(x - s, y + s);
    c.closePath();
    c.strokeStyle = "#eb5596";
    c.stroke();
  }
  c.font = '10px "IBM Plex Mono", monospace';
  c.fillStyle = "#c584a0";
  const x = cx + r * 0.85,
    y = cy - r * 1.24;
  line(x - r * 0.27, y + 23, x, y, "#90516b");
  line(x, y, x + 52, y, "#90516b");
  c.fillText("DAEMON-01", x + 3, y - 7);
}
