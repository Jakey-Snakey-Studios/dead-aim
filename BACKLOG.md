# Nobody Leaves Hollis Street Backlog

Target device (Jacob, Dec 20, 2026): **PC first.** Build, tune and sign off on the RTX laptop in a desktop browser (1920x1080, mouse and keyboard, controller where the game has one, 60 fps cap). The iPad mini is no longer the target or the release gate: keep touch play working where it exists, but never trade PC quality for it. Only Scrap Dome stays iPad mini first.

Stage: Vertical Slice   Current version: 0.7.0

## P1 (Fix Now)

## P2 (Jacob Asked)
- [ ] X-Gunner lightgun check when it arrives: button map (trigger, reload, side buttons), off-screen reload, calibration screen — Dec 20, 2026
- [ ] Arcade feel: easier and more action (tune after Jacob's first play) — Dec 20, 2026

- [ ] FPS gun models (Jacob, Dec 20: "we can do better on the gun assets"): realistic CC BY guns shortlisted on Sketchfab (AK-47 by wburton95 with 9 animations, SCAR-H first-person, M134 minigun by nik_vega); needs a working Sketchfab API key — Dec 20, 2026
- [ ] Performance next: per-stop visibility lists (hide what a stop can't see), static moon shadows baked or cast only near the camera, merged facade windows; target under 8 ms a frame — Dec 20, 2026
- [ ] Enemy reveals: zombies stepping out from corners, cars and doorways as the camera arrives, 1 to 2 a second (genre rule) — Dec 20, 2026
- [ ] Boss weak point that moves between phases, with a roar and a pause between them — Dec 20, 2026


## P3 (Polish And Ideas)
- [ ] Street-level polish: the lamp poles read flat white at eye level; facades and shop fronts were built for a top-down camera (check every stop at eye height)
- [ ] Gun model: the rifle is the low-poly top-down prop; use a real first-person rifle from Models/Guns (FPS Pack) and draw the gun in its own pass so it never clips into zombies
- [ ] Zombies at range are small and dark; stronger rim light or a brighter torch pool
- [ ] Sound panning follows the world x axis, not the camera's facing (Major Invasion's mixer)
- [ ] Score table (top 10, three initials) and a second stage
- [ ] Two-player co-op with a second gun (second cursor)

## Done
- [x] PC-first pass (Jacob, Dec 20, 2026): desktop high tier (full draw resolution, 2048 shadows, 16x filtering, haze to 74 m), 1440p HUD and menu scaling, PC controls checked, touch tier unchanged — 0.7.0
- [x] First-person arms tried in 0.4.0, taken out in 0.4.1 (Jacob: busted) — 0.4.1
- [x] Controller support (Jacob, Dec 20: "Confirm that all games have controller support and are fully mapped"): sticks aim, RT shoots, X/LB reload, Y/RB grenade, Start pause, every menu on the pad, crosshair forced on with the pad — 0.3.0. Needs a check with a real pad (aim speed curve feel)
- [x] Arcade pass: lock-on rings, fair swipes, crowd cap, steady rail, rank, draw distance — 0.2.0
- [x] Live and in the Showcase — 0.1.0
- [x] On-rails slice: six stops, horde, Marauder, heavy guns, combo, continues — 0.1.0
