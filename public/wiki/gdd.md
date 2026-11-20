---
source: craft
document: KERNEL · Game Design Document
blockId: 4a2bf1d2-061b-a2dc-1eda-33ba7f7e26ad
craftUrl: craftdocs://open?spaceId=0e92e3e6-8f0c-04b9-a009-64c691c75f28&blockId=4a2bf1d2-061b-a2dc-1eda-33ba7f7e26ad
modified: 2026-11-20T01:31:15-06:00
synced: 2026-11-20T02:30:00-06:00
---

<callout>Documento vivo. Lo marcado como **Decidido** ya está acordado; lo marcado como **Propuesta** o **Por definir** aún necesita visto bueno de Jefté. Diseño: Nehemías · Visual: Bez · Build y deploy: Debian · The GOAT.</callout>

## 1. Visión

Roguelite cyberpunk top-down estilo Enter the Gungeon, con look vectorial neón y efecto CRT (referencias: Tron, Geometry Wars). **Decidido**

- Plataforma: web primero (Vite + TypeScript + Canvas), después Mac/iOS. **Decidido**
- Versión móvil con joysticks táctiles. **Decidido**
- Pilares de diseño: por definir.

## 2. Loop principal

Pisos compuestos por salas, con cofres, una tienda Ripperdoc y un jefe por piso. **Decidido**

- Número de pisos por run: **8 pisos en 4 sectores de 2** (≈ 40 min). **Aprobado 2026-11-20, en implementación** (ver Expansión v2).
- Salas por piso: entrada, 4-5 salas de combate, 2 salas de cofre (+30 % de Bóveda), 1 clínica Ripperdoc y jefe. **Aprobado 2026-11-20, en implementación.** Layouts y trampas por sector: por definir.
- Victoria al vencer a ROOT // KERNEL en el piso 8 (modo sin fin opcional después). Meta-progresión con Fragmentos de datos, Terminal y checkpoints. **Aprobado 2026-11-20, en implementación** (ver Expansión v2).

## 3. Mecánica central: Overclock

Calor de 0 a 100 °C. **Decidido**

- **Implementado hoy (leído del código, 2026-11-20):** el calor sube por matar, no por disparar. Cada kill suma 10 °C si vas en racha (menos de 2.5 s desde la anterior) o 5 °C si no, y +9 °C si el kill fue con rebote. El blink suma 9 °C.
- Enfriamiento: tras 2 s sin matar baja 4 °C por segundo. Un impacto cercano de la Glitch Shotgun baja 15 °C.
- Desde 50 °C entras en Overclock: +35 % de daño, +18 % de velocidad, arco de la katana más amplio y créditos x2 por kill.
- A 100 °C te sobrecalientas: 3 s ventilando (1.8 s con Refrigeración líquida), pierdes el Overclock y no puedes hacer blink; el calor baja 16 °C/s hasta un mínimo de 54 °C. Hoy no recibes daño ni pierdes el disparo.
- **Nota de balance (resuelta 2026-11-20):** Refrigeración líquida ya no resta 12 °C por kill; adopta el efecto de Coolant Loop (ver Implantes).

## 4. Armas

- **Plasma Disc** (con blink). **Decidido**
- **Thermal Katana**. **Decidido**
- **Glitch Shotgun**. **Decidido**
- **Ricochet Rail**. **Decidido**
- Selector 3D de armas. **Decidido**
- Stats en código: Disco 32 de daño cada 0.20 s, 3 rebotes · Katana 39 cada 0.31 s + haz de 18 · Escopeta 5×11 cada 0.58 s · Riel 54 cada 0.65 s, 1 rebote · Overclock ×1.35. Calor generado y munición por arma: por definir. Mejoras Mk II/Mk III y mods: ver Expansión v2.

## 5. Implantes

6 implantes ya implementados en el código (2026-11-20): Refrigeración líquida (ventila más rápido y resta 12 °C por kill), Piernas hidráulicas (+20 % velocidad y blink más corto), Amplificador de rebotes (+2 rebotes y +25 % de daño en rebote), Escudo de emergencia (blindaje), Imán de créditos (+25 % créditos y más radio de recolección) y Córnea táctica (cámara lenta corta al hacer blink). **Decidido** (están en el juego).

