---
source: craft
document: KERNEL · Wiki
blockId: c766b207-f3e8-7a29-9b21-a3c784937fb6
craftUrl: craftdocs://open?spaceId=0e92e3e6-8f0c-04b9-a009-64c691c75f28&blockId=c766b207-f3e8-7a29-9b21-a3c784937fb6
modified: 2026-11-29T02:30:00-06:00
synced: 2026-11-29T02:30:00-06:00
---

Manual de KERNEL: empieza por la Guía del jugador. Actualizado 2026-11-29.

Roguelite cyberpunk de vista cenital, estilo Enter the Gungeon, con look vectorial neón y efecto CRT. Bajas **8 pisos en 4 sectores** hasta ROOT // KERNEL, subes tu calor con cada kill y decides cuánto arriesgar antes de sobrecalentarte.

- **Género:** Roguelite top-down
- **Plataforma:** Web (PC, Mac y celular) · app nativa para iPhone y iPad (beta en TestFlight)
- **Motor:** Vite + TypeScript + Canvas en la web · Swift + SwiftUI en iOS
- **Partida:** 8 pisos · ≈ 40 min
- **Diseño:** Nehemías
- **Visual:** Bez
- **Build / deploy:** Debian · The GOAT

## 00 Guía del jugador

Todo lo que necesitas para jugar, en una página. El resto de la wiki es el manual completo: armas, jefes, economía y números.

### Dónde jugar

| Dónde | Cómo | Controles |
| --- | --- | --- |
| PC y Mac | Navegador en kernel.jeftezmont.me | Teclado y mouse · G modo grande · F11 pantalla completa |
| Celular (navegador) | La misma dirección; puedes añadirla a la pantalla de inicio | Táctiles |
| iPhone y iPad | App nativa KERNEL, beta en TestFlight por invitación · iOS 27.2 o más reciente | Táctiles, en horizontal |

### Cómo se juega en un minuto

- Bajas **8 pisos** hasta ROOT // KERNEL. Cada piso tiene salas de combate, cofres, una clínica Ripperdoc y un jefe.
- Cada kill sube tu **calor**. Desde **50 °C** entras en **Overclock**: +35 % de daño y más velocidad. A **100 °C** te sobrecalientas: durante 3 s pierdes el Overclock y el salto. Si dejas de matar, el calor baja solo.
- Las puertas se cruzan caminando y los objetos se recogen pasando encima. USAR abre cofres y la clínica.
- Gastas **créditos** en la Ripperdoc (mejoras de arma, implantes, curación). Los **fragmentos** que ganas desbloquean armas y cosméticos para las siguientes partidas.
- Si mueres, vuelves al inicio o al último elevador de checkpoint (pisos 3, 5 y 7).

### Controles

| Acción | PC / Mac | Celular (web) | App iPhone / iPad |
| --- | --- | --- | --- |
| Mover | WASD o flechas | Palanca izquierda | Palanca izquierda (aparece donde tocas) |
| Apuntar y disparar | Mouse + clic izquierdo | Mando rosa | Mando rosa · apuntado asistido |
| Salto (blink) | Espacio o clic derecho | SALTO | SALTO |
| Ranura 1 · arma | 1, Q / E o rueda | Ranura 1 | Ranura 1 (toca para cambiar) |
| Ranura 2 · PEM | 2 o C | PEM | PEM |
| Ranura 3 · power-up | 3 | Ranura 3 | Ranura 3 |
| Usar | F | USAR | USAR |
| Inventario | Tab | INV | INV |
| Mapa | M | Toca el minimapa | Toca el minimapa |
| Pausa y ajustes | Esc | ⏸ | ⏸ |

### Consejos para empezar

- **No te quedes quieto.** Las torretas te bajan la vida rápido si no te mueves.
- **Rebota el disco.** Un kill con rebote da más calor y más créditos.
- **Juega en Overclock**, entre 50 y 99 °C: es donde más daño haces y donde ganas el doble de créditos por kill. Cerca de 100 °C, mide tus kills para no sobrecalentarte en mal momento.
- **El PEM borra las balas cercanas.** Guárdalo para cuando te rodeen.
- **Empieza en Fácil** y haz el Tutorial del menú. El apuntado asistido viene encendido en móvil.

### App para iPhone y iPad

KERNEL también es una app nativa (Swift) para iPhone y iPad, en horizontal. Es el mismo juego, adaptado al tacto:

- Salas un 35 % más grandes para tener espacio con el pulgar, con la cámara siguiéndote y algunos enemigos más por sala.
- Controles con efecto de vidrio (Liquid Glass), menús centrados y ajustes con interruptores.
- El progreso se guarda en el dispositivo. Por ahora no comparte progreso con la web ni tiene cuentas.
- Está en beta en TestFlight. Para probarla hace falta invitación.

### Preguntas frecuentes

- **¿Se guarda mi progreso?** Sí. En la web se guarda en tu navegador, y si creas una cuenta también en la nube. En la app de iOS se guarda en el dispositivo.
- **¿La app y la web comparten progreso?** Todavía no; son partidas separadas.
- **¿Necesito internet?** La app de iOS funciona sin conexión. La web necesita conexión para cargar.
- **Está muy difícil, ¿qué hago?** Baja a Fácil, deja encendido el apuntado asistido y repite el Tutorial desde el menú o desde la pausa.
- **¿Dónde veo armas, jefes y números?** En las secciones de abajo; la calculadora de golpes está al final.

## Pilares de diseño

Propuesta de diseño · 2026-11-20 · pendiente de veto de Jefté

### El calor es poder

El Overclock es la decisión central de riesgo/recompensa.

### Todo se lee

Todo ataque avisa con un telegraph neón; no hay golpes injustos.

### Runs cortas, decisiones rápidas

Partida completa ≈ 40 min; las elecciones se toman en segundos.

### Cada arma, un estilo

Las armas cambian cómo te mueves, no solo los números.

## 01 Estructura

### Partida — Aprobado, en implementación

**8 pisos en 4 sectores de 2.** Cada sector tiene su paleta (Bez) y sus enemigos. La partida completa dura unos **40 min**. Ganas al vencer a **ROOT // KERNEL** en el piso 8; después puedes seguir en un modo sin fin opcional.

- S1 · cian
- S2 · lima ácido
- S3 · ámbar
- S4 · rosa / rojo

### Cada piso — Aprobado, en implementación

| Elemento | Cantidad |
| --- | --- |
| Entrada | 1 |
| Combate | 4–5 salas |
| Cofre | 2 fijas + 30 % Bóveda |
| Clínica Ripperdoc | 1 |
| Jefe | 1 · cierra el piso |

### Dificultad — En código

Prompt 23 (Claude), 2026-11-20. Se elige al iniciar la incursión y se guarda. La palanca principal es cuántos enemigos salen por sala de combate (máximo 16); la vida y los puntos se ajustan un poco. Subido en el prompt 35: las salas se veían vacías y con apuntado asistido el juego era fácil.

