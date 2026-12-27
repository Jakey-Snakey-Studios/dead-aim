# Hollis Street QA (run before every ship)

These checks catch what screenshots and a cheating bot missed in 0.6.0 and 0.6.1. All three run headless in Edge on the RTX, muted, and close their browser.

Setup, once: `cd tools/qa && npm i --no-save playwright-core` (node_modules is git-ignored).

1. **Stall hunter.** `node stall.mjs <repo> <level index> <runs> <max seconds>`
   - A bot that plays like a person plays the level: it only shoots zombies it can see, not ones behind cover, and aims at the body even when it's lifted.
   - Every beat is timed. A beat over 40 s prints every live zombie: type, state, position, screen x, lift, time lost, re-entries.
   - Pass: every run ends, and no beat is over 40 s. Run Level 1 at least 3 times; one stall in 3 runs is what Jacob hit in 0.6.1.
2. **Flicker (z-fight) scan.** `node zscan.mjs <repo> <level index> <tag> [out dir]`
   - Renders each rail node and each beat's view twice with the camera nudged 1 mm, counts the pixels that flip, and saves a heat image per view.
   - Red bands along kerbs, walls or floors are two surfaces in the same plane.
   - Edge speckle on thin poles and wire cages is aliasing, not z-fighting.
   - After 0.6.2, Level 1 totals about 21,000 (it was about 80,000) and Level 2 about 11,000. A new band means a new overlap.
3. **Probe.** `node probe.mjs <repo> <level index> <cam x> <cam z> <look x> <look z> <pixel x> <pixel y>`
   - Raycasts one pixel and lists the surfaces under it, with distance, height and material key, to find which two are fighting.

Building rules learned the hard way:
- **No two faces in one plane.** Abutting boxes must meet, not overlap; trim one by its neighbour's thickness. Flat layers (road, gutter, paint) sit at least 1 to 3 cm apart.
- **The world camera's near plane stays at 25 cm.** The held gun and arms draw in their own pass (layer 1, `VMR` in core.js) with a 2 cm near plane. Never pull the world near plane in to fix gun clipping.
- **Hit zones come from the body.** They follow the head bone and the feet's height, never a fixed cylinder at the feet.

- `hitcheck.mjs <repo> <level> <secs>`: during bot play, rays at every zombie head bone must score head (head = n) and rays 0.55 m above must miss (over = 0).

- Laptop heat: the GPU is shared with other sessions. Run the stall hunter at 800x450 (a copy with a smaller viewport) and stop any test at 84 C; the 1280x720 run tripped the 85 C limit on Dec 20.
- `fpsrate.mjs <repo>`: steps the game at 60 and 165 steps a second on the CPU; shots, zombie speed and damage taken must match. Run after any change to timing.
- `glowrate.mjs <repo> <60|165> [__mi]`: glows and spray must count the same at both rates. Run after adding any effect that is spawned every frame.
- `pops.mjs <level ids>`: every zombie that appears, moves or vanishes in plain view, with the fight and the place. `film.mjs` takes pictures of each fight and counts the same. SOFT=1 for both.
- `faults.mjs <level indexes>`, `ways.mjs`, `again.mjs` (Reception comes back whole after a restart), `peek.mjs` (prints values from inside a fight): all with SOFT=1.
- `speed.mjs <level:stop:seconds>`: what a whole frame costs on the card at 1920x1080. Needs the laptop untouched for 15 minutes.