- **Aprobado por Jefté (2026-11-20), en implementación:** pasan a ser 10 implantes. Refrigeración líquida adopta el efecto de Coolant Loop (ya no resta 12 °C por kill; tras 1 s sin matar enfría 8 °C/s). Córnea táctica adopta los valores de Bullet Lag (tiempo al 30 % durante 0.6 s). Se suman Sifón térmico (kills arriba de 70 °C restan 8 °C), Núcleo Redline (arriba de 80 °C daño x1.30 extra; sobrecalentarte cuesta 1 corazón), Protocolo fantasma (1.2 s tras el blink, Turret Node y Sentry Drone no disparan ni apuntan) y NULLWALL (legendario, solo en cofres al 10 %: a 100 °C abre una brecha de 5 s con daño x2, borra proyectiles enemigos y los enemigos van al 50 %; después el calor queda en 54 °C; cuesta 1 corazón máximo, mínimo 1, y aparece un Hunter; la 3.ª brecha muestra un aviso, la sala secreta queda por definir). Las ideas de abajo quedan como referencia histórica.
- **Coolant Loop:** si no disparas por 1 s, el calor baja el doble de rápido.
- **Thermal Siphon:** cada enemigo eliminado baja 8 °C.
- **Redline Core:** arriba de 80 °C haces +30 % de daño, pero el sobrecalentamiento te quita más vida.
- **Bullet Lag:** al hacer blink, el tiempo va al 30 % durante 0.6 s.
- **Ghost Protocol:** después del blink, los Turret Node y Sentry Drone pierden tu rastro 1.2 s.
- **NULLWALL (legendario, inspirado en la Blackwall):** al llegar a 100 °C no te sobrecalientas: abres una brecha de 5 s con daño masivo y enemigos glitcheados, pero cada brecha te quita 10 de vida máxima en la run y atrae a un Hunter. Si abres 3 brechas en una run, se desbloquea una sala secreta detrás del muro.

## 6. Enemigos

- **Sentry Drone**. **Decidido**
- **Aegis Guard**. **Decidido**
- **Turret Node**. **Decidido**
- **Hunter**. **Decidido**
- Vida base (aprobada 2026-11-20): Sentry 40 (32 en salas tempranas), Hunter 70, Node 80, Aegis 90; escala por piso ×(1 + 0.20×(piso−1)). Nuevos: Packet Leech, Bomber Script y Rootkit (ver Expansión v2).

## 7. Jefes