| Modo | Enemigos por sala | Vida de enemigos y jefes | Puntos |
| --- | --- | --- | --- |
| Fácil | ×0.9 | −15 % | ×0.75 |
| Medio | ×1.35 | base | ×1 |
| Difícil | ×2 | +15 % | ×1.5 |

Base por sala (antes de multiplicar): 4 + piso, máximo 9. Con apuntado asistido o disparo automático activos (celular o escritorio), las salas traen ×1.3 enemigos más. Máximo 16 por sala. Ejemplo en piso 1: Medio 7 (9 con asistido), Difícil 10 (13 con asistido).

### Jugador al iniciar

| Dato | Valor |
| --- | --- |
| Vida | 4 corazones |
| Invulnerable tras golpe | 1.1 s |
| PEM | 2 |
| Movilidad | blink |
| Baúl | 2 espacios |
| Arma inicial | Disco de plasma |

### Encuentros del piso 1, en orden — En código

| # | Enemigos |
| --- | --- |
| 1 | Sentry |
| 2 | Sentry · Sentry |
| 3 | Sentry · Node |
| 4 | Sentry · Hunter · Node |
| 5 | Sentry · Aegis · Node |

### FIG. 1 — Ruta de la partida

Ruta de la partida: 8 pisos en 4 sectores de 2, con elevadores de checkpoint en los pisos 3, 5 y 7, y victoria al vencer a ROOT // KERNEL en el piso 8.

| Sector | Paleta | Piso | HP del jefe | Jefe | Tras el jefe |
| --- | --- | --- | --- | --- | --- |
| Sector 1 | cian | Piso 1 | 700 HP | DAEMON-01 |  |
| Sector 1 | cian | Piso 2 | 1080 HP | PROXY | ▲ Elevador · checkpoint piso 3 |
| Sector 2 | lima ácido | Piso 3 | 1260 HP | BOTNET |  |
| Sector 2 | lima ácido | Piso 4 | 1440 HP | ICE | ▲ Elevador · checkpoint piso 5 |
| Sector 3 | ámbar | Piso 5 | 1620 HP | FORK |  |
| Sector 3 | ámbar | Piso 6 | 1800 HP | WATCHDOG | ▲ Elevador · checkpoint piso 7 |
| Sector 4 | rosa / rojo | Piso 7 | 1980 HP | GHOST |  |
| Sector 4 | rosa / rojo | Piso 8 | 2160 HP | ROOT // KERNEL | Victoria; después: modo sin fin opcional |

**FIG. 1.** Ruta aprobada el 2026-11-20. HP del jefe = 900 × (1 + 0.20 × (piso − 1)); el piso 1 usa 700. Vencer al jefe de cada sector activa un elevador de checkpoint (ver 09).

### FIG. 2 — Un piso

Orden del piso (salas del piso en orden aleatorio, salvo entrada, clínica, jefe y elevador):

| Paso | Qué es | Nota |
| --- | --- | --- |
| Entrada | inicio del piso |  |
| Combate × 4–5 | salas del piso · orden aleatorio | 20 % de cofre chico al limpiar |
| Cofre ×2 | fijas |  |
| Bóveda | 30 % · llave |  |
| Clínica | Ripperdoc |  |
| Jefe | 10 fragmentos |  |
| Elevador → piso +1 |  | checkpoint al cerrar sector |

**FIG. 2.** En código: 8 pisos, cada uno con sala de cofre común, sala de cofre raro, 30 % de Bóveda y 20 % de cofre chico al limpiar una sala de combate.

### Layouts de sala — Propuesta de diseño

Seis plantillas, reutilizadas en todos los sectores: **arena abierta**, **4 pilares**, **pasillo**, **forma de L**, **anillo** (bloque central) y **cruz**.

### Trampas por sector — Propuesta de diseño

También dañan a los enemigos (**30** de daño), así que se pueden usar tácticamente. Al jugador le quitan **1 corazón**. Toda trampa avisa ≥ **0.6 s** con telegraph neón. Máximo 1 tipo de trampa por sala. ≈ 50 % de las salas de combate tienen trampas desde el piso 2. En el piso 1, las salas 1–2 no tienen trampas. Las arenas de jefe no tienen trampas, salvo lo ya definido en el prompt de ese jefe.

| Sector | Pisos | Trampa |
| --- | --- | --- |
| S1 | 1–2 | Rejas láser que cruzan la sala. Ciclo 2.0 s encendidas / 1.5 s apagadas. Parpadeo de aviso 0.6 s. |
| S2 | 3–4 | Carriles de datos que empujan 80 px/s (jugador y enemigos) + ventilaciones de coolant cada 4 s (−15 °C al jugador, r=60). Las ventilaciones no quitan corazón. |
| S3 | 5–6 | Minas lógicas en pares. Se arman 1 s después de entrar; explotan 0.8 s después de pisar cerca (r=70). |
| S4 | 7–8 | Salas oscuras (luz del jugador radio 220 px; las balas enemigas siempre se ven) + losetas glitch que parpadean 0.8 s y luego hacen daño. |

### Sala secreta NULLWALL — Propuesta de diseño

**En código desde el prompt 15 (2026-11-20):** sala secreta NULLWALL desde el piso 2 con 15 % por piso, se abre con calor ≥ 80 °C (o cualquier golpe si traes NULLWALL); dentro, Bóveda gratis, 5 fragmentos y un terminal de lore (los 7 registros están en código desde el prompt 17). Se mantiene lo ya aprobado: implante legendario en cofres al 10 % y en la Bóveda; brecha de 5 s a 100 °C (daño ×2, borra proyectiles enemigos, enemigos al 50 %); calor a 54 °C al cerrar; −1 corazón máximo (mínimo 1) y aparece un Hunter; aviso en la 3.ª brecha; 3 brechas en una partida desbloquean el cosmético Ala NULLWALL.

La idea histórica de desbloquear la sala con 3 brechas no se adopta. **Desde el piso 2, 15 % por piso** hay una sala secreta detrás de un muro con una marca tenue de grieta-glitch. Se abre al golpearla con calor ≥ 80 °C, o con cualquier golpe si traes NULLWALL. Dentro: 1 cofre de Bóveda gratis + 5 fragmentos + un terminal de lore (7 registros, abajo; escritos por Claude y aprobados por Jefté el 2026-11-20). Abrirla cuenta como brecha para el cosmético, pero no cuesta corazón ni invoca un Hunter.

#### Terminal de lore — En código

Aprobado por Jefté y en código desde el prompt 17 (2026-11-20): el avance se guarda entre partidas. Un registro por sala secreta encontrada, en orden (no por piso): la primera sala siempre muestra el LOG 01, aunque estés en el piso 6. Si ya leíste los 7, el terminal repite el LOG 07. Cada texto cabe en una pantalla del terminal (≤ 300 caracteres). Firma: op. cero, una runner que llegó antes que tú.

