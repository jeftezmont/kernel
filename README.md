# KERNEL

Roguelite cyberpunk de vista cenital y lluvia de balas, con look vectorial neón y efecto CRT. Se juega gratis en el navegador, en PC, Mac, iPhone, iPad y Android.

**Jugar:** https://kernel.jeftezmont.me · **Wiki:** https://kernel.jeftezmont.me/wiki/

Bajas 8 pisos en 4 sectores hasta ROOT // KERNEL. Cada kill sube tu calor; desde 50 °C entras en Overclock (+35 % de daño) y a 100 °C te sobrecalientas.

2026 · Jefté Montenegro · ISNOM AI Labs. Diseño: Nehemías · Visual: Bez · Build y deploy: Debian · The GOAT.

## Controles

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

## Pisos

- **Dos rutas al jefe** desde el piso 2: una corta (2 salas) y una larga (4–5 salas con cofres, élite y a veces bóveda). Se juntan en una sala de **Respiro** (+1 vida y núcleo frío, una vez por piso) antes del jefe.
- **Salas con objetivo:** Oleadas, Sobrevive 30 s, Núcleo, Élite (suelta llave de bóveda), Zona fría y Mini-jefe en pisos pares.
- **Coberturas por sector:** cada uno de los 4 sectores tiene sus propias plantillas.
- **Evento de piso:** uno al azar por piso, de 10 posibles (por ejemplo «Apagón»).
- **Modo sin fin:** tras vencer al kernel, antes de cada piso eliges 1 de 3 modificadores (12 en total). Se acumulan y suben la dificultad y los puntos.
- **Minimapa y mapa:** el minimapa muestra las salas con un icono por tipo; el mapa completo pausa el juego y enseña las dos rutas, el evento activo y una leyenda.

## Estructura del repo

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
  net/account.ts      cliente de cuentas y guardado en la nube
  style.css, mobile.css
worker/index.ts       Worker de Cloudflare: API /api/* (cuentas, sesiones, partidas)
migrations/           esquema de la base D1
public/
  wiki/               wiki (index.html lee wiki.md, copia del documento de Craft)
  og/                 miniaturas 1200×630
  robots.txt, sitemap.xml, llms.txt, verses.json, manifest
tools/og/             fuente y script de las miniaturas
prompts/              historial de prompts (17–21) para Codex y Claude
```

## Desarrollo

```bash
npm install
npm run dev        # Vite en local (sin API de cuentas)
npm run build      # tsc + vite build → dist/
npx tsc -p worker  # revisa los tipos del Worker
```

## Despliegue

Todo vive en el Worker `kernel` de Cloudflare (`wrangler.jsonc`): los archivos de `dist/` como assets y `worker/index.ts` para `/api/*`. Dominio: `kernel.jeftezmont.me`.

```bash
npm run build
npx wrangler deploy
npx wrangler d1 migrations apply kernel --remote   # solo si hay migraciones nuevas
```

## Cuentas y guardado en la nube

Opcional para el jugador. Cuenta con correo y contraseña (PBKDF2, bloqueo tras 8 intentos fallidos en 15 min); passkey como extra. Al entrar, el progreso local se mezcla con el de la nube sin perder nada: desbloqueos y cosméticos se unen, y los fragmentos se calculan como «ganados − gastados».

Base: D1 `kernel`. Secretos del Worker (`npx wrangler secret put …`):

| Secreto | Para qué | Estado |
| --- | --- | --- |
| `RESEND_API_KEY` | enlace «Olvidé mi contraseña» por correo | pendiente |
| `TURNSTILE_SECRET` (+ `TURNSTILE_SITEKEY` en vars) | captcha en registro y entrada | código comentado, pendiente |

El inicio de sesión con Google y Apple está comentado en `worker/index.ts`.

## Wiki

`public/wiki/wiki.md` es la copia publicada del documento «KERNEL · Wiki» de Craft; `public/wiki/index.html` la convierte en página (búsqueda, filtros por estado, calculadora de golpes). La sección «Estado de implementación» lleva el registro de cada cambio.

## Miniaturas

```bash
sh tools/og/render.sh   # regenera public/og/*.jpg con Chrome sin interfaz
```
