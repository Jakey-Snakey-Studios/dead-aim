# Nobody Leaves Hollis Street Design Notes

An on-rails zombie lightgun shooter, played on a PC on a TV with an X-Gunner lightgun, which acts as a mouse. It runs on Major Invasion's Hollis & 9th block at night.

Jacob's brief (Dec 20, 2026):
- Arcade feel, but easier and with more action.
- A standard FPS look, with his avatar's arms and the gun, hidden in Lightgun Mode.

## Research (Dec 20, 2026)

Two web passes went looking for developer interviews, GDC talks and postmortems for this genre, and found almost none. So:
- [S] means a fetched source backs it.
- [I] means a starting value from genre knowledge, to be checked in playtests.

### Why arcade lightgun games run smooth on weak boards
- **The boards were weak.** [S] Sega Model 2 drew about 300K polygons a second at 496×384, 60 Hz (Sega Retro). Namco System 22, which ran Time Crisis, drew about 240K a second (Wikipedia). That is thousands of times less than the RTX 4060.
- **They won through design, not power.** [I] The camera path is fixed, so the developers knew every frame in advance. They drew only what each segment could see, used facades with no backs, used fog and short draw distances, and baked lighting into vertex colours. They also kept only a few enemies on screen and tuned every segment by hand until the worst frame passed.
- **The Time Crisis home port shows this.** [S] It halved the frame rate, cut polygons and coloured polygons by hand to fake the lighting (Wikipedia).
- **Lightgun latency.** [S] CRT guns time the light sensor against the electron beam, so on LCDs display lag shows up as misses (nicole.express, RetroRGB). Modern IR guns (Sinden, GUN4IR, X-Gunner) just move a cursor. [I] Play with the TV in game mode, draw once per frame and resolve each shot in the frame it was fired (Dead Aim already does).

