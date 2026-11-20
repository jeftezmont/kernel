import { Game } from "../game/sim";
import {
  W,
  H,
  TAU,
  cyan,
  pink,
  lime,
  enemies,
  weapons,
  roomNames,
} from "../data/catalog";
export function arena(
  c: CanvasRenderingContext2D,
  g: Game,
  control = "teclado",
) {
  const rect = (x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  const line = (
    x: number,
    y: number,
    X: number,
    Y: number,
    col: string,
    w = 1,
  ) => {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  };
  const circle = (
    x: number,
    y: number,
    r: number,
    col: string,
    w = 1,
    a = 0,
    b = TAU,
  ) => {
    c.beginPath();
    c.arc(x, y, r, a, b);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  };
  const label = (
    s: string,
    x: number,
    y: number,
    col: string,
    size = 14,
    align: CanvasTextAlign = "center",
  ) => {
    c.fillStyle = col;
    c.font = size + "px monospace";
    c.textAlign = align;
    c.fillText(s, x, y);
  };
  const poly = (
    x: number,
    y: number,
    r: number,
    n: number,
    ang: number,
    col: string,
  ) => {
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = ang + (i * TAU) / n;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = "#10151e";
    c.fill();
    c.strokeStyle = col;
    c.lineWidth = 2;
    c.stroke();
  };
  c.save();
  rect(0, 0, W, H, "#080e16");
  c.translate(
    Math.sin(g.time * 110) * g.shake,
    Math.cos(g.time * 98) * g.shake,
  );
  for (let i = 0; i < W; i += 32) line(i, 0, i, H, "#172835");
  for (let j = 0; j < H; j += 32) line(0, j, W, j, "#172835");
  for (let x = 32; x < W; x += 96)
    for (let y = 32; y < H; y += 96) rect(x - 1, y - 1, 3, 3, "#31515b");
  for (const f of g.fx) {
    if (f.type !== "ring" && f.type !== "emp") continue;
    const age = 1 - f.t / f.life,
      radius = age * (f.type === "emp" ? 750 : 80);
    c.globalAlpha = (1 - age) * 0.45;
    for (let x = 32; x < W; x += 32)
      for (let y = 32; y < H; y += 32) {
        const delta = Math.abs(Math.hypot(x - f.x, y - f.y) - radius);
        if (delta < 24) {
          const shift = (1 - delta / 24) * 7;
          line(x - 8, y, x, y - shift, f.color);
          line(x, y - shift, x + 8, y, f.color);
        }
      }
    c.globalAlpha = 1;
  }
  c.strokeStyle = "#356573";
  c.lineWidth = 3;
  c.strokeRect(12, 12, W - 24, H - 24);
  g.neighbors().forEach((r, i) => {
    if (!r) return;
    const x = [W / 2, W - 12, W / 2, 12][i],
      y = [12, H / 2, H - 12, H / 2][i],
      col = !g.room.clear ? pink : r.type === "boss" ? "#ff9842" : cyan;
    c.save();
    c.translate(x, y);
    c.rotate((i * Math.PI) / 2);
    rect(-70, -5, 140, 14, "#081019");
    line(-68, 0, 68, 0, col, g.room.clear ? 1 : 5);
    line(-70, 0, -70, 14, col, 4);
    line(70, 0, 70, 14, col, 4);
    label(
      g.room.clear ? roomNames[r.type].toUpperCase() : "BLOQUEADA",
      0,
      27,
      col,
      12,
    );
    c.restore();
  });
  if (g.room.type === "start") {
    label("SECTOR DE ENTRADA", W / 2, H / 2 - 65, "#427681", 24);
    label(
      control === "tactil"
        ? "MANDO IZQUIERDO · MOVERSE     /     MANDO DERECHO · DISPARAR"
        : control === "raton"
          ? "CURSOR · MOVERSE     /     CLIC IZQ. · DISPARAR     /     CLIC DER. · SALTO"
          : "WASD · MOVERSE     /     CLIC IZQ. · LANZAR     /     ESPACIO · SALTO",
      W / 2,
      H / 2 + 76,
      "#69939a",
      16,
    );
    label(
      "Cruza la puerta cian para entrar al siguiente sector.",
      W / 2,
      H / 2 + 107,
      "#729199",
    );
  }
  for (const b of g.room.cover) {
    rect(b.x, b.y, b.w, b.h, "#15232d");
    c.strokeStyle = "#50818c";
    c.lineWidth = 2;
    c.strokeRect(b.x, b.y, b.w, b.h);
    c.strokeRect(b.x + 5, b.y + 5, b.w - 10, b.h - 10);
    for (let k = 8; k < b.w - 6; k += 12)
      line(b.x + k, b.y + 7, b.x + k - 5, b.y + 14, "#407886");
  }
  if (g.room.type === "chest" || (g.room.type === "boss" && g.room.clear)) {
    const chest = g.room.type === "chest";
    poly(W / 2, H / 2, 32, chest ? 4 : 6, chest ? Math.PI / 4 : 0, lime);
    circle(W / 2, H / 2, 43, lime);
    label(
      chest
        ? g.room.used
          ? "COFRE DESCIFRADO"
          : (control === "teclado" ? "[F] " : "USAR · ") + "DESCIFRAR COFRE"
        : (control === "teclado" ? "[F] " : "USAR · ") + "ASCENSOR KERNEL",
      W / 2,
      H / 2 + 69,
      lime,
    );
  }
  if (g.room.type === "clinic") {
    label("CLÍNICA RIPPERDOC", W / 2, H / 2 - 105, cyan, 22);
    const chest = g.offer(3);
    c.strokeStyle = cyan;
    c.lineWidth = 2;
    c.strokeRect(chest.x - 19, chest.y - 13, 38, 26);
    line(chest.x - 19, chest.y - 4, chest.x + 19, chest.y - 4, cyan);
    rect(chest.x - 3, chest.y - 6, 6, 7, cyan);
    label("BAÚL +1 ESPACIO", chest.x, chest.y + 35, cyan);
    label(
      (control === "teclado" ? "[F]" : "USAR") + " · 15 CR",
      chest.x,
      chest.y + 54,
      cyan,
    );
    g.stock.forEach((s, i) => {
      const p = g.offer(i),
        col = g.sold.has(i) ? "#49535c" : lime;
      poly(p.x, p.y, 26, 6, g.time * 0.45, col);
      // Mantén los nombres largos dentro de su pedestal.
      c.font = "14px monospace";
      const lines = [""];
      for (const word of s.split(" ")) {
        const last = lines.length - 1;
        const next = lines[last] ? lines[last] + " " + word : word;
        if (lines[last] && c.measureText(next).width > 174) lines.push(word);
        else lines[last] = next;
      }
      lines.forEach((line, index) =>
        label(line, p.x, p.y + 53 - (lines.length - 1) * 7 + index * 15, col),
      );
      label(
        g.sold.has(i)
          ? "VENDIDO"
          : (control === "teclado" ? "[F] " : "USAR · ") + "COMPRAR · 15 CR",
        p.x,
        p.y + 77,
        col,
      );
    });
  }
  for (const f of g.foes) {
    const col = f.flash > 0 ? "white" : enemies[f.k].color,
      r = f.k === "boss" ? 38 : 17;
    if (f.spawn > 0) {
      circle(f.x, f.y, r + f.spawn * 42, col, 1);
      circle(f.x, f.y, r, col, 1, 0, (g.time * 5) % TAU);
      continue;
    }
    if (
      (f.k === "hunter" && f.charge > 0.35) ||
      (f.k === "boss" && f.charge > 0)
    ) {
      const firing = f.k === "boss" && f.charge < 1.65;
      line(
        f.x,
        f.y,
        f.x + Math.cos(f.angle) * 1400,
        f.y + Math.sin(f.angle) * 1400,
        firing ? "#ff2a6d" : "#ff418a83",
        firing ? 9 : 1.5,
      );
    }
    c.shadowColor = col;
    c.shadowBlur = 10;
    poly(
      f.x,
      f.y,
      r,
      f.k === "hunter" ? 3 : f.k === "sentry" ? 4 : 6,
      f.k === "node" ? g.time : f.angle,
      col,
    );
    poly(f.x, f.y, r * 0.53, 4, g.time, col);
    c.shadowBlur = 0;
    if (f.k === "aegis")
      circle(f.x, f.y, 25, col, 4, f.angle - 1.1, f.angle + 1.1);
    if (f.k === "boss") circle(f.x, f.y, 50, col, 1);
  }
  for (const s of g.shots) {
    const col = s.foe ? pink : s.type === "pellet" ? "#ffba45" : cyan;
    if (!s.foe)
      s.trail.forEach((p, i) => {
        const q = s.trail[i + 1] ?? s;
        line(p.x, p.y, q.x, q.y, col + "85", i * 0.55 + 1);
      });
    c.shadowColor = col;
    c.shadowBlur = 10;
    if (s.type === "disc") {
      circle(s.x, s.y, 12, cyan, 3);
      poly(s.x, s.y, 8, 3, g.time * 13, cyan);
    } else {
      circle(s.x, s.y, s.foe ? 4.5 : 3, col, 3);
      rect(s.x - 1.5, s.y - 1.5, 3, 3, "#fff");
    }
    c.shadowBlur = 0;
  }
  for (const o of g.room.orbs) {
    const col =
        o.kind === "vital"
          ? "#ff5387"
          : o.kind === "dorado"
            ? "#ffd454"
            : "#73ffab",
      y = o.y + Math.sin(g.time * 3 + o.x) * 2;
    c.save();
    c.shadowBlur = 12;
    c.shadowColor = col;
    circle(o.x, y, o.kind === "curacion" ? 9 : 13, col, 2);
    if (o.kind === "vital") {
      const rows = [
        "0110110",
        "1111111",
        "1111111",
        "0111110",
        "0011100",
        "0001000",
      ];
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++)
          if (row[i] === "1") rect(o.x - 7 + 2 * i, y - 6 + j * 2, 2, 2, col);
      });
    } else if (o.kind === "dorado") poly(o.x, y, 7, 4, -Math.PI / 2, col);
    else {
      line(o.x - 4, y, o.x + 4, y, col, 2);
      line(o.x, y - 4, o.x, y + 4, col, 2);
    }
    c.restore();
  }
  for (const l of g.loot) poly(l.x, l.y, 5, 4, g.time, lime);
  c.save();
  c.translate(g.p.x, g.p.y);
  c.rotate(g.aim);
  c.globalAlpha = g.inv > 0 ? 0.55 + Math.abs(Math.sin(g.time * 30)) * 0.45 : 1;
  c.shadowColor = cyan;
  c.shadowBlur = 13;
  c.beginPath();
  c.moveTo(20, 0);
  c.lineTo(-12, -12);
  c.lineTo(-6, 0);
  c.lineTo(-12, 12);
  c.closePath();
  c.fillStyle = "#073b44";
  c.fill();
  c.strokeStyle = cyan;
  c.lineWidth = 2.5;
  c.stroke();
  circle(0, 0, 3, "white", 2);
  c.restore();
  for (const f of g.fx) {
    c.globalAlpha = Math.max(0, f.t / f.life);
    const age = 1 - f.t / f.life;
    if (f.type === "text") label(f.label, f.x, f.y - 18, f.color);
    if (f.type === "ring" || f.type === "emp")
      circle(f.x, f.y, 5 + age * (f.type === "emp" ? 750 : 65), f.color, 2);
    if (f.type === "spark")
      line(f.x, f.y, f.x - f.vx * 0.034, f.y - f.vy * 0.034, f.color, 2);
    if (f.type === "slash")
      circle(
        f.x,
        f.y,
        65 + age * 35,
        f.color,
        5,
        Number(f.label) - (g.hot ? 1.8 : 1.15),
        Number(f.label) + (g.hot ? 1.8 : 1.15),
      );
  }
  c.globalAlpha = 1;
  c.restore();
  const boss = g.foes.find((f) => f.k === "boss");
  if (boss) {
    rect(W * 0.27, 44, W * 0.46, 5, "#54243b");
    rect(W * 0.27, 44, (W * 0.46 * boss.hp) / boss.max, 5, pink);
    label("DAEMON-01 // NÚCLEO DEL CORTAFUEGOS", W / 2, 35, pink);
  }
  // Las conexiones se dibujan debajo de los marcadores de sala.
  const scale = 15,
    minX = Math.min(...g.rooms.map((r) => r.x)),
    maxY = Math.max(...g.rooms.map((r) => r.y));
  const pos = (r: { x: number; y: number }) => [
    W - 145 + (r.x - minX) * scale,
    30 + (r.y + 6 - maxY) * scale,
  ];
  for (const r of g.rooms) {
    const [x, y] = pos(r);
    for (const next of g.rooms)
      if (Math.abs(r.x - next.x) + Math.abs(r.y - next.y) === 1) {
        const [u, v] = pos(next);
        line(x, y, u, v, "#45616e", 2);
      }
  }
  for (const r of g.rooms) {
    const [x, y] = pos(r);
    rect(
      x - 4,
      y - 4,
      8,
      8,
      r === g.room
        ? cyan
        : r.type === "boss"
          ? pink
          : r.type === "chest"
            ? lime
            : r.type === "clinic"
              ? "#c385ff"
              : r.clear
                ? "#7595a0"
                : "#404957",
    );
  }
  if (g.noticeTime > 0) label(g.notice, W / 2, 82, "#e7ffff", 18);
}
