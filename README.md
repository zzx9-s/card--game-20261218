# Emberfall Duel

An original two-duelist card game that plays offline in a desktop browser from
static files — no build step, no libraries, no network requests. Built for
make.fun's "Make the best card game" bounty.

You are the Ashen Challenger. Across the ember-lit table sits the Warden of
Cinders, keeper of the Ninth Bell. Both duelists start at **24 life** with a
24-card deck and 5 cards in hand. Each turn you refill to **3 energy** and draw
back up to 5 cards, then play what you can afford:

- **Ember** ◆ — direct fire, the fastest clock in the game.
- **Tide** ≈ — tempo: draw cards, gain energy, mend wounds.
- **Thorn** ✦ — armor that bites back.
- **Gloom** ☾ — strip armor and drain life.

Playing cards of the **same suit back-to-back builds a Chain**: each chained
damage card deals **+2 per link**. Armor absorbs damage before life. First to
bring the other duelist to 0 life silences the bell.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts          # then open http://localhost:8080
```

- Click a card, or press **1–7**, to play it.
- **Space** ends your turn; the Warden answers card by card.
- **Enter** starts, **R** rematches after the duel, **M** mutes the synth sounds.
- Add `?seed=N` to replay a specific shuffle.

## Layout

| Path | What it is |
|---|---|
| `game/index.html` | The page: opponent row, arena, your hand, title/end overlays |
| `game/src/cards.js` | The four suits and twelve original cards (pure data) |
| `game/src/engine.js` | Rules: dealing, chains, armor, turns, win check (no DOM) |
| `game/src/ai.js` | Card scoring shared by the Warden and the autopilot |
| `game/src/render.js` | Card faces and board painting |
| `game/src/main.js` | Input, the Warden's animated turn, screenshot scenes |
| `game/src/shots.js` | `?shot=title\|battle\|victory\|defeat` scenes that play the real rules |
| `game/src/audio.js` | Original WebAudio sound effects, no audio files |
| `main.ts` | Entry program: writes `game/`, `screenshots/`, `dossier.json` to `/output` |
| `vendor/makefun-game.ts` | make.fun's dossier library, copied from the official kit unchanged |
| `screenshots/` | Four 1280×480 renders: title, battle, victory, defeat |
| `tools/simulate.mjs` | Balance check: autopilot vs. Warden over 200 seeds |

## Verify

```sh
node tools/simulate.mjs                       # balance + scene states
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the entry output
```

MIT licensed; see `LICENSE`.