### What Dead Aim applies (0.2.0)
- **Draw distance.** A linear night haze from 16 m that closes at 62 m, and the camera stops drawing at 66 m.
- **Hidden clutter.** Rooftop props the street never sees are hidden.
- **Shadows.** The moon's shadows redraw every other frame.
- **Fair attacks.** A swipe warns for 0.7 to 0.9 s with a closing lock-on ring (Virtua Cop's reticle idea [S]), and only two wind up at once [I]. Shooting a zombie mid-swipe staggers it, since House of the Dead and Virtua Cop react by hit location [S].
- **Crowds.** At most 8 zombies at once at a stop [I: the genre's 3 to 5, raised for "more action"]. The horde is the set piece.
- **Camera.** Constant rail speed with a short settle [S: constant speed tested better than eased splines for comfort, Game Developer "Smooth Moves"]. No shake from your own steady guns [I].
- **Scoring.** Combos break on damage, headshots score more, and the run ends with a rank [S: House of the Dead scores headshots and ranks the run].
- **Continues.** Generous, unlimited continues are kept [S: Overkill's Director's Cut moved to 3 lives only as a hardcore option].

### Next, from the research
- **Reveals.** Zombies step out from corners, cars and doorways as the camera arrives, 1 to 2 a second, from outside the centre of the screen [I].
- **Per-stop visibility lists.** Hide everything a stop cannot see [I: standard for fixed paths].
- **Boss.** A lit weak point that moves between phases, with a roar and a short pause between phases, 45 to 90 s in all [I].
- **Hostages or civilians.** Shooting one costs health or score, and saving one gives a first-aid kit [S: House of the Dead, Virtua Cop].
- **Breakables.** Some hold bonus items [S: House of the Dead].
- **Guns.** A real FPS rifle, pump shotgun and minigun (Sketchfab CC BY). The shotgun cone is 8 to 12°, with a visible pump as the cooldown cue [I].
- **Frame budget.** Under 8 ms a frame on the RTX, with frame spikes tracked as well as the average.

## Target Feel (Dec 20, 2026)
Jacob set the bar: "look up resident evil 2 for arcade. That's the goal here", and the newest House of the Dead.
- **Resident Evil 2: Arcade** (location-tested as "Dead Shot", Bandai Namco with Capcom, 2025-2026) [S: Arcade Heroes, Kotaku]: an on-rails lightgun game split into five episodes. It plays like House of the Dead with more gore and no huge hordes, puts the emphasis on headshot accuracy, and has enemies that hit hard. It has ranks, a leaderboard and a hidden mascot collectible, and you reload off-screen.
- **House of the Dead: Reawakened** (Sega, 2026 arcade VR) and **The House of the Dead 2: Remake** (2025).
- We take the feel, not the content: our own street, people and places.

## Modern House Of The Dead (Dec 22, 2026)
Jacob: "push this towards a modern house of the dead shooter", from the newest games only, with enemy positions and target sizes noted, uncapped frame rate, and full, dynamic environments with matching assets. Claude leads the design.

**Measured from footage** ([The House of the Dead 2 Remake, PC](https://www.youtube.com/watch?v=CMyxkLhIrPA), [Scarlet Dawn, direct feed](https://www.youtube.com/watch?v=SK1kE2Cjvpo)), frame by frame:

| What | Reference | Here (0.16.0 target) |
|---|---|---|
| A zombie as it appears | whole body, about 45% of the screen height | about 45%, from 4.5 m and up |
| A zombie as you fight it | cut at the waist or knee, 65 to 100% | 65 to 90%: marks at 2.9 m (runner 3.4 m), 44 degree view |
| Head size in the fight | 13 to 20% of the screen height | 11 to 15% |
| Where they stand | two or three side by side in the middle 60%, heads in the upper middle | five places, 0.3 rad either side of centre |
| Blood | a glossy sheet about two body heights wide in 0.2 s, torn into ropes, gone by 0.7 s, thrown across the screen | the same (`burst` in gore.js) |
| Headshot | a piece comes off and flies up; the body folds and is down in about 0.6 s | head bursts into its own pieces, or loses its top |
| Between groups | the camera moves on as the last one falls | already so (0.15.0) |

**0.17.0 The Living Street (next).** The street reads as an open, dark stage; the reference fights happen in tight, lit places with walls close by.
- Close the view: fronts, scaffolding, awnings and stalls near the rail at each stop, from the Downtown kit we already use, so nothing far away is a black box.
- One colour idea per stop (sodium street, police blue and red, fire orange, green neon), with haze and light shafts in it.
- Movement everywhere: rain with ripples, steam from grates, blown paper, swinging cables and signs, flickering neon, distant lightning.
- Things that react: bins, boxes, cones, signs, windows and lamps move or break when shot, and blasts throw the loose ones.
- Entrances: zombies break through windows and doors, climb out of cars and drop from awnings.
- Budget: under 6 ms a frame at 1920x1200 on the RTX (165 fps), nothing built mid-fight.

## Levels (0.6.0)
One night on Hollis Street, five levels building to a dawn escape: The Block, Rosie's Diner And The Back Alley, The Subway Station, The Parking Garage Roof, The Last Stand At The Barricade At Dawn.
- Each level lives in `src/levels.js` (its rail, stops and beats) and, from Level 2 on, in its own builder (`src/diner.js`). A builder makes a root group and its own world state (collision boxes, lamps, fires) through `levelBuild`, and `useLevel` swaps the live state and rebakes the lamp map.
- Between levels the game shows a tally (the level's own kills, headshots, accuracy, damage taken, score and rank), then fades to a title card and rides in on the next level's rail.
- Climbable boxes (`addBox(..., climb = true)`) hide zombies and stop bullets but don't block their path, so window sills, the serving hatch, yard fences and a dumpster become entry points that zombies climb over.

## Level 3: The Subway Station (0.8.1)
Built in background Blender from Level 3 on (Jacob, Dec 20: "Yes, use Blender"), and reviewed from every angle before it goes in the game.
- **Pipeline.** `tools/blender/subway_build.py` and `train_build.py` run headless (`blender -b --factory-startup --python ... -- <out> [render]`). One set of numbers makes the mesh, the collision boxes, the stairs and the lamp list (`assets/subway/layout.json`), so collision matches the picture. The script refuses nothing, but it reports overlapping coplanar faces and props off the floor; both must be 0 before export. `render` writes review stills from every stop (`review/*.png`) and waits for the GPU to cool under 78 °C between shots. Optimise with `gltf-transform optimize ... --instance false --palette false` (the light bake skips instanced meshes; grime is matched by material name), and the train also with `--join false --flatten false` so its door leaves stay separate.
- **Layout (game axes).** Platform x -26..30, z 1..11.5; track pit z -4.5..1 at y -1.3; ticket hall x 14..30, z 11.5..25; stairs to the street from the hall's west, east and south walls (tops at 6,19 / 38,19 / 22,33); service passage from the platform's west end, turning south at x -37..-33.
- **Moving parts.** The train is three cars of one model, not baked into the light field (it moves). Its steel is kept satin (metalness 0.25) because metal with no reflection map renders black.