1. `LOG 01/07 · nodo huérfano` — si lees esto, rompiste el muro sin quemarte. bien. yo no tuve tanta suerte. me decían operadora cero. este cuarto no sale en ningún mapa de ROOT: aquí guardo lo que el kernel borra. toma los fragmentos. a mí ya no me sirven.
2. `LOG 02/07 · calor` — el calor no es un bug. lo diseñaron así: mientras más rápido matas, más te pareces a ellos. a 100 °C el sistema te apaga para que no recuerdes lo que viste a 99. yo aprendí a no ventilar.
3. `LOG 03/07 · nullwall` — la NULLWALL no protege a la red de nosotros. nos protege de lo que hay del otro lado. cada brecha me quitó un pedazo. contaba mis corazones como quien cuenta los dedos después de una explosión.
4. `LOG 04/07 · daemons` — los jefes no son guardias. son copias. PROXY tenía mi voz. FORK caminaba como yo. ROOT los compila con lo que deja cada runner que cae. no mueras aquí abajo: le das material.
5. `LOG 05/07 · ripperdoc` — la Ripperdoc vende backups de conciencia a 60 CR. nunca pregunta de quién es la conciencia que te devuelve. yo desperté tres veces. no estoy segura de que la tercera fuera yo.
6. `LOG 06/07 · sector rosa` — allá abajo la luz no falla. ROOT apagó las lámparas para no tener que verse. GHOST es lo que queda de alguien que casi lo logra. si lo encuentras, no lo mires mucho tiempo.
7. `LOG 07/07 · fin de archivo` — ROOT // KERNEL no es el final. es la puerta. cuando lo venzas, el sistema te dirá que ganaste. fíjate bien quién escribe la pantalla de victoria. — op. cero

## 02 Overclock

El calor va de 0 a 100 °C — Decidido. Funciona como un medidor de racha: sube al matar, no al disparar. Mientras más caliente vayas, más fuerte pegas, pero al llegar a 100 °C te sobrecalientas.

### Overclock · ≥ 50 °C

| Dato | Valor |
| --- | --- |
| Daño | ×1.35 |
| Velocidad | ×1.18 |
| Katana | arco más amplio |
| Haz de katana | 320 px · 1.5× ancho |
| Créditos por kill | ×2 |

### Sobrecalentado · 100 °C

| Dato | Valor |
| --- | --- |
| Ventilación | 3 s |
| Con Refrig. líquida | 1.8 s |
| Overclock y blink | desactivados |
| Enfriamiento | −16 °C/s |
| Mínimo | 54 °C |
| Daño recibido | ninguno* |

- Con Núcleo Redline, sobrecalentarte cuesta 1 corazón.

Interacciones nuevas: ICE // COOLANT te enfría (y recibe ×1.5 si vas a ≥ 50 °C), Packet Leech te drena 5 °C/s y en la fase 3 de ROOT el calor no baja de 50 °C.

### FIG. 3 — Medidor de calor (°C)

Umbrales: 0 · NORMAL · OVERCLOCK · 50 · 54 · mínimo tras ventilar · SOBRECALIENTA · 100.

**▲ Sube**

| Acción | Calor |
| --- | --- |
| Kill en racha (< 2.5 s del anterior) | +10 |
| Kill sin racha | +5 |
| Kill con rebote (extra, se suma) | +9 |
| Blink | +9 |

**▼ Baja**

| Acción | Calor |
| --- | --- |
| 2 s sin matar | −4/s |
| Escopeta cerca (impacto < 125 px) | −15 |
| Ventilando (hasta 54 °C) | −16/s |
| Implantes | ver 05 |

**FIG. 3.** Valores leídos del código el 2026-11-20. El contador de «2 s sin matar» también se reinicia al hacer blink (con Refrigeración líquida, solo al matar). Refrigeración líquida y Sifón térmico cambian el enfriamiento (ver 05).

### FIG. 4 — Estados del calor

| Estado | Condición / efecto |
| --- | --- |
| Normal | < 50 °C |
| Overclock | daño ×1.35 |
| Normal → Overclock | ≥ 50 |
| Overclock → Normal | < 50 |
| Sobrecalentado | a 100: ventila 3 s; sin Overclock ni blink |
| Fin de ventilación | → 54 °C |

Con NULLWALL (legendario): a 100 °C, en vez de ventilar: **brecha 5 s · daño ×2**; enemigos al 50 % · borra balas; al cerrar: 54 °C, −1 corazón máx.

**FIG. 4.** Al terminar la ventilación el calor queda en 54 °C, arriba del umbral de 50 °C. Sin NULLWALL no recibes daño al sobrecalentarte.

## 03 Armas

### Disco de plasma (Plasma Disc · inicial) — Decidido

Atraviesa y rebota hasta 3 veces. El blink te teletransporta al disco en vuelo. Solo hay un disco a la vez, así que la cadencia real es menor.

- **32** daño
- **0.20 s** cd
- **3** rebotes

### Katana térmica (Thermal Katana) — Decidido

Corte con dash que refleja proyectiles enemigos (daño reflejado 34). Arco más amplio en Overclock. **Nuevo:** cada corte suelta un haz (abajo).

- **39** daño
- **0.31 s** cd
- haz **18**

### Escopeta de distorsión (Glitch Shotgun) — Decidido

Aturde. Un impacto cercano (< 125 px) te baja 15 °C.

- **5 × 11** daño
- **0.58 s** cd
- **5** perdigones

### Cañón de riel de rebote (Ricochet Rail) — Decidido

Disparo rápido que atraviesa y rebota una vez.

- **54** daño
- **0.65 s** cd
- **1** rebote

Las 4 armas y el selector 3D: Decidido · Se empieza solo con el Disco; las otras se desbloquean en la Terminal (50 fragmentos) — Aprobado, en implementación · Munición infinita; el calor es el único limitador — Propuesta de diseño

### Calor y munición — Propuesta de diseño

En el código (2026-11-20) **ningún arma tiene calor por disparo o corte**: `fire()` no llama a `temp`. Eso se documenta como hueco; no se inventa un valor. El calor sube al matar y al hacer blink (ver Overclock). Un impacto cercano de la Escopeta resta 15 °C.

| Arma | Calor por disparo/corte | Munición |
| --- | --- | --- |
| Disco de plasma | sin valor (hueco) | infinita |
| Katana térmica | sin valor (hueco) | infinita |
| Escopeta de distorsión | sin valor (hueco); impacto cercano −15 °C | infinita |
| Cañón de riel de rebote | sin valor (hueco) | infinita |

### Haz de la katana — Aprobado, en implementación

| Dato | Valor |
| --- | --- |
| Forma | media luna por corte |
| Alcance | 240 px |
| Velocidad | 700 px/s |
| Daño | 18 (×1.35 en OC) |
| Atraviesa enemigos | sí |
| Refleja balas | no |
| Lo bloquean | muros · escudo Aegis |
| En Overclock | 320 px · 1.5× ancho |

Un enemigo dentro del arco del corte solo recibe el corte, no el haz.

### Feel y VFX — Aprobado, en implementación