- **DAEMON-01 // FIREWALL CORE**. **Decidido**
- Fases y patrones: anillos de 20/28 balas y barrido de carga; fase 2 al 50 % invoca sentries. Vida 700 en piso 1.
- Jefes de los pisos 2-8 (PROXY, BOTNET, ICE, FORK, WATCHDOG, GHOST y ROOT // KERNEL): **aprobados 2026-11-20**, ver Expansión v2.

## 8. Economía y progresión

- Créditos por kill: base 5 (8 con rebote), ×2 en Overclock, ×1.25 con Imán, redondeo hacia arriba (ceil). Cofres, Fragmentos, Terminal, revivir y mejoras de armas: **aprobados 2026-11-20**, ver Expansión v2. Precios de la Ripperdoc por piso: por definir.
- Inventario con baúl. **Decidido** (reglas por definir).

## 9. Diseño de salas y niveles

8 pisos en 4 sectores con paleta propia (S1 cian, S2 lima ácido, S3 ámbar, S4 rosa/rojo). Layouts de salas y trampas por sector: por definir.

## 10. Controles

- Teclado y mouse: por definir.
- Móvil: joysticks táctiles. **Decidido**

## 11. Arte y audio

Vectorial neón con CRT. Mockups, UI y HUD a cargo de Bez.

## Expansión v2 (aprobada 2026-11-20)

<callout>Todo lo de esta sección lo aprobó Jefté el 2026-11-20. Estado: **Aprobado, en implementación**. Valores de vida antes de la escala por piso.</callout>

### Estructura

- 8 pisos en 4 sectores de 2. Paleta por sector (Bez): S1 cian, S2 lima ácido, S3 ámbar, S4 rosa/rojo.
- Cada piso: entrada, 4-5 salas de combate, 2 salas de cofre (+30 % de Bóveda), clínica Ripperdoc y jefe. Partida completa ≈ 40 min.
- Victoria al vencer a ROOT // KERNEL (piso 8). Después, modo sin fin opcional.

### Vida y escala

- Enemigos: Sentry 40 (32 en salas tempranas), Hunter 70, Node 80, Aegis 90.
- Jefe: 700 en piso 1; base 900 desde piso 2.
- Escala por piso: ×(1 + 0.20×(piso−1)). Piso 8 = ×2.4 (jefe 2160).
- Jugador: 4 corazones, 1.1 s de invulnerabilidad tras recibir golpe.

### Armas

- Haz de la katana: cada corte suelta una media luna que viaja 240 px a 700 px/s, atraviesa y hace 18 (×1.35 en Overclock). No refleja balas; la bloquean muros y el escudo Aegis. En Overclock llega a 320 px y es 1.5× más ancha. Un enemigo dentro del arco solo recibe el corte.
- Pase de feel/VFX (arte de Bez): fogonazo, retroceso de cámara, chispas, estelas, hitstop de 40 ms en katana, glitch RGB en escopeta, carga de 150 ms y línea guía en el riel, audio por arma; más intenso en Overclock.
- Mejoras en la partida (Ripperdoc, se pierden al morir): Mk II 40 CR = +20 % de daño; Mk III 80 CR = otro +20 % y eliges 1 de 2 mods.
- Mods Mk III. Disco: Doble disco / Disco imán. Katana: Haz doble en V / Parry (reflejadas 2× daño, +5 °C). Escopeta: 7 perdigones / perdigones que rebotan 1 vez. Riel: atraviesa enemigos / carga manteniendo (+60 % daño, +1 rebote).
- Mod Prisma (Disco, tercera opción de Mk III, solo en Bóveda): cada rebote cambia de color. Rojo +25 % daño, azul ralentiza 40 % durante 1 s, amarillo +3 °C.

### Enemigos nuevos

- Packet Leech (sector 2): rápido, se pega y drena 5 °C/s. 30 de vida.
- Bomber Script (sector 3): lento, 50 de vida. Al morir suelta un anillo de 12 balas a los 0.6 s.
- Rootkit (sector 4): invisible a más de 180 px salvo al disparar; ráfagas de 3. La Córnea táctica lo revela.

### Jefes

- P1 DAEMON-01 // FIREWALL CORE: anillos de 20/28 balas, barrido de carga; fase 2 al 50 % invoca sentries.
- P2 PROXY // MIRROR: se teletransporta entre 4 nodos cada 3 s, 2 señuelos de 1 golpe, abanico de 3. Fase 2: los señuelos disparan + láser en cruz.
- P3 BOTNET // SWARM: inmune mientras vivan sus 6 drones en órbita; núcleo expuesto 6 s. Fase 2: 8 drones.
- P4 ICE // COOLANT: 3 zonas frías (−10 °C/s); recibe ×1.5 si tu calor es ≥ 50. Fase 2: toda la arena enfría 3 °C/s.
- P5 FORK // FORKBOMB: se divide en 2 al 66 % y en 4 al 33 %, vida compartida.
- P6 WATCHDOG // SENTINEL: embestidas con línea de aviso de 0.8 s, 4 pilares. Fase 2: invoca 2 Hunters.
- P7 GHOST // ROOTKIT: invisible; se ve al cargar un ataque o 2 s tras recibir golpe. La Córnea lo revela.
- P8 ROOT // KERNEL: fase 1 anillos de FIREWALL + saltos de PROXY; fase 2 drones de BOTNET + zonas de ICE; fase 3 desde 25 %: la arena se encoge, el calor no baja de 50 y lanza una espiral de balas. Al vencerlo, victoria.

### Progresión permanente

- Fragmentos de datos: 10 por jefe, 1 por sala limpia; se conservan al morir (los créditos se pierden). Partida completa ≈ 130 fragmentos.
- Terminal (pantalla de inicio): desbloquear arma 50 (se empieza solo con el Disco), implante al pool 30, +10 créditos iniciales 40, reroll gratis en Ripperdoc 60, +1 corazón (única) 150.
- Checkpoints: vencer al jefe de un sector activa su elevador; se puede empezar en piso 3, 5 o 7 con el arma inicial, sin implantes, 25 CR por piso saltado y puntaje ×0.5. Guardado en localStorage.
- Revivir: Backup de conciencia en Ripperdoc por 60 CR (uno a la vez) revive ahí con 2 corazones y 0 °C. Si no lo traes, pagar 20 fragmentos revive al inicio de la sala, 1 vez por partida.

### Cofres

- 2 salas de cofre fijas por piso + 30 % de Bóveda. 20 % de cofre chico al limpiar una sala de combate.
- Común: créditos, curación o fragmentos. Raro: implante. Bóveda: se abre con llave de élite o 30 CR y trae un legendario (p. ej. NULLWALL).
- Cosmético: 10 % en cofre raro, 25 % en Bóveda; se conserva al morir.

### Cosméticos

- Solo estéticos: no cambian hitbox ni stats. 4 capas (Bez): casco, chamarra/estela, módulo y color. Vestidor en la Terminal: el personaje gira sobre la rejilla 3D, capas a los lados y tira de colores abajo.
- Cascos: Visor Estándar (gratis), Halo Táctico (común), Cráneo Glitch (raro), Corona ROOT (legendario: vencer a ROOT).
- Chamarras: Básica (gratis), Gabardina de datos (común), Capa Térmica (rara, la estela cambia con el calor), Firewall (legendaria: ganar sin morir).
- Módulos: Antena (común), Aletas de disipación (común), Tanque de coolant (raro), Ala NULLWALL (legendario: 3 brechas en una partida).
- Colores: 8 neón; cian gratis, el resto 10.
- Precios en fragmentos: color 10, común 15, raro 40, legendario solo por logro.
- Skin por arma al ganar con ella. Disco Arcoíris/Prisma: legendario (Bóveda o ganar con el Disco).

### Móvil

- Pantalla completa: PWA con Agregar a inicio en iPhone; fullscreen en iPad y Android. Controles sin encimarse.

### Sigue por definir

- Layouts de salas y trampas por sector.
- Precios de la Ripperdoc por piso.

## 12. Prompts para Codex / OpenCode

Aquí van los specs en inglés con criterios de aceptación, uno por feature.

## 13. Registro de decisiones

- 2026-11-20: se crea el GDD con lo ya decidido del proyecto.
- 2026-11-20: Jefté aprueba la Expansión v2 (8 pisos en 4 sectores, vida de enemigos y escala, haz de katana, mejoras y mods de armas, Mod Prisma, 3 enemigos y 7 jefes nuevos, Fragmentos y Terminal, checkpoints, revivir, cofres, cosméticos y pantalla completa en móvil). Wiki actualizada con estilo neón.
