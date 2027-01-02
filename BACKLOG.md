# Nobody Leaves Hollis Street Backlog

Target device (Jacob, Dec 20, 2026): **PC first.** Build, tune and sign off on the RTX laptop in a desktop browser (1920x1080, mouse and keyboard, controller where the game has one, 60 fps cap). The iPad mini is no longer the target or the release gate: keep touch play working where it exists, but never trade PC quality for it. Only Scrap Dome stays iPad mini first.

Stage: Beta (seven levels, the ending and Horde Night)   Live: 0.38.1 (Jan 1, 2027)   Test page: see CHANGELOG.md

Work restarted on Dec 22, 2026 (Jacob: bring over the other shooters' upgrades, then "push through getting this game over the finish line"). Still to come from the first plan: the shared cabinet layer from Steel Badge (`steel-badge/docs/cabinet-layer.md`).

## Camera, Entrances And Hordes (0.37.0, 1 Jan 2027)
- [x] Remap the camera and the ways in at every stop, and the return after dying (Jacob, 1 Jan 2027)
- [x] Horde bodies take hits, react and fall one at a time (Jacob, 1 Jan 2027)
- [ ] 0.37.0: watch every stop in motion, check the magnum and grenade feel, and the speed on the RTX
- [ ] The page can hang on "Connection Hiccup" when the network drops while it loads (`fail()` with `da-retry` in `index.html`; seen by another session, cause not found)

## Light Gun Standard (0.36.0, 1 Jan 2027)
- [x] Shared Light Gun Mode, calibration, impact, pace and near misses (Jacob, card 0101-1725)
- [ ] Try it with the real X-Gunner: calibration, kick, and how the pace feels

## P1 (Fix Now)
- [x] Browser tab crash in hidden tests: most likely the shared test console closing the browser, not the game (checked Dec 22, 2026). Run long browser tests in their own console
- [x] 0.13.3 phone and iPad memory fix: works on Jacob's phone, live. Still to check on a real iPad — Dec 22, 2026
- [ ] Phone graphics memory: The Block peaks at 216 MB, the budget is 200 MB (Rosie's 143 MB and the station 101 MB since 0.20.0) — Dec 23, 2026

## P2 (Jacob Asked)
- [ ] 0.34.0 The Break-In: hard pass on Levels 4 to 7 (natural entrances, the reception horde and glass, more detail) on the test page; waits for Jacob's go-live — Dec 27, 2026
- [x] 0.33.0 Microsoft Rocketbox people as zombies ("Yes, Hollis Street", then "Yes, love them. DO more"): fourteen, with a real actor's idle and Mixamo moves — Dec 26, 2026
- [x] 0.18.0 UI and menu design pass on the test page — Dec 23, 2026
- [x] Jacob signed off 0.18.0 and it went live — Dec 23, 2026
- [x] World upgrade (Jacob, Dec 21, 2026): style frame of Stop 1 to Stop 2 on the test page as 0.13.0 Wet Streets; roll out street-wide and to the other levels once Jacob approves it — Dec 21, 2026
- [ ] Shot collision: some buildings (the street-edge kit fronts, the laundromat kiosk, the distant canyon buildings) have no shot box, so rounds pass through them and leave no hole — Dec 21, 2026
- [ ] World upgrade, still open: KTX2 textures, N8AO ambient occlusion, recorded night ambience, Kenney Road Block Kit 2.0 and Quaternius Zombie Apocalypse Kit (need a person to download) — Dec 21, 2026
- [ ] X-Gunner lightgun check when it arrives: button map (trigger, reload, side buttons), off-screen reload, calibration screen — Dec 20, 2026
- [x] 0.16.0 Gore And Reactions: live with 0.18.0 — Dec 23, 2026
- [x] 0.17.0 The Living Street, first part: live with 0.18.0 — Dec 23, 2026
- [ ] Level 1 frame time: 0.22.0 first stop 8.6 ms, whole street 9.2 ms median (90th percentile 12.9); target under 10 ms at the 90th percentile — Dec 23, 2026
- [x] 0.19.0 On Foot (working name): live since 0.28.0 — Dec 23, 2026
- [x] 0.20.0 Out Of The Dark (working name): live since 0.28.0 — Dec 23, 2026
- [x] 0.21.0 Flesh And Steel (working name): Review 3 notes, live since 0.28.0 — Dec 23, 2026
- [x] 0.22.0 Meltdown (working name): Review 4 notes and speed, live since 0.28.0 — Dec 23, 2026
- [x] 0.23.0 Round The Bus (working name): new Level 1 set, camera shots, set ways in, boss, impacts, van; live since 0.28.0 — Dec 23, 2026
- [x] 0.24.0 Heavier Hand (working name): Jacob's notes on 0.23.3 (gun, bus fire, rings, crawlers, posts, horde, Marauder); live since 0.28.0 — Dec 24, 2026
- [ ] Horde Night speed: 7.8 ms median, 10.2 ms worst 5% at 1080p after 0.23.3 when the laptop is free (target 10, so just over). The draw jump from 3 to 7 ms was the laptop: it follows a fixed sum timed beside it (0.83). Leave room for the shared look, which will add cost — Dec 24, 2026
- [ ] Footsteps for the dead (after 0.23.1): boots, tile and water from Game Assets\Audio\Footsteps, credits in its SOURCE.txt. Vary pitch and volume, quiet under gunfire, cap how many play at once in Horde Night. Listen first — Dec 24, 2026
- [ ] ?fx=1 shared effects trial on the test page: Jacob to pick old or new — Dec 24, 2026
- [ ] (picks and licenses in docs/assets-wanted.md) Real models for the turnstiles, ticket booth and street litter bin (none in the library; the turnstiles and booth are built in code) — Dec 23, 2026
- [ ] Jacob's crash report (Dec 23, 2026): no crash of the laptop, browser or driver in the Windows logs. Phone memory lowered in 0.20.0; needs a check on a real phone — Dec 23, 2026
- [ ] Footsteps: needs a real recording of boots on wet road, tile and concrete; none in the library — Dec 23, 2026
- [ ] The Platform: about 10 s of nothing to shoot while the train pulls in; give the player something to do — Dec 23, 2026
- [ ] Living Street, second part: set entrances, swinging signs, flickering neon, a moving camera, the other levels — Dec 22, 2026
- [x] 0.15.0 Quick Draw is live (Jacob: "Make it live", Dec 22, 2026)
- [ ] Jacob to pick the name for 0.15.0 (working name Quick Draw) — Dec 22, 2026
- [x] First load takes about 20 s on a cold browser — fixed in 0.15.1 (43 s to 12 s, measured to a title that responds)
- [x] Poor framerate and broken controls (Jacob, Dec 22, 2026): fixed in 0.15.2
- [x] A hitch of up to half a second in the first seconds of the station: fixed in 0.15.2 — Dec 22, 2026
- [x] Fixed with 0.15.0 going live: the public game had the off-mark cars, the crosswalk gaps, the double-drawn gun and the mid-play freezes — Dec 22, 2026
- [ ] Horde Night still reads small (nearest zombie 14% of the screen height, median) — Dec 22, 2026

- [ ] Performance next: per-stop visibility lists (hide what a stop can't see), static moon shadows baked or cast only near the camera, merged facade windows; target under 8 ms a frame — Dec 20, 2026
- [ ] Enemy reveals: zombies stepping out from corners, cars and doorways as the camera arrives, 1 to 2 a second (genre rule) — Dec 20, 2026
- [x] Boss weak point that moves between phases — test page 0.14.0, Dec 22, 2026


- [ ] Horde close-up look: the instanced horde models (Major Invasion's, made for top-down) tear into spiky faces within a few metres in first person; swap to the full street zombies inside about 6 m, or rebake the horde at higher precision. Affects Horde Night and every level's horde beat — Dec 20, 2026
- [ ] Horde zombies within about 1.3 m of the camera can't be hit (no cover in the way; likely the hit zones at that range). Horde Night walks them back after 5 s; find the cause — Dec 20, 2026
- [ ] Horde Night: Jacob to name the Major Invasion mechanics he doesn't like before any more come over — Dec 20, 2026

## P3 (Polish And Ideas)
- [ ] Street-level polish: the lamp poles read flat white at eye level; facades and shop fronts were built for a top-down camera (check every stop at eye height)
- [ ] Zombies at range are small and dark; stronger rim light or a brighter torch pool
- [ ] Sound panning follows the world x axis, not the camera's facing (Major Invasion's mixer)
- [ ] Score table (top 10, three initials) and a second stage
- [ ] Two-player co-op with a second gun (second cursor)

## Done
- [x] Horde Night mode (Jacob, Dec 20, 2026: Major Invasion's horde in first person, Option 2): six waves down one street at a time, 10 s prep, adaptive cap to 260 — 0.9.0
- [x] Real first-person guns: Scar-H and M134 (0.4.3), gun drawn in its own pass (0.6.2), SPAS-12 and M2 Browning (0.8.2) — 0.8.2
- [x] First-person arms tried in 0.4.0, taken out in 0.4.1 (Jacob: busted) — 0.4.1
- [x] Controller support (Jacob, Dec 20: "Confirm that all games have controller support and are fully mapped"): sticks aim, RT shoots, X/LB reload, Y/RB grenade, Start pause, every menu on the pad, crosshair forced on with the pad — 0.3.0. Needs a check with a real pad (aim speed curve feel)
- [x] Arcade pass: lock-on rings, fair swipes, crowd cap, steady rail, rank, draw distance — 0.2.0
- [x] Live and in the Showcase — 0.1.0
- [x] On-rails slice: six stops, horde, Marauder, heavy guns, combo, continues — 0.1.0