| Arma | Efecto |
| --- | --- |
| Todas | fogonazo, retroceso de cámara, chispas, estelas, audio propio; más intenso en Overclock |
| Katana | hitstop de 40 ms |
| Escopeta | glitch RGB |
| Riel | carga de 150 ms y línea guía |

Arte: Bez.

### FIG. 5 — Daño nominal y vida de enemigos

**FIG. 5A — Daño nominal por segundo** (base · Overclock ×1.35)

| Arma | Base | Overclock ×1.35 |
| --- | --- | --- |
| Disco | 160* | 216 |
| Katana | 126 | 170 |
| Escopeta | 95 | 128 |
| Riel | 83 | 112 |

- nominal; con un solo disco a la vez es menor.

**FIG. 5B — Vida de enemigos (HP)** — piso 1 vs piso 8 (×2.4).

| Enemigo | Piso 1 | Piso 8 (×2.4) |
| --- | --- | --- |
| Sentry | 40 | 96 |
| Hunter | 70 | 168 |
| Node | 80 | 192 |
| Aegis | 90 | 216 |
| Jefe | 700 | 2160 |

**FIG. 5.** Daño nominal = daño por disparo ÷ cadencia (escopeta: 5 × 11, todos los perdigones). No cuenta rebotes, perforación, haz, mejoras ni implantes. Vida antes de la escala por piso: Sentry 40 (32 en salas tempranas), Hunter 70, Node 80, Aegis 90.

### Golpes para matar · piso 1 → piso 8 (sin Overclock ni mejoras)

| Enemigo | Disco (32) | Katana (39) | Escopeta (55) | Riel (54) |
| --- | --- | --- | --- | --- |
| Sentry | 2 → 3 | 2 → 3 | 1 → 2 | 1 → 2 |
| Hunter | 3 → 6 | 2 → 5 | 2 → 4 | 2 → 4 |
| Node | 3 → 6 | 3 → 5 | 2 → 4 | 2 → 4 |
| Aegis | 3 → 7 | 3 → 6 | 2 → 4 | 2 → 4 |

## 04 Mejoras

Mejoras dentro de la partida — Aprobado, en implementación. Se compran en la Ripperdoc con créditos y **se pierden al morir**.

### Mk II — Aprobado, en implementación

**+20 % de daño** (40 CR). Primera mejora del arma equipada.

### Mk III — Aprobado, en implementación

**+20 % más · elige 1 de 2 mods** (80 CR). Requiere Mk II. Al comprarla eliges uno de los dos mods de tu arma.

### Prisma (Disco · solo en la Bóveda · 3.ª opción de Mk III) — Legendario — Aprobado, en implementación

- **Rojo:** +25 % de daño
- **Azul:** ralentiza 40 % durante 1 s
- **Amarillo:** +3 °C al golpear

Cada rebote cambia el color. Con la skin Disco Arcoíris puesta, la estela se intensifica (solo visual).

### Mods de Mk III

| Arma | Mod A | Mod B |
| --- | --- | --- |
| Disco de plasma | **Doble disco** — 2 discos a la vez | **Disco imán** — regresa persiguiendo enemigos |
| Katana térmica | **Haz doble** — dos medias lunas en V | **Parry** — balas reflejadas 2× daño, +5 °C |
| Escopeta | **Más perdigones** — 7 en lugar de 5 | **Rebote** — los perdigones rebotan 1 vez |
| Riel de rebote | **Perforante** — atraviesa enemigos | **Carga** — mantener: +60 % daño, +1 rebote |

Con la vida de los enemigos subiendo 20 % por piso, Mk III te pone al día más o menos en el piso 4.

## 05 Implantes

Son 10 implantes. Los 6 originales ya están en el juego; Jefté aprobó el 2026-11-20 rehacer dos y sumar cuatro. Cada implante nuevo para el pool se desbloquea en la Terminal por 30 fragmentos.

### 01 Refrigeración líquida (comportamiento Coolant Loop) — Aprobado, en implementación

Si pasas 1 s sin matar, el calor baja 8 °C/s. Ventilación más rápida: 1.8 s, enfriando −26 °C/s.

Antes: −12 °C por kill. Ya no resta calor por kill.

### 02 Piernas hidráulicas — En código

+20 % de velocidad. Enfriamiento del blink de 0.58 s (normal 0.85 s).

### 03 Amplificador de rebotes — En código

+2 rebotes y +25 % de daño en rebote.

### 04 Escudo de emergencia — En código

+1 corazón máximo y +1 corazón al instalarlo. (El blindaje 2 lo da el orbe dorado, no este implante.)

### 05 Imán de créditos — En código

+25 % de créditos. Radio de recolección 205 (normal 92).

### 06 Córnea táctica (valores de Bullet Lag) — Aprobado, en implementación

Al hacer blink, el tiempo va a 0.30 durante 0.6 s. **Nuevo:** revela al Rootkit y a GHOST.

Antes: cámara lenta breve al hacer blink.

### 07 Sifón térmico (Thermal Siphon · nuevo) — Aprobado, en implementación

Cada kill con el calor en 70 °C o más resta 8 °C.

### 08 Núcleo Redline (Redline Core · nuevo) — Aprobado, en implementación

Desde 80 °C, daño extra ×1.30. Sobrecalentarte cuesta 1 corazón.

### 09 Protocolo fantasma (Ghost Protocol · nuevo) — Aprobado, en implementación

Durante 1.2 s después del blink, Turret Node y Sentry Drone no disparan ni te apuntan.

### 10 NULLWALL (nuevo · cofres (10 %) y Bóveda) — Legendario — Aprobado, en implementación

A 100 °C no ventilas: abres una brecha de 5 s con daño ×2, se borran los disparos enemigos y los enemigos van al 50 % de velocidad. Al cerrar, el calor queda en 54 °C.

Costo por brecha: −1 corazón máximo (mínimo 1) y aparece un Hunter. En la 3.ª brecha sale un aviso. 3 brechas en una partida desbloquean el cosmético Ala NULLWALL.

Color de tarjeta por rareza: cian = original, morado = nuevo, rosa = legendario (estilo de rareza de Bez: común lima, raro cian, legendario rosa). Íconos de implantes nuevos: Bez.

## 06 Enemigos

### Base — Aprobado, en implementación

| Enemigo | HP base | Velocidad | Nota |
| --- | --- | --- | --- |
| Sentry Drone (sector 1+) | 40 | 65 | 32 de vida en las primeras salas. |
| Hunter (sector 1+) | 70 | 48 | NULLWALL invoca uno en cada brecha; WATCHDOG invoca 2. |
| Turret Node (sector 1+) | 80 | 0 | Fijo. |
| Aegis Guard (sector 1+) | 90 | 47 | Escudo rompible — Aprobado, en implementación: 45 HP (escala por piso), katana ×1.5 vs el escudo, aturdido 1 s al romperse y entonces recibe daño por todos lados. Los rebotes siguen atravesando el escudo. Cuerpo 90 HP. |

### Packet Leech (rápido · se pega) — S2 — Aprobado, en implementación

