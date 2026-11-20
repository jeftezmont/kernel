import {
  W,
  H,
  TAU,
  enemies,
  firstFloorEncounters,
  Kind,
  weapons,
  implants,
  cyan,
  pink,
  lime,
} from "../data/catalog";
import { floor, dirs, Room } from "../levels/floor";
type Point = { x: number; y: number };
export type Input = { dx: number; dy: number; aim: Point; fire: boolean };
export type Shot = Point & {
  vx: number;
  vy: number;
  foe: boolean;
  type: string;
  life: number;
  bounce: number;
  bounced: number;
  dmg: number;
  hit: Set<number>;
  trail: Point[];
};
export type Foe = Point & {
  id: number;
  k: Kind;
  hp: number;
  max: number;
  t: number;
  angle: number;
  spawn: number;
  stun: number;
  flash: number;
  seq: number;
  charge: number;
  phase: number;
  burst: number;
};
export type Fx = Point & {
  type: string;
  color: string;
  t: number;
  life: number;
  vx: number;
  vy: number;
  label: string;
};
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));
export class Game {
  rooms = floor();
  room: Room = this.rooms[0];
  level = 1;
  score = 0;
  credits = 0;
  armor = 0;
  pendingWeapon: number | null = null;
  hp = 4;
  maxHp = 4;
  emp = 2;
  heat = 0;
  vent = 0;
  inventory = [0];
  stash: string[] = [];
  stashCapacity = 2;
  storeItem(name: string) {
    if (this.stash.length >= this.stashCapacity) return;
    const w = weapons.indexOf(name),
      m = implants.indexOf(name);
    if (this.inventory.includes(w) && this.inventory.length > 1) {
      this.inventory.splice(this.inventory.indexOf(w), 1);
      if (this.weapon === w) this.weapon = this.inventory[0];
    } else if (this.mods.delete(m)) {
      if (m === 3) {
        this.maxHp--;
        this.hp = Math.min(this.maxHp, this.hp);
      }
    } else return;
    this.stash.push(name);
  }
  retrieveItem(index: number) {
    const name = this.stash[index];
    if (!name) return;
    const w = weapons.indexOf(name),
      m = implants.indexOf(name);
    if (w >= 0) {
      if (this.inventory.length === 3) {
        this.stash[index] = weapons[this.weapon];
        this.inventory[this.inventory.indexOf(this.weapon)] = w;
      } else {
        this.inventory.push(w);
        this.stash.splice(index, 1);
      }
      this.weapon = w;
    } else if (m >= 0) {
      this.mods.add(m);
      if (m === 3) this.maxHp++;
      this.stash.splice(index, 1);
    }
  }
  weapon = 0;
  mods = new Set<number>();
  p = { x: W / 2, y: H / 2 };
  aim = 0;
  time = 0;
  inv = 0;
  blinkCD = 0;
  fireCD = 0;
  slow = 0;
  stop = 0;
  shake = 0;
  damageFlash = 0;
  idle = 0;
  id = 0;
  state: "play" | "dead" | "clear" = "play";
  foes: Foe[] = [];
  shots: Shot[] = [];
  fx: Fx[] = [];
  loot: (Point & { v: number })[] = [];
  sound: string[] = [];
  stock: string[] = [];
  sold = new Set<number>();
  notice = "";
  noticeTime = 0;
  get hot() {
    return this.heat >= 50 && this.vent <= 0;
  }
  neighbors() {
    return dirs.map(([x, y]) =>
      this.rooms.find(
        (r) => r.x === this.room.x + x && r.y === this.room.y + y,
      ),
    );
  }
  msg(s: string) {
    this.notice = s;
    this.noticeTime = 2.2;
  }
  effect(type: string, p: Point, color: string, life = 0.45, label = "") {
    this.fx.push({ ...p, type, color, t: life, life, vx: 0, vy: 0, label });
  }
  burst(p: Point, color: string) {
    for (let i = 0; i < 11; i++) {
      this.effect("spark", p, color, 0.22 + Math.random() * 0.28);
      const f = this.fx.at(-1)!;
      f.vx = (Math.random() - 0.5) * 330;
      f.vy = (Math.random() - 0.5) * 330;
    }
    this.effect("ring", p, color);
  }
  private introductoryRoom = -1;
  enter(r: Room, x: number, y: number) {
    this.room = r;
    this.introductoryRoom =
      this.level === 1 && r.type === "combat"
        ? this.rooms.filter((room) => room.type === "combat").indexOf(r)
        : -1;
    this.p = { x, y };
    this.shots = [];
    this.foes = [];
    this.loot = [];
    this.fx = [];
    this.inv = 0.65;
    if (!r.clear) {
      if (r.type === "boss") this.spawn("boss", W / 2, H / 2);
      else {
        const ks: Kind[] = ["sentry", "node", "hunter", "aegis"];
        const n = Math.min(8, 3 + this.level);
        const offset = Math.floor(Math.random() * 4);
        const group =
          firstFloorEncounters[this.introductoryRoom] ??
          Array.from({ length: n }, (_, i) => ks[(i + offset) % ks.length]);
        const away = Math.atan2(H / 2 - y, W / 2 - x);
        for (let i = 0; i < group.length; i++) {
          const a = away + (i * TAU) / group.length;
          this.spawn(
            group[i],
            W / 2 + Math.cos(a) * 230,
            H / 2 + Math.sin(a) * 130,
          );
        }
      }
    }
    if (r.type === "clinic" && !this.stock.length) {
      const pool = [
        ...implants.filter(
          (_, i) => !this.mods.has(i) && !this.stash.includes(implants[i]),
        ),
        ...weapons.filter(
          (_, i) =>
            !this.inventory.includes(i) && !this.stash.includes(weapons[i]),
        ),
        "Reparación de escudo",
        "Carga de PEM",
      ];
      if (pool.length < 3) pool.push("Carga de PEM");
      while (this.stock.length < 3)
        this.stock.push(
          pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
        );
    }
  }
  spawn(k: Kind, x: number, y: number) {
    for (const b of this.room.cover) {
      if (
        x > b.x - 20 &&
        x < b.x + b.w + 20 &&
        y > b.y - 20 &&
        y < b.y + b.h + 20
      )
        y = b.y - 24;
    }
    const early = this.introductoryRoom >= 0 && this.introductoryRoom < 2;
    const max =
      early && k === "sentry"
        ? 32
        : (k === "boss" && this.level === 1 ? 460 : enemies[k].hp) *
          (1 + 0.28 * (this.level - 1));
    this.foes.push({
      x,
      y,
      k,
      id: this.id++,
      hp: max,
      max,
      t: early ? 2.4 + this.foes.length * 0.65 : 1.3,
      angle: 0,
      spawn: 0.8,
      stun: 0,
      flash: 0,
      seq: 0,
      charge: 0,
      phase: 1,
      burst: 0,
    });
  }
  solid(x: number, y: number, r: number) {
    return this.room.cover.some(
      (b) =>
        x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r,
    );
  }
  move(p: Point, dx: number, dy: number, r = 11) {
    if (!this.solid(p.x + dx, p.y, r)) p.x = clamp(p.x + dx, 18, W - 18);
    if (!this.solid(p.x, p.y + dy, r)) p.y = clamp(p.y + dy, 18, H - 18);
  }
  temp(n: number) {
    if (this.vent > 0) {
      if (n < 0) {
        this.heat = Math.max(0, this.heat + n);
        if (this.heat < 60) this.vent = 0;
      }
      return;
    }
    this.heat = clamp(this.heat + n, 0, 100);
    if (this.heat === 100) {
      this.vent = this.mods.has(0) ? 1.8 : 3;
      this.msg("SOBRECALENTAMIENTO");
      this.sound.push("alarm");
    }
  }
  blink(input: Input) {
    if (this.state !== "play" || this.blinkCD > 0 || this.vent > 0) return;
    const disc = this.shots.find((s) => s.type === "disc");
    this.burst(this.p, cyan);
    if (disc) {
      const tx = clamp(disc.x, 18, W - 18),
        ty = clamp(disc.y, 18, H - 18);
      this.p = { x: tx, y: ty };
      for (const b of this.room.cover)
        if (
          this.solid(tx, ty, 11) &&
          tx > b.x - 11 &&
          tx < b.x + b.w + 11 &&
          ty > b.y - 11 &&
          ty < b.y + b.h + 11
        ) {
          const edges = [
            { x: b.x - 12, y: ty },
            { x: b.x + b.w + 12, y: ty },
            { x: tx, y: b.y - 12 },
            { x: tx, y: b.y + b.h + 12 },
          ];
          this.p = edges.sort((a, b) => dist(a, disc) - dist(b, disc))[0];
        }
      this.shots = this.shots.filter((s) => s !== disc);
    } else {
      const a =
        input.dx || input.dy ? Math.atan2(input.dy, input.dx) : this.aim;
      for (let i = 0; i < 14; i++)
        this.move(this.p, Math.cos(a) * 9, Math.sin(a) * 9);
    }
    this.burst(this.p, cyan);
    this.inv = 0.35;
    this.blinkCD = this.mods.has(1) ? 0.58 : 0.85;
    this.slow = this.mods.has(5) ? 0.25 : 0;
    this.temp(9);
    this.idle = 0;
    this.sound.push("blink");
  }
  pulse() {
    if (this.emp <= 0 || this.state !== "play") return;
    this.emp--;
    this.shots = this.shots.filter((s) => !s.foe);
    this.foes.forEach((f) => {
      if (dist(f, this.p) < 360) f.stun = 1.7;
    });
    this.effect("emp", this.p, cyan, 0.7);
    this.shake = 5;
    this.sound.push("emp");
  }
  projectile(
    p: Point,
    a: number,
    speed: number,
    type: string,
    dmg: number,
    life: number,
    bounce = 0,
    foe = false,
  ) {
    this.shots.push({
      ...p,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      type,
      dmg,
      life,
      bounce,
      bounced: 0,
      foe,
      hit: new Set(),
      trail: [],
    });
  }
  fire() {
    const w = this.weapon,
      a = this.aim,
      d = this.hot ? 1.35 : 1,
      b = this.mods.has(2) ? 2 : 0;
    if (w === 0 && this.shots.some((s) => s.type === "disc")) return;
    this.fireCD = [0.2, 0.31, 0.58, 0.65][w];
    this.sound.push(["throw", "slash", "shot", "rail"][w]);
    if (w === 0) this.projectile(this.p, a, 620, "disc", 32 * d, 1.65, 3 + b);
    if (w === 3) this.projectile(this.p, a, 1180, "rail", 54 * d, 1.35, 1 + b);
    if (w === 2)
      for (let i = -2; i <= 2; i++)
        this.projectile(this.p, a + i * 0.073, 660, "pellet", 11 * d, 0.38);
    if (w === 1) {
      for (let i = 0; i < 4; i++)
        this.move(this.p, Math.cos(a) * 7, Math.sin(a) * 7);
      this.effect("slash", this.p, "#ffb800", 0.19, String(a));
      const arc = this.hot ? 1.8 : 1.15;
      const near = (p: Point) =>
        dist(p, this.p) < 103 &&
        Math.cos(Math.atan2(p.y - this.p.y, p.x - this.p.x) - a) >
          Math.cos(arc);
      for (const s of this.shots)
        if (s.foe && near(s)) {
          s.foe = false;
          s.vx = Math.cos(a) * 600;
          s.vy = Math.sin(a) * 600;
          s.dmg = 34;
          s.type = "reflected";
          this.stop = 0.05;
        }
      for (const f of this.foes) if (near(f)) this.hit(f, 39 * d, false, a);
    }
  }
  hit(f: Foe, dmg: number, bounce: boolean, travel: number) {
    if (f.hp <= 0 || f.spawn > 0) return;
    if (f.k === "aegis" && !bounce && Math.cos(travel - f.angle) < -0.45) {
      this.effect("spark", f, "#ffc548");
      return;
    }
    f.hp -= dmg;
    f.flash = 0.13;
    this.effect("text", f, "#fff", 0.4, String(Math.round(dmg)));
    this.sound.push("hit");
    if (f.hp <= 0) {
      this.burst(f, enemies[f.k].color);
      const v = Math.ceil(
        (bounce ? 8 : 5) * (this.hot ? 2 : 1) * (this.mods.has(4) ? 1.25 : 1),
      );
      this.loot.push({ x: f.x, y: f.y, v });
      const roll = Math.random();
      if (f.k === "boss" || roll < 0.25) {
        const kind =
          f.k === "boss"
            ? "vital"
            : roll < 0.015
              ? "dorado"
              : roll < 0.045
                ? "vital"
                : "curacion";
        this.room.orbs.push({ x: f.x, y: f.y, kind });
      }
      this.score += bounce ? 160 : 100;
      this.temp(
        (this.idle < 2.5 ? 10 : 5) +
          (bounce ? 9 : 0) -
          (this.mods.has(0) ? 12 : 0),
      );
      this.idle = 0;
      if (bounce) this.stop = 0.05;
      this.shake = 3;
      if (f.k === "boss") {
        this.score += 1000;
        this.foes.forEach((e) => (e.hp = 0));
        this.shots = this.shots.filter((s) => !s.foe);
        this.msg("NÚCLEO DESTRUIDO · ASCENSOR ACTIVO");
      }
    }
  }
  hurt() {
    if (this.inv > 0) return;
    if (this.armor > 0) this.armor--;
    else this.hp--;
    this.inv = 1.1;
    this.shake = 8;
    this.damageFlash = 0.32;
    this.sound.push("hurt");
    this.burst(this.p, pink);
    if (this.hp <= 0) this.state = "dead";
  }
  offer(i: number) {
    if (i === 3) return { x: W / 2, y: H / 2 + 164 };
    return { x: W / 2 + (i - 1) * 188, y: H / 2 };
  }
  grant(item: string, replace?: number) {
    const wi = weapons.indexOf(item),
      mi = implants.indexOf(item);
    if (wi >= 0 && !this.inventory.includes(wi)) {
      if (this.inventory.length >= 3) {
        if (replace === undefined || !this.inventory.includes(replace)) {
          this.pendingWeapon = wi;
          return false;
        }
        if (this.stash.length < this.stashCapacity)
          this.stash.push(weapons[replace]);
        this.inventory[this.inventory.indexOf(replace)] = wi;
      } else this.inventory.push(wi);
      this.pendingWeapon = null;
      this.weapon = wi;
    } else if (mi >= 0 && !this.mods.has(mi)) {
      this.mods.add(mi);
      if (mi === 3) {
        this.maxHp++;
        this.hp++;
      }
    } else if (item === "Carga de PEM") this.emp++;
    else this.hp = Math.min(this.maxHp, this.hp + 1);
    this.msg(item.toUpperCase());
    this.sound.push("pickup");
    return true;
  }
  interact(replace?: number) {
    if (this.state !== "play") return;
    const r = this.room;
    if (
      r.type === "chest" &&
      !r.used &&
      dist(this.p, { x: W / 2, y: H / 2 }) < 100
    ) {
      const pool = weapons.filter(
        (_, i) =>
          !this.inventory.includes(i) && !this.stash.includes(weapons[i]),
      );
      const m = implants.filter(
        (_, i) => !this.mods.has(i) && !this.stash.includes(implants[i]),
      );
      if (!this.grant(pool[0] ?? m[0] ?? "Reparación de escudo", replace))
        return;
      r.used = true;
    }
    if (r.type === "clinic") {
      if (dist(this.p, this.offer(3)) < 90) {
        if (this.credits < 15) return this.msg("NECESITAS 15 CRÉDITOS");
        this.credits -= 15;
        this.stashCapacity++;
        this.sound.push("pickup");
        return this.msg("BAÚL AMPLIADO · " + this.stashCapacity + " ESPACIOS");
      }
      const i = this.stock.findIndex(
        (_, i) => dist(this.p, this.offer(i)) < 90,
      );
      if (i >= 0 && !this.sold.has(i)) {
        if (this.credits < 15) return this.msg("NECESITAS 15 CRÉDITOS");
        if (!this.grant(this.stock[i], replace)) return;
        this.credits -= 15;
        this.sold.add(i);
      }
    }
    if (
      r.type === "boss" &&
      r.clear &&
      dist(this.p, { x: W / 2, y: H / 2 }) < 100
    )
      this.state = "clear";
  }
  next() {
    this.level++;
    this.rooms = floor();
    this.emp = 2;
    this.stock = [];
    this.sold.clear();
    this.state = "play";
    this.enter(this.rooms[0], W / 2, H / 2);
  }
  step(dt: number, i: Input) {
    if (this.state !== "play") return;
    if (this.stop > 0) {
      this.stop -= dt;
      return;
    }
    if (this.slow > 0) {
      this.slow -= dt;
      dt *= 0.4;
    }
    this.time += dt;
    this.idle += dt;
    this.noticeTime -= dt;
    this.shake = Math.max(0, this.shake - dt * 22);
    this.damageFlash -= dt;
    this.inv -= dt;
    this.blinkCD -= dt;
    this.fireCD -= dt;
    if (this.vent > 0) {
      this.vent -= dt;
      this.heat = Math.max(54, this.heat - dt * (this.mods.has(0) ? 26 : 16));
    } else if (this.idle > 2) this.temp(-dt * 4);
    const speed = 228 * (this.hot ? 1.18 : 1) * (this.mods.has(1) ? 1.2 : 1),
      len = Math.hypot(i.dx, i.dy) || 1;
    this.move(this.p, (i.dx / len) * speed * dt, (i.dy / len) * speed * dt);
    this.aim = Math.atan2(i.aim.y - this.p.y, i.aim.x - this.p.x);
    if (i.fire && this.fireCD <= 0) this.fire();
    if (this.room.clear) {
      const n = this.neighbors();
      const side =
        this.p.y <= 19 && i.dy < 0
          ? 0
          : this.p.x >= W - 19 && i.dx > 0
            ? 1
            : this.p.y >= H - 19 && i.dy > 0
              ? 2
              : this.p.x <= 19 && i.dx < 0
                ? 3
                : -1;
      if (
        side >= 0 &&
        n[side] &&
        (side % 2 ? Math.abs(this.p.y - H / 2) : Math.abs(this.p.x - W / 2)) <
          68
      ) {
        this.enter(
          n[side]!,
          side === 1 ? 38 : side === 3 ? W - 38 : W / 2,
          side === 0 ? H - 38 : side === 2 ? 38 : H / 2,
        );
        return;
      }
    }
    for (const f of [...this.foes]) this.ai(f, dt);
    for (const s of this.shots) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 7) s.trail.shift();
      const x = s.x + s.vx * dt,
        y = s.y + s.vy * dt;
      const bx = x < 13 || x > W - 13 || this.solid(x, s.y, 3),
        by = y < 13 || y > H - 13 || this.solid(s.x, y, 3);
      if (bx || by) {
        if (s.bounce-- <= 0) {
          s.life = 0;
          continue;
        }
        if (bx) s.vx *= -1;
        if (by) s.vy *= -1;
        s.bounced++;
        s.hit.clear();
        this.burst(s, cyan);
        this.sound.push("ricochet");
      } else {
        s.x = x;
        s.y = y;
      }
      if (s.foe) {
        if (dist(s, this.p) < 14) {
          this.hurt();
          s.life = 0;
        }
      } else
        for (const f of this.foes) {
          if (
            f.spawn > 0 ||
            s.hit.has(f.id) ||
            dist(s, f) >
              (f.k === "boss" ? 36 : 18) + (s.type === "disc" ? 12 : 4)
          )
            continue;
          s.hit.add(f.id);
          this.hit(
            f,
            s.dmg * (s.bounced && this.mods.has(2) ? 1.25 : 1),
            s.bounced > 0,
            Math.atan2(s.vy, s.vx),
          );
          if (s.type === "pellet") {
            if (f.flash > 0) {
              f.stun = 0.25;
              if (
                dist(this.p, f) < 125 &&
                !this.fx.some((e) => e.type === "vent")
              ) {
                this.temp(-15);
                this.effect("vent", f, cyan, 0.18);
              }
            }
            s.life = 0;
            break;
          }
        }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
    this.foes = this.foes.filter((f) => f.hp > 0);
    if (!this.room.clear && !this.foes.length) {
      this.room.clear = true;
      this.sound.push("unlock");
      if (this.room.type === "combat") {
        this.msg(
          this.introductoryRoom === 0
            ? "SECTOR DESPEJADO · BUSCA LA PUERTA COFRE"
            : "SECTOR DESPEJADO",
        );
        if (
          this.introductoryRoom >= 0 &&
          this.introductoryRoom < 2 &&
          !this.room.orbs.length
        ) {
          this.room.orbs.push({ x: W / 2, y: H / 2, kind: "curacion" });
        }
        if (Math.random() < 0.22)
          this.grant(
            Math.random() < 0.5 ? "Carga de PEM" : "Reparación de escudo",
          );
      }
    }
    if (this.state === "play")
      this.room.orbs = this.room.orbs.filter((o) => {
        if (
          dist(o, this.p) > 24 ||
          (o.kind === "curacion" && this.hp >= this.maxHp)
        )
          return true;
        if (o.kind === "vital") {
          this.maxHp++;
          this.hp++;
        } else if (o.kind === "dorado") {
          this.hp = this.maxHp;
          this.armor = 2;
        } else this.hp++;
        this.burst(
          o,
          o.kind === "vital"
            ? "#ff5387"
            : o.kind === "dorado"
              ? "#ffd454"
              : "#73ffab",
        );
        this.sound.push("pickup");
        this.msg(
          o.kind === "vital"
            ? "ORBE VITAL · +1 CORAZÓN MÁXIMO"
            : o.kind === "dorado"
              ? "ORBE DORADO · VIDA COMPLETA Y 2 DE BLINDAJE"
              : "+1 VIDA",
        );
        return false;
      });
    for (const c of this.loot) {
      const d = dist(c, this.p);
      if (d < (this.mods.has(4) ? 205 : 92)) {
        const k = Math.min(1, (dt * 380) / (d || 1));
        c.x += (this.p.x - c.x) * k;
        c.y += (this.p.y - c.y) * k;
      }
      if (d < 20) {
        this.credits += c.v;
        this.effect("text", c, lime, 0.65, "+" + c.v);
        c.v = 0;
        this.sound.push("pickup");
      }
    }
    this.loot = this.loot.filter((c) => c.v);
    for (const f of this.fx) {
      f.t -= dt;
      f.x += f.vx * dt;
      f.y += (f.vy - (f.type === "text" ? 35 : 0)) * dt;
    }
    this.fx = this.fx.filter((f) => f.t > 0);
  }
  ai(f: Foe, dt: number) {
    if (f.hp <= 0) return;
    f.flash -= dt;
    f.spawn -= dt;
    if (f.spawn > 0) return;
    f.stun -= dt;
    if (f.stun > 0) return;
    f.t -= dt;
    const a = Math.atan2(this.p.y - f.y, this.p.x - f.x),
      d = dist(f, this.p),
      v = enemies[f.k].speed;
    const shoot = (a: number, v = 175) =>
      this.projectile(f, a, v, "hostile", 1, 7, 0, true);
    if (f.k === "hunter" && f.charge > 0) {
      f.charge -= dt;
      if (f.charge < 0.35)
        this.move(
          f,
          Math.cos(f.angle) * 690 * dt,
          Math.sin(f.angle) * 690 * dt,
        );
      if (d < 26) this.hurt();
      return;
    }
    f.angle = a;
    if (f.k === "sentry") {
      const radial = clamp((d - 210) / 80, -1, 1);
      this.move(
        f,
        (Math.cos(a) * radial - Math.sin(a) * 0.7) * v * dt,
        (Math.sin(a) * radial + Math.cos(a) * 0.7) * v * dt,
      );
      if (f.t <= 0) {
        const early = this.introductoryRoom >= 0 && this.introductoryRoom < 2;
        shoot(a, early ? 135 : 200);
        f.burst++;
        f.t = early ? 2.2 : f.burst % 3 ? 0.16 : 1.8;
      }
    }
    if (f.k === "aegis") {
      if (d > 80) this.move(f, Math.cos(a) * v * dt, Math.sin(a) * v * dt);
      if (f.t <= 0) {
        shoot(a);
        f.t = 1.8;
      }
    }
    if (f.k === "node" && f.t <= 0) {
      for (let j = 0; j < 9; j++) shoot(f.seq * 0.28 + (j * TAU) / 9, 133);
      f.seq++;
      f.t = 1.75;
    }
    if (f.k === "hunter" && f.t <= 0) {
      f.charge = 1;
      f.t = 2.8;
      this.sound.push("warn");
    }
    if (f.k === "boss") {
      if (f.hp < f.max * 0.5 && f.phase === 1) {
        f.phase = 2;
        this.stop = 0.06;
        this.burst(f, pink);
        this.sound.push("alarm");
      }
      if (f.t <= 0) {
        f.seq++;
        const phase = f.seq % 4;
        if (phase === 1 || phase === 3) {
          const count = this.level === 1 ? 20 : 28;
          for (let j = 0; j < count; j++)
            if ((j + f.seq) % 9 > 1)
              shoot(a + (j * TAU) / count, phase === 1 ? 140 : 175);
          f.t = 2;
        } else if (phase === 0 && f.phase === 2 && this.foes.length < 4) {
          this.spawn("sentry", f.x - 130, f.y);
          this.spawn("sentry", f.x + 130, f.y);
          f.t = 2.6;
        } else {
          f.charge = 2.45;
          f.angle = a - 1.05;
          f.burst = f.angle;
          f.t = 3.2;
          this.sound.push("warn");
        }
      }
      if (f.charge > 0) {
        f.charge -= dt;
        f.angle = f.burst + Math.max(0, 1.65 - f.charge) * 1.12;
        if (
          f.charge < 1.65 &&
          Math.cos(a - f.angle) > 0 &&
          Math.abs(Math.sin(a - f.angle) * d) < 12
        )
          this.hurt();
      }
    }
    if (d < (f.k === "boss" ? 42 : 20)) this.hurt();
  }
}
