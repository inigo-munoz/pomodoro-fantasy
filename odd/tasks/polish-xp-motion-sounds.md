# Polish: XP numbers, XP bar in the shop, calmer motion, creature on top in rooms, a Noise sound style

Branch `feat/polish-xp-motion-sounds` (worktree "../Pomodoro Dragon polish", from main 461ce7a). Delivery: ask-on-risk. Runner: `npx vitest run`.

## Specs

- **S1** (user, verbatim): "Necesito que en la barra de nivel se indique el valor de experiencia para saber que le falta". The level bar on the main screen shows the XP numbers: how much is earned in this level and how much is needed. At max level it says so instead of numbers.
- **S2** (user, verbatim): "luego en la pantalla de comida que aparezca tambien la barra de experiencia para saber cuando sube cuando se compra la comida". The shop shows the same bar (with numbers) for the current creature and updates after each purchase.
- **S3** (user, verbatim): "Tambien quiero que la animación de movimiento sean más fluidas y no tan rapidas". The creature's idle and pet animations are slower and smoother; reduced-motion still turns them off.
- **S4** (user, verbatim): "Tambien quiero que mires en las habitaciones que el animal este siempre por encima de los componentes, eso hay que revisarlo". In the lair room the creature always paints above the furniture and pet slots.
- **S5** (user, verbatim): "Y tambien incluir sonidos del tipo marron, que son lluvia y similares." User choice (2026-12-11): «Estilo nuevo "Ruido"»: a new music style next to Nature with brown noise, pink noise, heavy rain and a gentle storm; it plays instead of the music, like the other styles. Assumption: brown and pink noise are generated locally (ffmpeg), the rain tracks come from Pixabay with credits.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S1, S2 | inline | pending | |
| T3 | S3 | inline | pending | |
| T4 | S4 | inline | pending | |
| T5 | S5 | inline | pending | |

Route evidence: each unit is under ~100 changed lines or shares app.js/styles.css; no writer trigger, so inline.

## Log

- **L1** (2026-12-11, user): "Necesito que en la barra de nivel se indique el valor de experiencia para saber que le falta, luego en la pantalla de comida que aparezca tambien la barra de experiencia para saber cuando sube cuando se compra la comida. Tambien quiero que la animación de movimiento sean más fluidas y no tan rapidas. Tambien quiero que mires en las habitaciones que el animal este siempre por encima de los componentes, eso hay que revisarlo. Y tambien incluir sonidos del tipo marron, que son lluvia y similares."
- **L2** Map: `levelProgress` (core/dragon.js:10) already gives current/needed/isMax; bar markup inline in mainScreen.js:191; shop gets no dragon/xp (shopScreen.js:10) and re-renders after each buy (app.js onShop); creature animations styles.css ~302-378; lair appends creature before the slots with no z-index, so slots paint over it (lairScreen.js:41-65); audio has one track at a time, styles in config.js musicStyles, nature tracks exist.
- **L3** (2026-12-11, user choice): «Estilo nuevo "Ruido"».