Se te pega y te drena **5 °C/s**. Muere de un katanazo. Presiona para que pierdas el Overclock.

**30** HP base.

### Bomber Script (lento · explota) — S3 — Aprobado, en implementación

Al morir suelta un **anillo de 12 balas** a los 0.6 s. Castiga pegarle de cerca.

**50** HP base.

### Rootkit (invisible · ráfagas) — S4 — Aprobado, en implementación

Invisible a más de **180 px**, salvo cuando dispara. Dispara ráfagas de 3. La Córnea táctica siempre lo revela.

HP base: **60** · P7 132 · P8 144.

### Escala por piso · ×(1 + 0.20 × (piso − 1)) — Aprobado, en implementación

| HP | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Escala | ×1.0 | ×1.2 | ×1.4 | ×1.6 | ×1.8 | ×2.0 | ×2.2 | ×2.4 |
| Sentry | 40 | 48 | 56 | 64 | 72 | 80 | 88 | 96 |
| Hunter | 70 | 84 | 98 | 112 | 126 | 140 | 154 | 168 |
| Node | 80 | 96 | 112 | 128 | 144 | 160 | 176 | 192 |
| Aegis | 90 | 108 | 126 | 144 | 162 | 180 | 198 | 216 |
| Packet Leech | — | — | 42 | 48 | 54 | 60 | 66 | 72 |
| Bomber Script | — | — | — | — | 90 | 100 | 110 | 120 |
| Rootkit | — | — | — | — | — | — | 132 | 144 |
| Jefe | 700 | 1080 | 1260 | 1440 | 1620 | 1800 | 1980 | 2160 |

Valores redondeados. Jefe: 700 en el piso 1, base 900 desde el piso 2. Los enemigos nuevos aparecen desde su sector.

## 07 Jefes

Un jefe por piso. Cada tarjeta lleva el color de su sector. Vida ya escalada por piso.

### Piso 1 · S1 — DAEMON-01 // FIREWALL CORE (fijo · siempre suelta un orbe vital) — Decidido — En código

- Anillos de 20 y 28 balas.
- Barrido de carga.
- **Fase 2 (50 %):** invoca sentries.

Vida **700**. Botín **10 fragmentos**.

### Piso 2 · S1 — PROXY // MIRROR (teletransporte) — Aprobado, en implementación

- Salta entre 4 nodos cada 3 s y deja 2 señuelos que mueren de un golpe.
- Dispara abanicos de 3.
- **Fase 2:** los señuelos también disparan + láser en cruz.

Vida **1080**. Botín **10 fragmentos**.

### Piso 3 · S2 — BOTNET // SWARM (drones) — Aprobado, en implementación

- Inmune mientras viva alguno de sus 6 drones en órbita.
- Sin drones, el núcleo queda expuesto 6 s y luego regresan.
- **Fase 2:** 8 drones.

Vida **1260**. Botín **10 fragmentos**.

### Piso 4 · S2 — ICE // COOLANT (frío) — Aprobado, en implementación

- 3 zonas frías que te bajan 10 °C/s.
- Recibe ×1.5 de daño si tu calor es ≥ 50 °C.
- **Fase 2:** toda la arena enfría 3 °C/s.

Vida **1440**. Botín **10 fragmentos**.

### Piso 5 · S3 — FORK // FORKBOMB (división) — Aprobado, en implementación

- Al 66 % se divide en 2.
- Al 33 % se divide en 4.
- Todas las copias comparten la vida.

Vida **1620**. Botín **10 fragmentos**.

### Piso 6 · S3 — WATCHDOG // SENTINEL (embestidas) — Aprobado, en implementación

- Te caza con embestidas que avisa con una línea 0.8 s antes.
- 4 pilares para cubrirte.
- **Fase 2:** invoca 2 Hunters.

Vida **1800**. Botín **10 fragmentos**.

### Piso 7 · S4 — GHOST // ROOTKIT (invisible) — Aprobado, en implementación

- Solo se ve al cargar un ataque o 2 s después de recibir un golpe.
- La Córnea táctica lo revela.

Vida **1980**. Botín **10 fragmentos**.

### Piso 8 · S4 — ROOT // KERNEL (jefe final) — Aprobado, en implementación

- **Fase 1:** anillos de FIREWALL + saltos de PROXY.
- **Fase 2:** drones de BOTNET + zonas de ICE.
- **Fase 3 (desde 25 %):** la arena se encoge, tu calor no baja de 50 °C y lanza una espiral de balas.
- Al vencerlo: pantalla de victoria.

Vida **2160**. Botín **10 fragmentos**.

## 08 Economía

### FIG. 6 — Créditos por kill

- Kill normal: 5 CR
- Kill con rebote: 8 CR
- × 2 en Overclock
- × 1.25 con Imán
- Redondeo hacia arriba (ceil)
- Máximo: 8 × 2 × 1.25 = 20 CR

**FIG. 6.** Multiplicadores leídos del código. Las fracciones se redondean hacia arriba (ceil): 6.25 → 7, 12.5 → 13.

### Tabla rápida (CR)

|  | Normal | Rebote |
| --- | --- | --- |
| Base | 5 | 8 |
| Overclock | 10 | 16 |
| Imán | 7 | 10 |
| Ambos | 13 | 20 |

### Orbes — En código

| Dato | Valor |
| --- | --- |
| Prob. por kill | 25 % |
| Curación | el más común |
| Vital | ≈ 3 % |
| Dorado | ≈ 1.5 % |
| Jefe | siempre vital |

### Cofres — Aprobado, en implementación

2 salas de cofre fijas por piso, 30 % de que aparezca una tercera (la Bóveda) y 20 % de cofre chico al limpiar una sala de combate.

| Cofre | Dónde | Contenido |
| --- | --- | --- |
| Común | salas de cofre · cofre chico | Créditos, curación o fragmentos. |
| Raro | salas de cofre | Un implante. 10 % de traer además un cosmético. |
| Bóveda (legendario) | 30 % por piso | Se abre con la llave que suelta un élite o con 30 CR. Siempre trae un legendario (NULLWALL o Mod Prisma, el que te falte; si ya tienes ambos, fragmentos) y además 25 % de cosmético. En código desde el prompt 20. |

Los cosméticos que salen de cofres se conservan aunque mueras.

### Precios de la Ripperdoc por piso — Propuesta de diseño

precio = ceil(base × (1 + 0.15 × (piso − 1))). Bases del piso 1: implante 15, curación 1 corazón 10, Mk II 40, Mk III 80, reroll 10. El **Backup de conciencia se queda en 60** en todos los pisos. El espacio de baúl sigue en 15 y no escala con esta fórmula.

| Artículo | Base | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Implante | 15 | 15 | 18 | 20 | 22 | 24 | 27 | 29 | 31 |
| Curación 1 ♥ | 10 | 10 | 12 | 13 | 15 | 16 | 18 | 19 | 21 |
| Mk II | 40 | 40 | 46 | 52 | 58 | 64 | 70 | 76 | 82 |
| Mk III | 80 | 80 | 92 | 104 | 116 | 128 | 140 | 152 | 164 |
| Reroll | 10 | 10 | 12 | 13 | 15 | 16 | 18 | 19 | 21 |
| Backup de conciencia | 60 | 60 | 60 | 60 | 60 | 60 | 60 | 60 | 60 |

