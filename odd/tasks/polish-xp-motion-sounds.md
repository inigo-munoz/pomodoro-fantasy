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
| T1 | S1, S2 | inline | done | b5b8ee3, 8d0c48b |
| T3 | S3 | inline | done | f4ab9ca |
| T4 | S4 | inline | done | 376b202 |
| T5 | S5 | inline | done | 09ddffb |

Route evidence: each unit is under ~100 changed lines or shares app.js/styles.css; no writer trigger, so inline.

## Log

- **L1** (2026-12-11, user): "Necesito que en la barra de nivel se indique el valor de experiencia para saber que le falta, luego en la pantalla de comida que aparezca tambien la barra de experiencia para saber cuando sube cuando se compra la comida. Tambien quiero que la animación de movimiento sean más fluidas y no tan rapidas. Tambien quiero que mires en las habitaciones que el animal este siempre por encima de los componentes, eso hay que revisarlo. Y tambien incluir sonidos del tipo marron, que son lluvia y similares."
- **L2** Map: `levelProgress` (core/dragon.js:10) already gives current/needed/isMax; bar markup inline in mainScreen.js:191; shop gets no dragon/xp (shopScreen.js:10) and re-renders after each buy (app.js onShop); creature animations styles.css ~302-378; lair appends creature before the slots with no z-index, so slots paint over it (lairScreen.js:41-65); audio has one track at a time, styles in config.js musicStyles, nature tracks exist.
- **L3** (2026-12-11, user choice): «Estilo nuevo "Ruido"».
- **L4** T1: new `src/ui/xpBar.js` shared by main screen and shop; label "50 / 200 XP · faltan 150 para el nivel 3" or "Nivel máximo"; bar has role=progressbar. Two i18n keys so "XP" is identical in both languages (spanish.test). RED 4 tests, GREEN.
- **L5** T4: z-index 2 on the creature, 1 on slots; styles.test pins it. Checked in the browser: Frost's horns paint over the wall banner.
- **L6** T3: idle float 6s/breathe 4.5s, resting 10s/7s, reactions 1-1.4s with sine easing and smaller swings; flap frames 200ms (FLAP_FRAME_MS exported for tests). Reduced motion untouched.
- **L7** T5: style `noise` (Ruido): noise-brown, noise-pink (ffmpeg anoisesrc, 5 min, -24 LUFS), noise-heavy-rain (RecordedReality, Pixabay), noise-gentle-storm (Fronbondi_Skegs, Pixabay), rains at -22 LUFS. Credits section "Ruido y lluvia", docs/CREDITS.md. Not precached (sw.js has no noise-). Originals in art-src/audio/music-noise (git-ignored).
- **L8** Verification: `npx vitest run` 62 files / 1139 tests pass; `vite build` passes; browser check of main bar, shop bar update after buying (50→70 XP), lair order, Settings shows "Ruido". The sounds were not listened to by a human yet.
- **L9** (2026-12-11, user): "estan genial los sonidos". The four Noise tracks are approved by ear.
