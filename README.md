<p align="center"><img src="public/icons/kernel-192.png" width="96" alt="KERNEL"></p>

<h1 align="center">KERNEL</h1>

<p align="center">
  <b>Roguelite cyberpunk de lluvia de balas, con look vectorial neón y efecto CRT.</b><br>
  <i>A cyberpunk bullet-hell roguelite with a neon vector look and a CRT effect.</i><br><br>
  <a href="https://kernel.jeftezmont.me">Jugar / Play</a> · <a href="https://kernel.jeftezmont.me/wiki/">Wiki</a>
</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white">
  <img alt="D1" src="https://img.shields.io/badge/DB-D1-F38020?logo=cloudflare&logoColor=white">
  <img alt="Passkeys" src="https://img.shields.io/badge/Passkeys-WebAuthn-4A4A4A">
</p>

<p align="center">
  <a href="#-espa%C3%B1ol">🇲🇽 Español</a> · <a href="#-english">🇺🇸 English</a>
</p>

---

# 🇲🇽 Español

KERNEL es un roguelite cyberpunk de vista cenital y lluvia de balas, con look vectorial neón y efecto CRT. Se juega gratis en el navegador, en PC, Mac, iPhone, iPad y Android. También hay un port nativo para iOS: [kernel-ios](https://github.com/jeftezmont/kernel-ios).

Bajas 8 pisos en 4 sectores hasta ROOT // KERNEL. Cada kill sube tu calor; desde 50 °C entras en Overclock (+35 % de daño) y a 100 °C te sobrecalientas.

**Jugar:** https://kernel.jeftezmont.me · **Wiki:** https://kernel.jeftezmont.me/wiki/

2026 · Jefté Montenegro · ISNOM AI Labs. Diseño: Nehemías · Visual: Bez · Build y deploy: Debian · The GOAT.

## ✨ Lo que incluye

- 8 pisos en 4 sectores, con jefes por sector.
- Pisos con **dos rutas al jefe** desde el piso 2, salas con objetivo y un evento de piso al azar.
- **Modo sin fin** con modificadores que se acumulan.
- Minimapa y mapa del piso, inventario, vestidor de cosméticos, tienda (Ripperdoc) y lore.
- **Controles táctiles** pensados para celular: palanca flotante y apuntado asistido.
- **Cuentas opcionales** con guardado en la nube: correo y contraseña, y passkey como extra.
- Wiki en el propio sitio, con búsqueda y calculadora de golpes.

## 🎮 Controles

| Acción | PC / Mac | Celular |
| --- | --- | --- |
| Mover | WASD o flechas | palanca izquierda (aparece donde tocas) |
| Apuntar y disparar | mouse + clic izquierdo | mando rosa: tocar dispara al enemigo marcado, arrastrar elige otro |
| Salto (blink) | Espacio o clic derecho | SALTO |
| Ranura 1 · arma | 1, Q / E, rueda | tarjeta 1 (toque o deslizar) |
| Ranura 2 · PEM | 2 o C | tarjeta 2 |
| Ranura 3 · power-up | 3 | tarjeta 3 |
| Interactuar | F | USAR |
| Inventario | Tab | INV |
| Mapa del piso | M o botón Mapa | tocar el minimapa |
| Pausa y menús | Esc (1–4 cambian de pestaña) | ⏸ |
| Modo grande / pantalla completa | G / F11 | — |

Puertas y objetos no necesitan tecla: se cruzan y se recogen caminando.

## 🏙️ Pisos

- **Dos rutas al jefe** desde el piso 2: una corta (2 salas) y una larga (4–5 salas con cofres, élite y a veces bóveda). Se juntan en una sala de **Respiro** (+1 vida y núcleo frío, una vez por piso) antes del jefe.
- **Salas con objetivo:** Oleadas, Sobrevive 30 s, Núcleo, Élite (suelta llave de bóveda), Zona fría y Mini-jefe en pisos pares.
- **Coberturas por sector:** cada uno de los 4 sectores tiene sus propias plantillas.
- **Evento de piso:** uno al azar por piso, de 10 posibles (por ejemplo «Apagón»).
- **Modo sin fin:** tras vencer al kernel, antes de cada piso eliges 1 de 3 modificadores (12 en total). Se acumulan y suben la dificultad y los puntos.
- **Minimapa y mapa:** el minimapa muestra las salas con un icono por tipo; el mapa completo pausa el juego y enseña las dos rutas, el evento activo y una leyenda.

```mermaid
flowchart LR
    S1["Piso 1"] --> S2{"Desde el piso 2"}
    S2 -->|"ruta corta · 2 salas"| R["Respiro<br/>+1 vida y núcleo frío"]
    S2 -->|"ruta larga · 4–5 salas<br/>cofres, élite, bóveda"| R
    R --> B["Jefe del sector"]
    B --> N["Siguiente piso"]
    N -.->|"tras vencer al kernel"| E["Modo sin fin<br/>1 de 3 modificadores"]
```

## 🧭 Cómo funciona

El juego corre entero en el navegador (TypeScript, sin motor). Un Worker de Cloudflare sirve los archivos compilados y, solo para `/api/*`, atiende las cuentas y el guardado en la nube.

```mermaid
flowchart LR
    subgraph Navegador
        M["main.ts<br/>bucle, entrada, HUD, menús"]
        G["game/ · sim.ts<br/>simulación, jefes, eventos"]
        L["levels/<br/>generación del piso"]
        RN["render/<br/>arena, minimapa, armas"]
        AC["net/account.ts<br/>cuenta y guardado"]
        M --> G
        M --> L
        M --> RN
        M --> AC
    end

    subgraph CF["Cloudflare · Worker kernel"]
        AS["Assets<br/>dist/"]
        API["API /api/*<br/>cuentas, sesiones, partidas"]
    end

    Navegador -->|"carga el juego"| AS
    AC -->|"opcional"| API
    API --> D1[("D1 kernel")]
    API --> RS["Resend<br/>correo"]
```

### Guardado en la nube

Opcional para el jugador. Al entrar, el progreso local se mezcla con el de la nube sin perder nada: desbloqueos y cosméticos se unen, y los fragmentos se calculan como «ganados − gastados».

```mermaid
sequenceDiagram
    actor J as Jugador
    participant N as Navegador
    participant W as Worker
    participant D as D1

    J->>N: Entra con correo y contraseña
    N->>W: POST /api/login
    W-->>N: Sesión
    N->>W: GET /api/save
    W->>D: Lee la partida
    D-->>W: Progreso en la nube
    W-->>N: Progreso en la nube
    N->>N: Mezcla con el progreso local
    N->>W: PUT /api/save
```

## 🗂️ Estructura del repo

```
index.html            página del juego (SEO, Open Graph, JSON-LD)
src/
  main.ts             bucle principal, entrada, HUD, menús, cuenta
  game/               simulación: sim.ts, jefes por sector, objetivos de sala, eventos de piso,
                      modo sin fin, autoAim, tutorial, save, input
  levels/             generación del piso (rutas, salas, coberturas)
  data/               catálogo, dificultad, power-ups, lore, cosméticos, tienda,
                      eventos, modificadores, plantillas por sector
  render/             arena, minimapa y mapa, armas, cámara táctil, Ripperdoc, inventario,
                      vestidor, lore
  audio/              síntesis de sonido
  net/account.ts      cliente de cuentas y guardado en la nube
  style.css, mobile.css
worker/index.ts       Worker de Cloudflare: API /api/* (cuentas, sesiones, partidas)
migrations/           esquema de la base D1
public/
  wiki/               wiki (index.html lee wiki.md, copia del documento de Craft)
  og/                 miniaturas 1200×630
  icons/              íconos de la app web
  robots.txt, sitemap.xml, llms.txt, verses.json, manifest
tools/og/             fuente y script de las miniaturas
prompts/              historial de prompts (17–21) para Codex y Claude
```

## 🛠️ Desarrollo

```bash
npm install
npm run dev        # Vite en local (sin API de cuentas)
npm run build      # tsc + vite build → dist/
npx tsc -p worker  # revisa los tipos del Worker
```

## 🚀 Despliegue

Todo vive en el Worker `kernel` de Cloudflare (`wrangler.jsonc`): los archivos de `dist/` como assets y `worker/index.ts` para `/api/*`. Dominio: `kernel.jeftezmont.me`.

```bash
npm run build
npx wrangler deploy
npx wrangler d1 migrations apply kernel --remote   # solo si hay migraciones nuevas
```

### Cuentas y secretos

Cuenta con correo y contraseña (PBKDF2, bloqueo tras 8 intentos fallidos en 15 min); passkey como extra. Base: D1 `kernel`. Secretos del Worker (`npx wrangler secret put …`):

| Secreto | Para qué | Estado |
| --- | --- | --- |
| `RESEND_API_KEY` | enlace «Olvidé mi contraseña» por correo | pendiente |
| `TURNSTILE_SECRET` (+ `TURNSTILE_SITEKEY` en vars) | captcha en registro y entrada | código comentado, pendiente |

El inicio de sesión con Google y Apple está comentado en `worker/index.ts`.

## 📚 Wiki y miniaturas

`public/wiki/wiki.md` es la copia publicada del documento «KERNEL · Wiki» de Craft; `public/wiki/index.html` la convierte en página (búsqueda, filtros por estado, calculadora de golpes). La sección «Estado de implementación» lleva el registro de cada cambio.

```bash
sh tools/og/render.sh   # regenera public/og/*.jpg con Chrome sin interfaz
```

## 📄 Licencia y autoría

Sin licencia publicada: todos los derechos reservados. © 2026 Jefté Montenegro · ISNOM AI Labs.

---

# 🇺🇸 English

KERNEL is a top-down cyberpunk bullet-hell roguelite with a neon vector look and a CRT effect. It is free to play in the browser, on PC, Mac, iPhone, iPad and Android. There is also a native iOS port: [kernel-ios](https://github.com/jeftezmont/kernel-ios).

You descend 8 floors across 4 sectors down to ROOT // KERNEL. Every kill raises your heat; from 50 °C you enter Overclock (+35% damage) and at 100 °C you overheat.

**Play:** https://kernel.jeftezmont.me · **Wiki:** https://kernel.jeftezmont.me/wiki/

2026 · Jefté Montenegro · ISNOM AI Labs. Design: Nehemías · Visual: Bez · Build and deploy: Debian · The GOAT.

## ✨ What's in it

- 8 floors across 4 sectors, with a boss per sector.
- Floors with **two routes to the boss** from floor 2, objective rooms and a random floor event.
- **Endless mode** with stacking modifiers.
- Minimap and floor map, inventory, cosmetics wardrobe, shop (Ripperdoc) and lore.
- **Touch controls** built for phones: floating stick and assisted aiming.
- **Optional accounts** with cloud saves: email and password, with a passkey as an extra.
- An in-site wiki with search and a hit calculator.

## 🎮 Controls

| Action | PC / Mac | Mobile |
| --- | --- | --- |
| Move | WASD or arrows | left stick (appears where you touch) |
| Aim and shoot | mouse + left click | pink pad: tap fires at the marked enemy, drag picks another |
| Jump (blink) | Space or right click | SALTO |
| Slot 1 · weapon | 1, Q / E, wheel | card 1 (tap or swipe) |
| Slot 2 · EMP | 2 or C | card 2 |
| Slot 3 · power-up | 3 | card 3 |
| Interact | F | USAR |
| Inventory | Tab | INV |
| Floor map | M or the Map button | tap the minimap |
| Pause and menus | Esc (1–4 switch tabs) | ⏸ |
| Big mode / full screen | G / F11 | — |

Doors and items need no key: you walk through and pick them up by walking over them.

## 🏙️ Floors

- **Two routes to the boss** from floor 2: a short one (2 rooms) and a long one (4–5 rooms with chests, an elite and sometimes a vault). They merge in a **Respiro** (breather) room (+1 life and a cold core, once per floor) before the boss.
- **Objective rooms:** Waves, Survive 30 s, Core, Elite (drops a vault key), Cold zone and Mini-boss on even floors.
- **Cover per sector:** each of the 4 sectors has its own templates.
- **Floor event:** one at random per floor, out of 10 possible (for example "Blackout").
- **Endless mode:** after beating the kernel, before each floor you pick 1 of 3 modifiers (12 in total). They stack and raise difficulty and points.
- **Minimap and map:** the minimap shows rooms with an icon per type; the full map pauses the game and shows both routes, the active event and a legend.

```mermaid
flowchart LR
    S1["Floor 1"] --> S2{"From floor 2"}
    S2 -->|"short route · 2 rooms"| R["Respiro<br/>+1 life and cold core"]
    S2 -->|"long route · 4–5 rooms<br/>chests, elite, vault"| R
    R --> B["Sector boss"]
    B --> N["Next floor"]
    N -.->|"after beating the kernel"| E["Endless mode<br/>1 of 3 modifiers"]
```

## 🧭 How it works

The game runs entirely in the browser (TypeScript, no engine). A Cloudflare Worker serves the built files and, only for `/api/*`, handles accounts and cloud saves.

```mermaid
flowchart LR
    subgraph Browser
        M["main.ts<br/>loop, input, HUD, menus"]
        G["game/ · sim.ts<br/>simulation, bosses, events"]
        L["levels/<br/>floor generation"]
        RN["render/<br/>arena, minimap, weapons"]
        AC["net/account.ts<br/>account and saves"]
        M --> G
        M --> L
        M --> RN
        M --> AC
    end

    subgraph CF["Cloudflare · Worker kernel"]
        AS["Assets<br/>dist/"]
        API["API /api/*<br/>accounts, sessions, saves"]
    end

    Browser -->|"loads the game"| AS
    AC -->|"optional"| API
    API --> D1[("D1 kernel")]
    API --> RS["Resend<br/>email"]
```

### Cloud saves

Optional for the player. On sign-in, local progress is merged with the cloud's without losing anything: unlocks and cosmetics are united, and shards are computed as "earned − spent".

```mermaid
sequenceDiagram
    actor P as Player
    participant B as Browser
    participant W as Worker
    participant D as D1

    P->>B: Signs in with email and password
    B->>W: POST /api/login
    W-->>B: Session
    B->>W: GET /api/save
    W->>D: Reads the save
    D-->>W: Cloud progress
    W-->>B: Cloud progress
    B->>B: Merges with local progress
    B->>W: PUT /api/save
```

## 🗂️ Repo structure

```
index.html            game page (SEO, Open Graph, JSON-LD)
src/
  main.ts             main loop, input, HUD, menus, account
  game/               simulation: sim.ts, per-sector bosses, room objectives, floor events,
                      endless mode, autoAim, tutorial, save, input
  levels/             floor generation (routes, rooms, cover)
  data/               catalog, difficulty, power-ups, lore, cosmetics, shop,
                      events, modifiers, per-sector templates
  render/             arena, minimap and map, weapons, touch camera, Ripperdoc, inventory,
                      wardrobe, lore
  audio/              sound synthesis
  net/account.ts      accounts and cloud-save client
  style.css, mobile.css
worker/index.ts       Cloudflare Worker: /api/* (accounts, sessions, saves)
migrations/           D1 schema
public/
  wiki/               wiki (index.html reads wiki.md, a copy of the Craft document)
  og/                 1200×630 thumbnails
  icons/              web app icons
  robots.txt, sitemap.xml, llms.txt, verses.json, manifest
tools/og/             thumbnail source and script
prompts/              prompt history (17–21) for Codex and Claude
```

## 🛠️ Development

```bash
npm install
npm run dev        # local Vite (no accounts API)
npm run build      # tsc + vite build → dist/
npx tsc -p worker  # type-check the Worker
```

## 🚀 Deploy

Everything lives in the Cloudflare Worker `kernel` (`wrangler.jsonc`): the files in `dist/` as assets and `worker/index.ts` for `/api/*`. Domain: `kernel.jeftezmont.me`.

```bash
npm run build
npx wrangler deploy
npx wrangler d1 migrations apply kernel --remote   # only when there are new migrations
```

### Accounts and secrets

Email and password accounts (PBKDF2, lockout after 8 failed attempts in 15 min); passkey as an extra. Database: D1 `kernel`. Worker secrets (`npx wrangler secret put …`):

| Secret | Purpose | Status |
| --- | --- | --- |
| `RESEND_API_KEY` | "Forgot my password" email link | pending |
| `TURNSTILE_SECRET` (+ `TURNSTILE_SITEKEY` in vars) | captcha on sign-up and sign-in | code commented out, pending |

Google and Apple sign-in are commented out in `worker/index.ts`.

## 📚 Wiki and thumbnails

`public/wiki/wiki.md` is the published copy of the Craft document "KERNEL · Wiki"; `public/wiki/index.html` turns it into a page (search, status filters, hit calculator). The "Estado de implementación" section keeps the log of every change.

```bash
sh tools/og/render.sh   # regenerate public/og/*.jpg with headless Chrome
```

## 📄 License and author

No published license: all rights reserved. © 2026 Jefté Montenegro · ISNOM AI Labs.