### UI de la tienda — Aprobado, en implementación

Pedido de Jefté (2026-11-20), prompt 14: cada artículo muestra sus **stats reales** y el **delta** contra lo que traes (verde si mejora, rosa si empeora). La compra es seleccionar y luego confirmar, para no comprar sin querer. Funciona con mouse, teclado y táctil. Arriba se ven CR, corazones e implantes. Si no te alcanza, el precio sale en rojo.

## 09 Progresión

### Fragmentos de datos — Aprobado, en implementación

Moneda permanente: **se conserva al morir**. Los créditos sí se pierden.

| Dato | Valor |
| --- | --- |
| Por jefe | 10 |
| Por sala limpia | 1 |
| Partida completa | ≈ 130 |

### Terminal · pantalla de inicio — Aprobado, en implementación

| Desbloqueo | Fragm. |
| --- | --- |
| Arma (se empieza con el Disco) | 50 |
| Implante al pool | 30 |
| +10 créditos iniciales | 40 |
| Reroll gratis en Ripperdoc | 60 |
| +1 corazón (única) | 150 |

### Checkpoints — Aprobado, en implementación

Vencer al jefe de un sector activa su elevador. En la siguiente partida puedes empezar en el **piso 3, 5 o 7**:

| Dato | Valor |
| --- | --- |
| Arma | la inicial |
| Implantes | ninguno |
| Créditos | 25 por piso saltado |
| Puntaje | ×0.5 |
| Guardado | localStorage |

### Revivir — Aprobado, en implementación

| Dato | Valor |
| --- | --- |
| Backup de conciencia | 60 CR · uno a la vez |
| → revives | ahí · 2 ♥ · 0 °C |
| Sin Backup | 20 fragmentos |
| → revives | inicio de la sala |
| Límite | 1 vez por partida |

### FIG. 7 — Al morir

1. Mueres
2. ¿Traías Backup (60 CR)? Sí → revives ahí, 2 corazones, 0 °C. No → ¿pagas 20 fragmentos? Sí → inicio de la sala · 1 vez/partida. No → se pierde la partida.
3. Se pierde: créditos · implantes · mejoras Mk II/III
4. Se conserva: fragmentos · cosméticos · desbloqueos · elevadores
5. Terminal: gastas fragmentos
6. Nueva partida: piso 1 · o 3, 5, 7

**FIG. 7.** Primero se usa el Backup si lo traes; si no, se ofrece pagar 20 fragmentos (una sola vez por partida).

## 10 Cosméticos

Solo estéticos — Aprobado, en implementación: **no cambian hitbox ni stats**. El personaje (hoy un triángulo) se arma en 4 capas que se cambian por separado y se ven desde arriba.

### Precios en fragmentos

| Rareza | Precio |
| --- | --- |
| Gratis | inicial |
| Color | 10 |
| Común | 15 |
| Raro | 40 |
| Legendario | solo por logro |

### Colores

8 tonos neón. Cian viene gratis; los otros 7 cuestan 10.

### También en cofres

10 % en cofre raro, 25 % en la Bóveda.

### FIG. 8 — Vestidor (Terminal)

| Capa | Qué es |
| --- | --- |
| ↻ gira | personaje al centro |
| Casco | casco / visor |
| Chamarra | estela |
| Módulo | espalda |
| Color | acento neón · gratis · 7 colores × 10 fragmentos |

**FIG. 8.** Vestidor dentro de la Terminal: el personaje gira sobre la misma rejilla 3D del selector de armas. En el celular cabe en una sola hoja. Diseño y piezas: Bez.

### Set de lanzamiento

| Capa | Pieza | Rareza | Fragm. / logro |
| --- | --- | --- | --- |
| Casco | Visor Estándar | Gratis | inicial |
| Casco | Halo Táctico | Común | 15 |
| Casco | Cráneo Glitch | Raro | 40 |
| Casco | Corona ROOT | Legendario | vencer a ROOT |
| Chamarra | Básica | Gratis | inicial |
| Chamarra | Gabardina de datos (estela de código) | Común | 15 |
| Chamarra | Capa Térmica (la estela cambia con el calor) | Raro | 40 |
| Chamarra | Firewall | Legendario | ganar sin morir |
| Módulo | Antena | Común | 15 |
| Módulo | Aletas de disipación | Común | 15 |
| Módulo | Tanque de coolant | Raro | 40 |
| Módulo | Ala NULLWALL | Legendario | 3 brechas en una partida |
| Arma | Skin por arma (una por cada arma) | Raro | ganar con esa arma |
| Arma | Disco Arcoíris / Prisma (color que gira, estela y chispas arcoíris) | Legendario | Bóveda o ganar con el Disco |

Nota (auditoría 2026-11-20): en código las 4 skins de arma son legendarias, y la del Disco es el propio Disco Prisma.

## 11 Controles

### Móvil — Decidido

Teléfono en horizontal a pantalla completa con dos joysticks táctiles que no se enciman.

- PWA · sin barras del navegador
- Joystick 1
- Joystick 2
- Zona libre

**FIG. 9.** Dos joysticks táctiles en horizontal; la asignación de cada uno no está documentada en el GDD. Pantalla completa aprobada el 2026-11-20.

### Móvil jugable — En código

Prompt 21 (Claude), 2026-11-20. Pedido de Jefté: en celular era difícil jugar con dos joysticks y todo se veía chico.

| Qué | Cómo |
| --- | --- |
| Pulgar izquierdo | mueve; la palanca aparece donde tocas (mitad izquierda) |
| Apuntado y disparo | Apuntado asistido (activo por defecto en celular, prompt 26): la mira se pega al enemigo visible más cercano, o al más cercano a la dirección en que arrastras; marca lima sobre el objetivo. Disparo automático (opcional, apagado): dispara solo dentro del alcance del arma (disco 620, katana 260, escopeta 380, riel 720) |
| Pulgar derecho | mantener el mando rosa sin moverlo dispara al objetivo asistido; arrastrarlo elige otro enemigo en esa dirección (cono de ±45°); Salto, PEM y Usar |
| Ajuste | Pausa → Apuntado asistido (activo por defecto) y Disparo automático (apagado por defecto) |
| Cámara | se acerca hasta 1.8× y sigue al jugador; el minimapa y los avisos quedan fijos en pantalla |
| Flechas en el borde | enemigos fuera de vista (rosa; jefe naranja) y puertas abiertas (cian) |
| Piso | cuadrícula al 40 % y sin puntos; balas enemigas 1.4× más grandes con borde oscuro |

El Rootkit solo se apunta a menos de 180 px (o con la Córnea táctica).

### Tutorial — En código

Prompts 22 y 24 (Claude), 2026-11-20. Dos partes. (1) Lo básico, interactivo: cada paso se completa haciendo la acción; sale en la primera partida, se repite con el botón Tutorial del inicio o Pausa → Repetir tutorial, y se puede saltar. (2) Consejos de mecánica: salen una sola vez, la primera vez que pasa algo (Overclock a 50 °C, sobrecalentarte, tu power-up, el primer cofre, la Ripperdoc, la grieta NULLWALL, el primer jefe, el último corazón); se apagan en Pausa → Consejos de juego. Hay textos de escritorio y de celular.

| # | Paso | Se completa al |
| --- | --- | --- |
| 1 | Moverte | moverte un poco (WASD o la palanca izquierda) |
| 2 | Salto | hacer blink (Espacio / clic derecho, o SALTO) |
| 3 | Puertas | cruzar a otra sala caminando |
| 4 | Combate | eliminar un enemigo |
| 5 | Ranuras 1 · 2 · 3 | usar PEM (2) o tu power-up (3) |
| 6 | Listo | a los 5 s; después vienen los consejos |

### Pantalla completa — Aprobado, en implementación

| Plataforma | Cómo |
| --- | --- |
| iPhone | PWA · Agregar a inicio |
| iPad / Android | fullscreen |
| Controles | sin encimarse |

### Teclado y mouse — En código

Prompt 15, 2026-11-20.

| Acción | Control |
| --- | --- |
| Mover | WASD (flechas se mantienen) |
| Apuntar | Mouse |
| Disparar | Clic izquierdo |
| Blink / dash | Clic derecho o Espacio |
| Cambiar arma | 1 (cicla), rueda, Q / E |
| Interactuar | F |
| Inventario / baúl | Tab |
| Mapa | M |
| Pausar | Esc |
| PEM | 2 o C |

Ya coincidían: WASD, mouse, clic izquierdo, clic derecho o Espacio, rueda, F, Esc. Cambios: **1–4** (hoy 1–3; el slot 4 vacío no inventa un 4.º espacio de inventario), **Q/E** ciclan armas (hoy Q es PEM y E abre el inventario), **Tab** abre el baúl, **M** abre el mapa. El PEM, que el esquema objetivo no asignaba, se mueve a **C**. Se quedan R y ?.

### Ranuras 1 · 2 · 3 y power-ups — En código

Prompt 24 (Claude), 2026-11-20. Idea de Jefté: 1 es el arma; 2 y 3 son poderes. En escritorio con las teclas; en celular, la tira de abajo muestra las tres ranuras y se activan con un toque.

| Ranura | Tecla | Celular | Qué hace |
| --- | --- | --- | --- |
| 1 · Arma | 1 (también Q/E y rueda) | toque = siguiente arma, deslizar = ciclar | cambia entre tus armas |
| 2 · PEM | 2 (o C) | toque | borra las balas cercanas; 2 cargas |
| 3 · Power-up | 3 | toque | usa el consumible que traigas; se gasta |

Power-ups (solo cabe uno; cada partida empieza con uno al azar; salen de cofres comunes al 40 % si la ranura está vacía y de cofres raros al 25 %; si la ranura está llena, +10 CR):

| Power-up | Efecto |
| --- | --- |
| Purga térmica | −40 °C al instante; si estabas ventilando y bajas de 54 °C, terminas de ventilar |
| Sobrecarga | Overclock 6 s aunque estés frío |
| Escudo de datos | +1 de blindaje (máximo 3): absorbe el siguiente golpe |
| Dron centinela | orbita 8 s y dispara cada 0.35 s al enemigo más cercano (alcance 560) |

### Teclas visibles en desktop — Aprobado, en implementación

Prompt 16, 2026-11-20.

- F interactúa con cofres, Bóveda, Ripperdoc, Terminal, el ascensor de salida y NULLWALL. E ya no interactúa; Q/E cambian de arma.
- Las puertas abiertas se cruzan caminando (WASD o joystick), sin F — En código (prompt 18).
- Orbes de vida, créditos, llaves de Bóveda y fragmentos se recogen al pasar encima, sin F, en teclado y táctil — En código (prompt 20). El orbe de curación se queda si tienes la vida llena.

### Modo grande y pantalla completa en desktop — En código

Prompt 17, 2026-11-20. En PC y Mac el juego ocupa la ventana.

| Qué | Cómo |
| --- | --- |
| Modo grande | G o ajustes; activo por defecto en desktop; se guarda |
| Escala | proporcional 1.8:1, sin estirar; barras en ultrawide |
| Pantalla completa | F11 o botón ⛶ |
| Salir | F11 o el botón ✕ Salir. Esc solo cierra ventanas (en Chrome y Edge no saca de pantalla completa; mantenerla 2 s sí sale) |
| En Mac | el botón ⛶, porque F11 suele estar tomado por el sistema |

### Acciones del jugador

| Acción | Nota |
| --- | --- |
| Disparar | arma equipada |
| Blink | +9 °C |
| PEM | 2 cargas |
| Selector de armas | 3D |

## 12 Pendientes

Los 7 pendientes del 2026-11-20 quedaron como Propuesta de diseño (pendiente de veto de Jefté): pilares, layouts y trampas, precios de la Ripperdoc, vida del Rootkit (60), munición infinita y calor (hueco por disparo en el código), sala secreta NULLWALL (adaptada) y controles de teclado y mouse. También están documentados el escudo rompible del Aegis y la UI de la Ripperdoc — Aprobado, en implementación.

1. ~~Textos del terminal de lore de la sala secreta NULLWALL~~ — Resuelto 2026-11-20: Claude escribió los 7 registros y Jefté los aprobó (ver Sala secreta NULLWALL en 01 Estructura). En código desde el prompt 17.

## Estado de implementación · 2026-11-20

- Prompt 17 · Terminal NULLWALL con siete registros persistentes, Modo grande (G) y pantalla completa de escritorio (F11 o botón).
- Prompt 18 · Las puertas abiertas se cruzan caminando con el teclado o el mando táctil. F sigue activando el ascensor y los objetos interactivos.
- Prompt 19 · El juego (/) y la wiki (/wiki/) se despliegan juntos en el Worker `kernel` de Cloudflare, en https://kernel.jeftezmont.me.
- Prompt 20 (Claude) · Modo grande inmersivo: el piso llega a los bordes, sin barra de título ni barras negras, botones flotantes ▣ Modo grande G y ⛶ Pantalla completa F11; recogida al pasar; Esc solo cierra ventanas. Auditoría multiagente: Bóveda siempre con legendario, anillos 20/28 de DAEMON-01, créditos del piso se guardan al salir de la sala, la clínica no cobra un implante repetido, revivir con Backup en brecha deja 0 °C, ventilación hasta 54 °C, ventanas altas con scroll, foco atrapado en ventanas, controles táctiles fuera de las puertas, botón de pantalla completa y Salir al menú en la pausa.
- Prompt 21 (Claude) · Móvil jugable: apuntado y disparo automáticos, palanca flotante más grande, cámara que sigue al jugador con flechas a enemigos y puertas, piso más limpio y balas enemigas más visibles. Tipografía IBM Plex Mono en todo el juego (salvo los logotipos).
- Prompt 22 (Claude) · Tutorial interactivo de 8 pasos, versión escritorio y versión táctil; botón Tutorial en el inicio y Repetir tutorial en la pausa.
- Prompt 23 (Claude) · Dificultad Fácil / Medio / Difícil; apuntado automático apagado por defecto; menú de pausa táctil en dos columnas con botones de 44 px y casillas neón; las ventanas de la portada ocupan toda la pantalla en celular.
- Prompt 24 (Claude) · Ranuras 1 arma · 2 PEM · 3 power-up (teclas y toques), 4 power-ups ligados al calor, tutorial en dos partes (6 pasos + consejos de mecánica la primera vez que pasa algo).
- Prompt 25 (Claude) · Miniaturas OG 1200×630 con la composición de cvltmag, SEO y archivos para IAs (robots.txt, sitemap.xml, llms.txt, JSON-LD, wiki.md como alternativa Markdown), pie con «2026 • Jefté Montenegro • ISNOM AI Labs» y portada móvil rediseñada.
- Prompt 26 (Claude) · Apuntado asistido en celular activo por defecto, separado del disparo automático (apagado): mantener el mando rosa dispara al objetivo y arrastrarlo elige otro enemigo en esa dirección. Pie con solo la cita Josué 1:9 · NTV enlazada a BibleGateway.
- Prompt 27 (Claude) · Cuenta opcional y guardado en la nube: botón Cuenta arriba y en la pausa. Passkey (Face ID / Touch ID / huella) activa; enlace por correo listo cuando haya llave de Resend. Google y Apple quedan comentados en el código (prompt 28) por la configuración y permisos que piden. Al entrar, el progreso local se mezcla con la nube sin perder nada y se sincroniza tras cada guardado. Worker kernel + D1 «kernel». Falta probar passkey en un iPhone/Mac reales.
- Prompt 28 (Claude) · Apuntado asistido corregido: el mando rosa tiene zona muerta de 24 px, así que tocarlo o sostenerlo dispara al enemigo más cercano aunque el dedo no caiga justo al centro; arrastrar más allá elige otro enemigo en esa dirección (cono de ±45°).
- Prompt 29 (Claude) · Cuentas con correo y contraseña obligatorios, igual que isnomCMS (contraseña de 10+ caracteres con hash PBKDF2, bloqueo tras 8 intentos fallidos en 15 min por IP o correo); la passkey es un extra opcional que se agrega con sesión iniciada; «Olvidé mi contraseña» manda un enlace (cuando haya llave de Resend) y pide contraseña nueva. Arreglado el modo «Agregar a inicio» en iPhone: el encabezado ya no queda bajo la barra de estado y el pie perdió la caja verde.
- Prompt 30 (Claude) · Disparo asistido corregido en celular: la mira apunta al enemigo mismo (antes a un punto a 100 px de la nave, y al moverte el tiro se desviaba hasta 13°) y el mando rosa mide el arrastre desde donde tocas, no desde su centro (antes el lugar donde caía el pulgar cambiaba de objetivo).
- Prompt 31 (Claude) · Apuntado asistido opcional en escritorio (Pausa → Apuntado asistido, apagado por defecto): el disparo se pega al enemigo más cercano a la dirección del cursor (cono de ±17°) y lo marca en lima.
- Prompt 32 (Claude) · En celular con apuntado asistido, un disparo nuevo reemplaza al disco que sigue rebotando (en escritorio sigue el disco único). NULLWALL ya sale de cofres (10 %) y Bóveda sin comprarlo en la Terminal, y se quitó de la Terminal. Revivir con Backup de conciencia ya no cuenta como muerte. Turnstile (captcha) preparado pero comentado, en espera de las llaves.
- Prompt 33 (Claude + agentes) · Menús rehechos: barra superior con título y ✕, pantalla completa en celular y pestañas numeradas (Pausa: 1 Partida · 2 Ajustes · 3 Cuenta · 4 Controles; Inventario: 1 Armas · 2 Implantes · 3 Baúl; Ripperdoc: 1 Stock · 2 Taller · 3 Equipo; Vestidor: 1 Casco · 2 Chamarra · 3 Módulo · 4 Color · 5 Skins). Auditoría completa: arreglado el inventario que no abría, el disco en celular, el tutorial trabado, Fácil sin enemigos de sector, brecha + revivir, y la seguridad de cuentas (bloqueo de intentos, cambio de contraseña, fragmentos gastados que regresaban al sincronizar, enlace de correo).
- Prompt 35 (Claude) · Más enemigos por sala en los tres modos (Fácil ×0.9, Medio ×1.35, Difícil ×2, base 4 + piso) y ×1.3 extra con apuntado asistido o disparo automático; máximo 16, en dos anillos.
- Prompt 36: pisos con decisiones. Desde el piso 2 hay dos rutas al jefe (corta: 2 salas; larga: 4–5 salas con cofres, élite y bóveda) que se juntan en una sala de Respiro (+1 vida y núcleo frío, una vez) antes del jefe. Salas con objetivo: Oleadas, Sobrevive 30 s, Núcleo, Élite (suelta llave de bóveda), Zona fría y Mini-jefe en pisos pares. Cada sector tiene sus propias coberturas. Un evento aleatorio por piso (10) y modo sin fin con modificadores acumulables (12) que suben dificultad y puntos; se elige 1 de 3 antes de cada piso. Minimapa rediseñado con iconos por tipo de sala y mapa completo que se abre con M, el botón Mapa o tocando el minimapa; muestra rutas, tipos de sala, evento activo y leyenda. Auditado con tres agentes y corregido.
- Prompt 37: en modo grande la tira de teclas (Salto, PEM, power-up, Inv., Usar) pasa a la esquina inferior izquierda y se atenúa; ya no tapa la puerta de abajo ni su rótulo. El rótulo de la puerta de abajo ahora se lee derecho.
- App iOS (2026-11-29): KERNEL nativo en Swift para iPhone y iPad, en horizontal, en beta en TestFlight (build 4). Splash animado con el logo de ISNOM, menú horizontal, controles táctiles con Liquid Glass, menús centrados y ajustes con interruptores. Salas un 35 % más grandes con un 15 % más de enemigos (máximo 19), balanceadas con un bot que juega solo contra el tamaño anterior. Progreso solo en el dispositivo. La wiki estrena la Guía del jugador y la vista Jugador por defecto.
- Antes: pasada grande (Ripperdoc con NPC y stats, escudo del Aegis rompible, 8 pisos en 4 sectores con sus jefes, mejoras Mk II/III con mods, cosméticos y vestidor), prompt 15 (trampas por sector, precios de Ripperdoc +15 % por piso con Backup en 60, Rootkit con 60 de vida, sala NULLWALL, Q/E para armas y PEM en C) y prompt 16 (F para interactuar y teclas visibles en desktop).
- Falta probar en iPhone físico: «Agregar a inicio» y 60 fps.
