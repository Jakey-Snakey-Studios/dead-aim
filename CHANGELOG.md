# Nobody Leaves Hollis Street Changelog

## 0.38.1 Mirror, Mirror (live 1 Jan 2027, small fix)
- The Orpheum's lobby: one of the two mirrors (since 0.34.0) hung in the west doorway, over the zombies coming through. It is on the wall beside it now.
- **Checked:** pictures of every stop in all seven levels (234 pictures, 925 zombies, none appeared or vanished in plain view).

## 0.38.0 Eye To Eye (live 1 Jan 2027)
Jacob, 1 Jan 2027: "the camera at times is much taller than the zombie, should be consistent height".
- **One standing eye height, 1.6 m above the floor, at every stop and on every walk,** in line with a grown zombie's eyes (1.44 to 1.55 m). Each fight used to set its own: 1.10 m (the Marauder) to 2.26 m (Horde Night).
- Every shot is re-aimed so the fight sits where it did in the picture.
- **Left as they are, on purpose:** the arrival shot at the start of a level, the helicopter lift-off at the end, and going down when you die.
- A picture that fails to load holds up the loading card once, not every time.
- **Checked** in all seven levels and Horde Night: lens 1.59 to 1.61 m at every stop and walk (`tools/qa/tour.mjs`, EYE rows); time with nobody in sight 45 s before, 49 s after, of 19 minutes. After a death the view comes back to the height it had before (`tools/qa/getup.mjs`). **Not checked:** on the real screen.

## 0.37.3 Smooth Start (live 1 Jan 2027, small fix)
Jacob, 1 Jan 2027: "loading at start is extremely chopped and a glowing rectangle persists from the menu when you start the game".
- The controller's menu ring (the glowing box) stayed on top of the loading card. It goes as soon as a level is asked for.
- Level 1 is built during the first load. Levels 2 and 3 still download early, but are unpacked and built behind their own loading card, not on the title screen or in play.
- The loading card is fully up before the heavy work starts, and a level waits for its pictures (six seconds at most).
- Pictures go to the graphics card a few at a time, so the loading bar keeps moving.
- **Checked** on the RTX at 1080p, Level 1, first visit: the title's worst frame 2,533 ms before, 67 ms after (frames over 50 ms: 11 before, 1 after); the loading card's worst 1,917 ms before, 467 ms after; press to play 8.7 s before, 6.6 s after; no frame over 50 ms in play. Level 2 starts cleanly too. The ring: on for the whole loading card before, gone after (`tools/qa/rect.mjs`, `tools/qa/startup.mjs`). **Not checked:** the real controller and light gun, Levels 3 to 7.

## 0.37.2 Every Edge (live 1 Jan 2027, small fix)
Jacob, 1 Jan 2027: yes to the Gun Range 0.12.4 edge fix in every light gun game.
- **The crosshair reaches every edge of the screen** with a calibrated gun, for the gun and the mouse. The saved calibration used to keep both off the strip at the edge (`lib/jss-lightgun.js`, from the Showcase repo's `studio/`).
- Nothing else changed. **Checked** with a simulated gun on every menu button. **Not checked:** on the real light gun.

## 0.37.1 Bottom Row (live 1 Jan 2027, small fix)
Jacob: "the bottom buttons on all the games are unselectable by the gun".
- **The light gun reaches the bottom menu buttons.** A gun that reads a little low stops at the edge of the screen, and that counted as an off-screen shot, so nothing was pressed. Off screen now counts only while playing, and in a menu a shot just below the last row presses the nearest button above it. Shared file `lib/jss-lightgun.js`. Tried with a simulated gun only.
- **The gun's kick follows the game in front** when several of our games are open; the first one opened used to keep it. Shared file `lib/gunlink.js` 1.2.
- A zombie that has been out of sight for two seconds runs the rest of its way, even while others are in the picture (one took 7 seconds to come round in The Service Passage).
- **Horde Night could stick on a wave.** A zombie that lost a leg stopped where the high camera could not see it, under the picture, and no shot could reach it. It now stops where you can see it, and bleeds out after 14 seconds.

## 0.37.0 One At A Time (live 1 Jan 2027, Jacob: "go live on all once done", then "push all live for testing")
Jacob: "The camera work and respawns in hollis street are broken and need a rework. go through the whole game and remap it all. I also don't like the feel of the horde mode, it feels like all of the zombies fall down at once and die instantly, not satisfying." Holds the unpublished 0.35.0 "Eyes Front" camera and entrance work (`docs/0.35.0-handover.md`).
- **The camera holds one picture per fight** in all seven levels (`cam` and `back` on every beat in `levels.js`). It leans a little toward whoever you shoot and no longer turns after bodies beside you.
- **Zombies come to the front.** One out of the picture walks round to where you are looking, never to your side. After 3 seconds out of sight near you it is brought back in by a way in. One parked right on the edge of the picture counted as gone to you and in sight to that rule; it now walks in.
- **Nobody is put down in sight.** When a way in has no cover, the others are tried, then ground further back (`entrance` in `game.js`).
- **Coming back after you die:** the view eases down and up again (it dropped 0.9 m and snapped back in one frame), 3.5 seconds of safety, whoever stands over you is thrown off one by one, the rest are shoved back, the magnum is full.
- **Horde bodies take hits** (`horde.js`, `actors.js`): about two or three to the body, one to the head. They flinch to the side they were hit, stagger, and fall in eleven ways, never one of the last two; some reel first. Before, one hit killed almost every one with the same fall, up to 23 in a single frame.
- **A round goes through two bodies at most** in a crowd, and the grenade throws the nine nearest one after another; the rest are hurt and rocked.
- **Fewer, tougher bodies:** Horde Night waves 36 to 100 (were 60 to 240), The Horde 64 (was 130). They spread out on the way in instead of coming in single file.
- **They keep a line you can shoot into,** two to four metres out, and step out of it to swing. They used to press against the lens, and in Horde Night a runner could stand below the picture and hold the wave for 30 seconds.
- **Less waiting:** when nobody is in the picture, those still out of sight run (up to 13 seconds of empty picture before).
- **Menus:** the bottom row of the title screen no longer falls off a wide, low window (1280x600), and in Light Gun Mode only the button the shot would press lights up.
- **Not checked before going live:** the last magnum and grenade numbers, the final replay of all levels on exactly this build, most stops have been measured but not watched as film, the speed on the RTX, the sound, the real light gun, and the low-window title menu. The live version before this one is 7dc3f03 (0.36.1).
- **Tests:** `menu.mjs` (title buttons at 12 window sizes), `tour.mjs` (camera and entrance faults in every fight), `feel.mjs` (how a crowd dies), `strip.mjs` (a fight as a strip of pictures), `hand.mjs` (a steadier test player).

## 0.36.1 Gun Kick (live 1 Jan 2027, Jacob: Claude Desk card 0101-0a2b)
- **Gun Kick row in Settings** (Connect, On or Off, and Try It with this game's weapons). It was only inside Light Gun Set-Up before. Shared code: `lib/jss-lightgun.js` v1.1.
- Connecting works in Light Gun Mode: the same press used to ask for full screen, and the browser then refused its list of guns. The row says what is wrong (`lib/gunlink.js` v1.1, from Dead Man's Hand 0.30.1).
- Kicks, as in 0.36.0: magnum one thump and rumble a pull, shotgun two thumps and rumble, .50 cal one thump a round.
- Tested with a simulated X-Gunner. **Not checked:** the real gun.

## 0.36.0 Light Gun Standard (live 1 Jan 2027, Jacob: Claude Desk card 0101-1725)
- **One Light Gun Mode**, the same in all seven shooters (`lib/jss-lightgun.js`, rules in the Showcase repo's `studio/LIGHTGUN.md`): no pointer, one crosshair from the title screen on, full screen with Esc kept for the game, a thin white border, no gun in hand, big buttons that forgive a near miss.
- **Calibration:** five marks in Settings, Light Gun Set-Up. One correction for every shooter on the site.
- **Near misses** go to the nearest zombie in reach of the shot.
- **Impact:** Dead Man's Hand's star on zombies, bosses and pickups.
- **Pace:** the magnum answers every click, the machine gun fires ten a second.
- **X-Gunner kick** (`lib/gunlink.js`, from Gun Range 0.11.0): connect once in Light Gun Set-Up.
- **Not checked:** on a real light gun, and no sound was listened to.
- 0.35.0 is skipped: that number belongs to "Eyes Front", a build on the laptop that is not public yet.

## 0.34.0 The Break-In, with 0.32.2 and 0.33.0 (live 29 Dec 2026, Jacob: "check that all of the pending versions of the apps are pushed live")
A hard pass over the four newest stages. Jacob: "Zombies appear out of thin air, not natural... there should be a horde outside, and then when the sequence starts they break through the glass and start flooding in."
- **Reception at Mercy General:** a crowd stands outside from the start of the level, hammering on five panes; you see them down the ward before you get there. The glass cracks where it is hit (your rounds crack it too), the middle pane goes first and the rest follow over eight seconds, and whoever was behind each one climbs in over the sill. `glass.js` cuts a pane into its shards while loading and flies them in the shader: one draw a pane.
- **Nobody fades in:** a way in you can see into is now only the direction. The game finds the nearest spot by it that you can't see (round a door frame, behind a curtain) and they walk in from there (`offstage` in `game.js`). It covers every story level.
- **Already there:** `stop.stay` puts bodies in place while you can't see the spot: the crowd, both Screamers, the Surgeon with his back to you at the table, the Motorman and his lantern. The Leading Man and the Marauder walk in from the side.
- **Stairs:** theatre and garage zombies come out of the dark doorway behind the landing; they used to be put down on it. In the subway they started inside the wall at the top and were shoved out of it: the side walls now stop at the landing and they walk in round the corner from the street.
- **Rosie's back fence:** the three who push it over stand behind it from before you arrive. The Marauder on Hollis Street walks in from the side.
- **Fixed: a fight that never ended.** The path grid did not see the shut lift doors at Mercy General, so zombies could wait inside the lift corridor for good. The doors block it now, and in every level one that gets no nearer for 15 seconds is brought round another way.
- **The Junction:** two work lights on the wall, so you see the tunnel mouth the crowd pours out of.
- **Dressing** from the asset library: waiting chairs, desks, a vending machine, exit signs, body bags and papers in the hospital; pipework, crates and drums in the tunnel; mirrors, armchairs and barricades at the Orpheum; covered cars, sprinkler pipes and tyres in the garage, and an aid post on its roof.
- **Tests:** `again.mjs` checks that Reception comes back whole after a restart; `faults.mjs` and `zscan.mjs` can run on the processor (SOFT=1). `tools/qa/pops.mjs` plays a stage and lists every zombie that appears, moves or vanishes in plain view; `film.mjs` photographs every fight; `peek.mjs` prints what is going on inside one.

## 0.33.0 (Dec 26, 2026) Townsfolk (Test Page)
Fourteen new street zombies, made from Microsoft Rocketbox people (MIT). Jacob approved the look of the first six from close-ups on Dec 26 ("Yes, love them. DO more").
- **Who:** nurse, doctor, orderly, paramedic, firefighter, builder, clerk, guard, chef, trucker, local, teacher, jogger, gymgoer. Each level uses the ones who belong there, beside the old three (`CASTS` in `actors.js`). Only that level's people keep pictures on the graphics card.
- **How they are made:** `tools/rocketbox/build.py` (Blender: slack jaw, clouded eyes, dead skin, bites, blood, clawed hands, Mixamo bones), `clips.mjs` (moves), `shrink.mjs` (350 to 640 KB each, 120 to 170 KB on Low Graphics).
- **Moves:** the idle is a real actor tracked from video (CC BY, credited); the rest is Mixamo, fitted to each skeleton.
- **Fixed on the way:** Rocketbox hair is modelled twice in the same place and flickered, so the inner layer is gone; cloth has its own matte finish.
- **Specks on the new hair:** three.js drops a material's `defines` when it is copied, so the carved-relief effect ran on hair, which has no relief map. `cast.js` sets `NO_RELIEF` again on the copy.
- **Phones** get three of the new walkers and the jogger, to stay inside their memory.
- **Speed,** six in view at Mercy General, 1080p, frame finished on the card: 5.12 ms with the new people, 5.07 with the old (target 10).
- **Tests:** `tools/qa/people.mjs` (line-ups, close-ups, a real fight, speed) and `tools/qa/boot.mjs` (does the game load; needs no graphics card).

## 0.32.2 (Dec 25, 2026) Final Polish (Test Page)
A full pass: the whole campaign played from Level 1 to the ending in one run, with pictures of every fight and walk.
- **Score:** a continue halved the whole run's score, so a level could end below zero. It halves what this level earned. An S rank needs a run without a continue.
- **The pistol** took the lamp light at the middle of the map and looked bronze in Levels 2 to 6. It has its own fixed light now.
- **Mercy General:** a curtain stood in front of the whole second laundry fight (moved aside); the first lift ride is shorter, with a light that runs down the door glass; the ambulance and the fire extinguishers read in English.
- **Dawn:** the wedge under the wagon is real bricks (was a flat red block); new menu picture with the real skyline.
- **The back alley:** the gap in the south wall showed bare sky down to the ground; the far side of the street stands there now.
- **Close shots:** the puff off a wall shrinks inside 3.5 m.
- **Speed, every fight in all seven levels** (100 fps pace, 1080p, RTX 4060 Laptop, frame finished on the card): the middle frame is 4.3 to 8.6 ms, target 10. The slowest 5% pass 10 ms in 7 of 65 fights, 14.2 ms at worst (The Marquee).

## 0.32.1 Live (Dec 25, 2026)
Jacob: "go live on 32.1". Levels 5 to 7 (Mercy General, The Orpheum, Dawn), the story and the ending, the real skyline, and every fix below are in the public game.

## 0.32.1 (Dec 25, 2026) Last Breath (Test Page)
Faults from the second code review, each reproduced in a test before it was fixed.
- **A win on your last breath counts:** dying just as the last zombie fell left Levels 1 to 4 and Horde Night empty and unable to finish. The win now waits for the continue.
- **A lost connection:** the garage skyline and the theatre posters are optional now (three tries, then the level opens without them). Any other failed load tries again by itself, then asks; Esc goes back to the title.
- **Clicks while a level loads** did nothing you could see but started another level, or play before the level was ready with bodies left standing in it. They are ignored.
- **The hitch at the first fight** was the HUD, not the 3D scene: the first spent round turned grey through a browser filter that was built on the first shot. It is a plain grey picture now, and the HUD is painted under the loading card.
- **A lost zombie** comes back through its way in (over the ledge, up out of the seat) or fades in, instead of appearing upright.

## 0.32.0 (Dec 25, 2026) Skyline (Test Page)
- **The garage skyline is real buildings now** (assets/dawn/skyline.glb, built by tools/blender/skyline.py from the scanned models in assets/city-real): nine kinds of block on a street grid, one draw call a kind, instead of plain boxes. Windows are lit at night and go out as the sun comes up. Low roofs stand where the sun rises and under the helicopter's way in.
- **No first-use stops:** the pistol, its muzzle flash, one of every pickup and one of every effect (blood, sparks, chips, bullet holes) are drawn once behind the loading card. The pistol used to be built twice, the second time on the first frame of play (0.35 s). Frames over 15 ms in the first 15 s, 1080p: Mercy General 4 to 0, The Orpheum 8 to 0, Dawn 17 to 1.
- **Level 1 measured at a 100 fps pace** (first stop, 1080p, RTX 4060 Laptop, whole frame finished on the card): middle 7.2 ms, slowest 1% over 9.8 ms. Picture quality unchanged.

## 0.31.0 (Dec 25, 2026) First Light (Test Page; the level is called Dawn, a working name)
- **Level 7, the parking garage** (beta/src/dawn.js, models by tools/dawn.mjs): The Barrier, The Ramp, Open Sides, The Roof, The Way Out. Car alarms draw them off, a parked car rolls down the ramp, riot officers wear helmets and vests, bodies heap up against the wall, and the sun comes up over the last fight.

## 0.30.0 (Dec 25, 2026) The Orpheum (Test Page, Working Name)
- **Level 6, the picture palace** (beta/src/theatre.js, models by tools/theatre.mjs): The Marquee, The Lobby, The Balcony, The Screening, The Last Reel.
- **The story thread** (beta/src/story.js): spray paint on the walls, one radio line a level, an arrival shot, and a slow look at each boss as it comes in.

## 0.29.0 (Dec 24, 2026) Mercy General (Test Page, Working Name)
Stage 5 of docs/next-four-stages.md, first playable version (beta/src/hospital.js, models by tools/hospital.mjs).
- **Five stops:** The Laundry, The Ward, Reception, The Lift, The Operating Theatre.
- **Curtain fight:** they stand behind lit curtains and come out between the beds. Rounds go through the cloth.
- **The Screamer:** keeps back, and after two seconds in view takes a breath under a closing ring. Left alone it calls four more. A hit stops the breath.
- **The lift:** the doors shut and open on four floors: an empty corridor, a full one, a fire, then the horde.
- **The Surgeon:** throws a wheelchair you can shoot out of the air. The round lamp comes down once, for a fifth of his health.
- **Shared set tools** (beta/src/setkit.js) for the indoor stages that follow.
- **Hollis Street:** the first Checkpoint fight steps 12 m in (was 9).

## 0.28.1 (Dec 24, 2026) Softer Nights (Test Page)
The studio's shared lighting (lib/jss-light.js), from the lighting test page Jacob liked: the halo on the street lamps fades out instead of ending in glare, and the moon's shadow moves in whole shadow pixels, so its edges no longer crawl. Test page only.

## 0.28.2 Last Breath (live game)
- Dying just as the last zombie falls no longer leaves Levels 1 to 4 or Horde Night unable to finish: the win waits for the continue.
- Bodies lying on the floor no longer get up by themselves after 99 seconds.

## 0.28.0 Live (Dec 24, 2026)
Jacob's yes. Everything on the test page up to 0.28.0 is on the live game now: the new Hollis Street, the harder Normal, the auto shotgun and .50 cal, the new bullet impacts, the shared finish on PC, and Level 4, The Flooded Line. three.js r187 throughout.

## 0.28.0 (Dec 24, 2026) The Flooded Line (Test Page, Working Name)
Stage 4 of docs/next-four-stages.md, first playable version (beta/src/tunnel.js, models by tools/tunnel.mjs).
- **Five stops:** The Tunnel Mouth, The Pump Room, The Dead Train, The Junction, The Shaft.
- **The drowned** (way in: 'drown'): the body lies on the floor under the water, rings show for about a second, then it stands up. It can be shot at any point.
- **Flare box:** a round in it lights four red flares for 15 seconds.
- **The runaway train** comes through the junction 13 seconds into the horde and takes whoever is on its track. The horde keeps coming until it does.
- **The Motorman:** the transit officer at 2.9 m, on the Marauder's fight, with a lantern as the weak point. He puts out two of the room's lamps at each phase.
- **Water:** its own shader; every lamp is drawn across it as a broken streak.
- **Hollis Street:** the first Checkpoint fight steps 9 m in (was 6.5).
- Still to come: the Motorman's own model and coat, a work train in place of the subway cars, roof climbers on the dead train.

## 0.27.0 (Dec 24, 2026) Close Quarters (Test Page, Working Name)
Jacob's playtest: the station stairs, the train, targets closer, Normal harder.
- **Station stairs:** the wall over each opening is gone (it hid everybody from the waist up), the EXIT signs hang under the ceiling, feet land on the treads, they walk in from the street instead of fading in, and bodies and pieces lie along the slope.
- **The train:** no poles in the doorways; they walk up the aisle, turn at the door and come straight out. One shot at the door falls clear onto the platform. Climbers go over the roof, not through it.
- **Closer:** each fight has its own few steps in (`step` in levels.js, 1 to 7 m), a slightly tighter lens, and they hurry from 6 m out (was 9).
- **Normal:** walkers and runners have 55% more health and move 12% faster, one more body in each fight, up to three swing at once (was two), shorter warnings, and a hit holds them up for less time. Easy keeps its old numbers.
- **Fewer bodies blown apart:** a limb comes off on the third hit to it (was three times in five on the first), and only the heavy guns up close can take one in two (any second body shot did). Headshots still take the head.
- **Props:** the street light through the parked wagon is gone and the wagon stands at the kerb. Twenty other props that cut into walls, cars or each other in Hollis Street and the diner have been moved or taken out (`ov` check on the shapes that stop bullets). In the garage a car and a post no longer stand in front of the second fight.
- **Bullet impacts:** new layered takes from recordings (`tools/impacts.py`) for bodies, heads, wood, metal and stone. Fences sounded like stone, heads like bodies, and six in ten rounds into the ground made no sound. Each hit now lands just after the shot.

## 0.26.1 (Dec 24, 2026) Shared Look (Test Page, Working Name)
- **The studio's shared finish** (lib/jss-look.js, as in Steel Badge), PC High only: contact shadows, uneven shine and grime, sharpening, a little grain. Colours, smoke and glows are unchanged. ?look=0 draws the old way.
- **Held guns indoors** are lit from the side that faces you.

## 0.26.0 (Dec 24, 2026) Break Through (Test Page, Working Name)
Claude's twelve marks on Hollis Street Review 7.
- **The Fences:** the yard fence is three runs now. The boards shake, the middle run bursts and they come through the hole, with a barrel fire behind it.
- **Fences** shake where somebody climbs or leans, and in the wait before the first one comes over (The Yard, The Back Door).
- **The kitchen:** brushed steel units, a splashback, stock on the counters; zombies also climb in through the serving hatch.
- **Dining room:** lights on the walls outside, so whoever is at the window shows as a shape.
- **Dead End:** the stop is 3 m closer to the corner they come round.
- **Labels:** one headshot label that counts up; in the boss fight gun names sit by the ammo; a dark fade behind the score.
- **Smoke** fades in about a second once a stop is won.
- **Held guns:** the .50 cal and its ammo box sit lower; more light on the gun in the station and the diner.

## 0.25.0 (Dec 24, 2026) Over The Top (Test Page, Working Name)
Step 1 of Jacob's Horde Mode plan.
- **Grenades:** a shot above the screen throws one, where they stand thickest in view (it used to land 9 m straight ahead). With a mouse or a light gun they no longer go off by themselves. Touch: tap the grenade; touch and controller keep the automatic throw.
- **Reload:** a shot off either side, a corner or the bottom.
- **Heavy gun pickups** use the held guns' own models.
- **The auto shotgun** is a Saiga-12: 20 shells (was 36) at 9 x 40 (was 9 x 24), each pellet goes through one body into the next, a harder kick, the bolt runs on every shell, and its own recorded blast.
- **The .50 cal** is a new M2 Browning in one steel from end to end, with a brass belt and an ammo box; the belt jumps on every round. It has a recorded .50 calibre shot in place of a slowed rifle.
- Menu pages show the street behind them instead of near black
- **Loading** shows a bar with real progress: files, then the street, then the guns. The card between levels has one too.
- **Settings** has Sound and Music volume, in quarters down to Off.
- **Small text** is set in Zilla Slab; Cinzel stays for titles and buttons.

## 0.24.1 (Dec 24, 2026) Clear Shots (Test Page, Working Name)
Jacob's notes on 0.24.0.
- **Vehicles and props stop a round only where the model is.** Each one used to be a solid block as tall as its highest point, so the air over a hood, the windows and half a metre over the bus stopped rounds. Now they are measured from their own models (beta/src/shape.js, 5 cm steps): rounds go over hoods, under the chassis and through glass. Zombies still walk round the plain box.
- Two invisible blocks at the ends of the bus, there to keep zombies from squeezing past, no longer stop rounds.
- **Hollis St Station:** an invisible floor over the tracks stopped rounds at zombies still climbing out. Gone. The turnstiles, the ticket booth, the benches and the bins are measured too.
- **The .44 Magnum** is held lower and turns about its grip so the barrel points at the cursor, as the heavy guns do.

## 0.24.0 (Dec 24, 2026) Heavier Hand (Test Page, Working Name)
Jacob's notes on 0.23.3.
- **.44 Magnum** in place of the Service Pistol, with no hand holding it, as in Steel Badge ("Desert Eagle" by ELIZION, CC BY 4.0; tools/gun44.mjs). The slide runs back on every shot and stays back on an empty magazine, the magazine changes, the kick is a spring. 50 damage (was 36), a little slower to fire. The recorded Desert Eagle shot has a second, slower take under it.
- **The burning bus** burns inside, out of its windows on both sides and through the roof, under a black smoke column lit from below. The burning end is sooted. The small fires used to hang in the air beside a clean bus.
- **The shared effects** (lib/jss-fx.js, now 0.4.2) are on for everybody. ?fx=0 shows the old pictures.
- **Empty targets.** A crawler's ring was drawn at standing height, a metre over its body. Rings now follow the chest. The red circles on the road (the Marauder's throw and charge, every swipe) are gone.
- **The Marauder:** a hit on his ring always breaks his attack (for 2.5 s after one it did nothing), his spot is a little bigger and he winds up a quarter longer.
- **Crawlers** are hit on every part of the body you can see, and stop where the camera can see them. The aim assist finds them. One of the horde with a leg gone no longer gets up and walks.
- **Posts** and flood light stands never stop a round that has a zombie behind them.
- **Over the bus:** the roof is 2.48 m high and they crawled at 2.9. They now crawl on it.
- **The Horde:** the stop is 13 m from the corners they come round (was 24), 130 come (was 60), up to 46 at once. The Marauder's stop moved with it.

## 0.23.3 (Dec 24, 2026) Lighter Nights (Test Page, Working Name)
Speed only. Seeded frames against 0.23.2: identical in the diner and the station, 0.002% of pixels or less in Horde Night, up to 0.24% on Hollis Street (the edges of the lighter flood lamp).
- **Lights:** a lamp out of reach or switched off is skipped, spot by spot. Rough or unlit surfaces no longer work out 24 street-lamp highlights and throw the answer away. One frozen frame drawn both ways in turn at 1080p: 1.7 ms saved in Horde Night, 0.7 ms beside the burning bus.
- Levels that are put away no longer have their parts checked for movement on every draw (0.4 ms beside the bus, measured by switching all such checks off).
- Lighter flood lamp (65,000 to 19,500 triangles) and generator (26,400 to 17,600).
- **In play** at 1080p, 0.23.2 and 0.23.3 in alternating short blocks, counting only frames when the laptop itself was running freely (a fixed sum timed beside each frame), median / worst 5%: Horde Night 10.1 / 13.3 to 7.8 / 10.2 ms, the burning bus 7.6 / 9.1 to 6.8 / 8.9 ms. All frames: Horde Night 10.2 / 14.6 to 9.5 / 15.5 (the laptop was busier during its 0.23.3 blocks), the bus 7.7 / 11.0 to 6.9 / 9.1. The card's own timer, median: 5.4 to 3.3 and 3.7 to 3.3 ms. These replace earlier figures taken while other work was filling the laptop's processor.

## 0.23.2 (Dec 24, 2026) Smoother Fights (Test Page, Working Name)
Speed, plus one picture fix. Until a car blows up, the same seeded moments drawn by 0.23.1 and 0.23.2: no difference in quiet scenes in all four modes, 0.04% of pixels or less in a Horde Night fight.
- **Fixed:** on Hollis Street a car that blew up stayed whole, with its wreck laid over it, sunk in the road (vans) or 24 m away (wagons). It now burns out where it stood. The misplaced wrecks were in Horde Night too.
- **Stalls fixed:** a street light going out held one frame for 30 ms or more (now about 2 ms a frame over 27 frames); a car blowing up 30 to 50 ms (now about 4, the wreck is built while the fuse burns); the first shot into the road about 60 ms (now done while loading).
- **Pathfinding:** ran every eighth frame even when nothing had moved, and its queue ran off its own end. Now only when you cross a metre of ground or something in the way changes.
- **Draws:** Horde Night about 425 to 250 a frame with shadows and the burning bus about 300 to 250 (measured before the car fix, which adds a few back on Hollis Street). Loose body parts share draws, shop signs take two draws instead of six, empty effect layers are skipped.
- **Measured** at 1080p, median / worst 5% / max: bus 8.6 to 8.8 / 10.2 to 10.6 / 16 to 21 ms before, 8.5 / 10.1 to 10.4 / 14 to 31 ms after, car fix included (the 31 was one frame in one run, cause not traced). About level on typical frames; the gain is the stalls. Horde Night still misses 10 ms: 10.5 / 15 to 17 / 19 to 21 ms after. Before was 9.1 to 11.8 / 11.7 to 17.6 / 16 to 42 ms; the runs vary too much to claim a gain there beyond the stalls, and several were cut short by heat.
- Tried and dropped: drawing near things first (no gain here). Shadows were already redrawn every other frame.
- ?fx=1 only: brighter bullet dust.

## 0.23.1 With ?fx=1 (Dec 24, 2026) Shared Effects Trial (Test Page Only)
Off unless the address ends in ?fx=1: without it nothing extra loads and 0.23.1 plays as it did.
- The studio's shared effects (lib/jss-fx.js 0.3.0, pictures in assets/fxs/) take over blasts, car and barrel fires, the burning bus, smoke, steam, gun smoke and bullet dust. Blood, water and hit stars stay ours.
- **Cost** at 1080p on the RTX 4060, four car blasts and four grenades in under nine seconds. Drawing the effects, worst 5%: 1.7 ms beside the bus (ours 1.6), 1.7 ms in Horde Night (ours 2.1).
- **Whole frame** in the same test, paced at 60 fps, median / worst 5%: bus 8.7 to 9.2 / 12.3 to 12.7 ms (ours 8.9 to 9.2 / 12.2 to 12.8); Horde Night 9.7 / 16.4 ms (ours 10.9 / 18.4). Both miss 10 ms in the worst 5% with or without the shared effects.

## 0.23.1 (Dec 24, 2026) Eyes Front (Test Page, Working Name)
Found in the first take of the Review 6 clips.
- **Camera.** It turned to face anyone close by, even someone behind a wall, so the yard fight opened on a brick front and the boss fight on the side of a van. It now ignores anyone it could not see, and one you walked past on the way in is cleared when the fight starts.
- **The Marauder** could end a charge 3.6 m away with his weak spot over the top of the screen and stay there for good. He goes back to where he came in, steps over low barriers, and his helpers come out of the two far side streets. Six test fights: 27 to 43 s, 17 s with perfect aim.
- **The Checkpoint** starts sooner: its ways in are nearer.

## 0.23.0 (Dec 23, 2026) Round The Bus (Test Page, Working Name)
Jacob: "the boss died in 2 seconds, maybe we remove the minigun", "replace the postal model with one like we use in steel badge", "we also made changes to the steel badge impacts, lets add that here", and "there is something off about how we are making our stages. I can't put my finger on it".
- **What was off.** Every fight was seen by one camera: same height, same tilt, same lens, standing still. The first street was a 96 m open crossroads built for a top-down game, average brightness 42 of 255 with 45% of the screen near black (the station is about 90, a Virtua Cop 2 frame 85).
- **Shots.** Every beat in all three levels now has its own shot: eye height, tilt, lens, a slow push in, and a coloured light behind the dead (levels.js cam and back).
- **Level 1 is a new set** (src/hollis.js): a city bus across the street, the garage, the yard, a tight alley, the checkpoint that did not hold, and side streets that pour from both corners. Lamps on the light map can have their own colour. The old street stays as Horde Night's ground.
- **Set ways in** ("zombies spawn everywhere"). The game used to pick random hidden spots around you for each zombie. Every story fight now names its doorways, windows, corners, fence tops or track edge; they come in groups of 2 to 4, one way at a time, with a moan from that side first, and nobody gets up out of the road in the middle of a fight.
- **Minigun gone.** Its crates hold the .50 cal or the shotgun.
- **The Marauder.** 4,600 health (was 2,800). The .50 cal killed him as fast as the minigun did, and one grenade took a fifth of him: heavy guns and grenades now do far less to him, no hit can skip one of his three phases, and he shrugs off most damage while he roars.
- **Impacts.** Steel Badge's hit star, white-hot sparks and red flecks, the light a hit throws on the body, and its needle burst on the boss.
- **Post van.** Steel Badge's Sprinter.
- **Light.** The diner's back alley, the yards and Horde Night's crossroads are brighter, with two more wall lamps in the alley. The station's glazed tiles no longer throw your torch back as a ball of light.
- **Horde Night** is seen from higher up through a longer lens, so the crowd fills the picture.
- **Checked** (RTX 4060, 1080p, whole levels, step + draw + GPU finish): Level 1 6.3 ms median / 9.1 ms 90th percentile, the diner 4.7 / 6.0, the station 6.1 / 8.2. Phone tier peaks at 206 MB of graphics memory. The Marauder lasts 35 to 46 s against a steady hand with the .50 cal, 20 s against a perfect one.
- **Screen.** Kill points no longer pop up over the action, "Headshot" shows at most every 0.7 s, and a stop's name sits low and small.

## 0.22.0 (Dec 23, 2026) Meltdown (Test Page, Working Name)
Jacob: "speed next", and the notes on Review 4.
- **Speed.** Still pieces that share a surface are joined into shared draws; anything shot, moved or burnt steps out of the join and back. 1080p on the RTX 4060, measured with nothing else on the card: Hollis Street 8.6 ms at the first stop and 9.2 ms median over a whole run (90th percentile 12.9), the diner 6.3 ms, the station 5.2 ms. The first stop was about 15.6 ms before, but another game's test may have shared the card for that older figure.
- **The dead.** A big chest hit takes everything above the legs, in pieces, and the legs fold at once. Limp falls skip the stagger the death clips open with. Bodies melt into the ground (3 to 5 s after they die) instead of blinking out.
- **Ways in.** They crawl through the diner windows and the kitchen hatch, haul themselves up off the tracks, and cross the train roof. One body to a door or a place at a time. A hit no longer breaks a fence jump halfway.
- **Fences** break: rounds leave splintered holes, boards snap and fly.
- **Dead End.** The open side is walled in, with two footbridges, cables, pipes, washing, bins and crates.
- **Train.** Bigger, against the platform, floor level with it, windows you can see into, a clean number plate.
- **Fixed on the way.** A burst head on the cop took the whole chest and painted the legs red: each part of that model is packed to its own scale, and wounds are now measured on one. Two station drums were smeared by the move that put them against the wall.

## 0.21.1 (Dec 23, 2026) Clear View (Test Page)
Found in the Review 4 clips. A shot-down lamp post never falls across what you look at from a stop. The Marauder's name and health bar moved to the bottom of the screen, off its head. The plain green drums are scanned steel bins. The diner kitchen has steel counters. A second lamp lights the corner the dead-end horde comes round, and they start closer to it.

## 0.21.0 (Dec 23, 2026) Flesh And Steel (Test Page, Working Name)
Jacob's 26 notes on Review 3, and "polish up the environments and npcs to have them all match in quality and shading and move smoothly".
- **Shading.** The baked street-light map knew how bright a spot was, not where the light came from, so everything took flat light. A second map (built at load, 256 px) holds the way to the light and how closed in the ground is. One block of shader gives every surface a lit and a shaded side, a highlight, dark corners and surface relief from its own picture, on every device.
- **Buildings.** The Downtown kit's wall pieces carry their own offset, which the game dropped: every wall stood 1.5 m deep in the pavement, and the far buildings on PC were half sunk. Shopfronts are now full height. The corner shops use the same kit. Phones get the kit's three room pictures (14 KB) in place of blank panels.
- **The dead.** Each zombie gets a copy of its material and the copy dropped the shader hooks, so walking zombies never wore the look the crowd had. Fixed. Three of the four had colourless grey skin: they now have flesh, bruising and blood, placed by body part. Light from your side reaches them, so nobody is a black shape with a lamp behind.
- **Movement.** Climb and landing clips at the yard fences; a zombie shot on the fence falls clear of it. On the station stairs they run straight down. Feet follow the ground height on the street, kerbs included.
- **Places.** Yard fences 6 m further back. No fence at the dead end; the horde comes round the dark corner. The Open Doors is a train horde. The Service Passage spawns only from the corridor and the tunnel. The two barriers there stand along the walls.
- **Details.** Turnstiles, stainless train with glass (about 250 draws down to one per material), posters, menu board, shelves, kitchen hood, litter, broken window frames.
- **Fairness.** Walls over doorways stop rounds. Nothing enters nearer than 8.5 m. A torso takes at most two open wounds.

## 0.20.1 (Dec 23, 2026) The Marauder Keeps Its Distance (Test Page)
Found in the stage review clips. 0.20.0 asked for an entrance farther out than the map goes, so the Marauder landed on the player and hit from behind. It now enters 10 to 16 m down the street, in view, and the view turns to it when it leaves the picture. Its charge used to run right through you: it now stops at arm's length, hits, and backs off. It starts no attack while you can't see it.

## 0.20.0 (Dec 23, 2026) Out Of The Dark (Test Page, Working Name)
Jacob: "it needs to feel like a naturally building swarm of zombies, coming out of areas and from around corners from the darkness", and an asset pass on vehicles, lamp posts and explosives.
- **Where they come from.** A zombie starts only outside the picture, wholly behind something tall and wide, or far off in the dark, on a route that brings it into view within a few steps. Two to five in a row use the same corner. At the station they walk out through the carriage doors. When you have to turn for a fight, the front of the wave is already walking. Counted on the simulated phone: made in plain view, The Block 57 before and none to three now, Rosie's 14 and none, the station none (bodies lying on the road before the level fades in are not counted).
- **It builds.** Two or three at first, one more about every two seconds, up to eight (six on phones), in runs with a short breath between. Still only two swing at once.
- **No unseen hits.** An attack breaks off when its zombie leaves the picture. Nobody is slid or moved in sight; a stuck one tries another way round.
- **Solid things.** Drums, bins, stools and rubbish bags have collision, and paths keep clear of corners.
- **Vehicles.** Six new cars and trucks, a city bus and a post van with clear glass, cabins, plates and trim. The box truck stands in for the ambulance, whose model has missing panels. Burnt wrecks are char, rust and ash.
- **Explosives** are the Poly Haven explosive drum. **Street lights** have a galvanised steel and concrete surface.
- **Phone memory.** The level you leave gives its models and pictures back, and a phone loads each level from the score card before it. Peak graphics memory 302 MB before, 216 MB now.

## 0.19.1 (Dec 23, 2026) Quieter Rain (Test Page)
Jacob: "The rain is too loud". The rain bed is at about a quarter of its old level (0.5 to 0.13, 12 dB down). Thunder is unchanged.

## 0.19.0 (Dec 23, 2026) On Foot (Test Page, Working Name)
Jacob: "review some of the gameplay for issues, and review how the rail path moves and the character interacts with the environment". Measured frame by frame on all three levels, before and after, in a simulated phone.
- **Turning.** The view slid a point from the old target to the new one; when the new one was behind you it passed through the camera: a one-frame spin (up to 10,600 degrees a second) and a look 19 to 36 degrees down. It is now a heading with a top speed of about 200 degrees a second.
- **Walking.** Corners without a stop are curves (worst kink 53 degrees, now 6). You look 4 m ahead, turn before you walk, and face the fight as you arrive.
- **Walk zombies.** On walks over 9 m one or two bodies get up ahead of you. You slow down and stop until they are down (20 s at most).
- **Kicked props.** Light things on your line fly ahead when you walk into them (`stepAlive`).
- **Less dead time.** Off-screen entrances are within about 55 degrees of the view (was 72), and when nobody is on screen you turn to the nearest zombie. Bot runs: The Block 98 s to 72 to 77 s, Rosie's 163 s to 74 s, the station 79 s to 57 to 69 s (one or two runs each; the bot also aims better now, so not all of it is the game).
- **Board fences** let rounds through, and a crawler out of sight for 2.5 s bleeds out. A crawler behind the alley fence could hold a wave for over 20 s.
- A zombie standing on something close to you makes the view tilt up, so its head stays on screen.
- Still missing: footsteps (no suitable recording in the library).

## 0.18.1 (Dec 23, 2026) Quieter Rain (Live)
The quieter rain from 0.19.1 on its own. The rest of 0.19 waits on the test page.

## 0.18.0 (Dec 23, 2026) New Menus And HUD (Live)
Design pass on every screen. Same logo lettering, palette and Cinzel type. 0.16.0, 0.17.0 and 0.18.0 went live together on Dec 23, 2026.
- **Title.** The dripping logo is one finished picture (`beta/ui/hollis-street.webp`). Every level and Survival is a picture you shoot; Easy and Normal are both visible.
- **HUD.** Rounds, lives as drops of blood, grenades as a count. It scales with the screen, and clears off when a menu is open.
- **Continue.** One big number, and a shot anywhere carries on.
- **Results.** Rank first, then the figures in two columns.
- How To Play, Settings, What's New and Credits each have their own screen, over the title and over the pause screen.
- Arrow keys, Enter and Esc work in every menu (`jss-menu.js`).
- A Pause button on phones and iPads, where there was no way to pause.

## 0.17.0 (Dec 22, 2026) The Living Street (Live)
Jacob: "full and dynamic environments with assets and matching designs". First part, Level 1.
- **The street closes in.** Three brick corner blocks (the Downtown kit we already use) stand where there were open lots.
- **Weather.** Rain, rings on the wet road, blown paper, steam from the drains and far lightning, with recorded rain and thunder. All moved on the graphics card (`alive.js`).
- **Loose things react.** Cones, drums, bins, boxes and rubbish bags jump, tumble and settle when shot; blasts throw them, and zombies knock the light ones aside.
- **Phone version.** 420 raindrops instead of 2,200, no road rings, half the loose things, no extra textures; 15 to 20% more triangles in most views.
- Tested on PC at 1920x1200: 9.2 ms of processor time a frame (median) at Level 1 and 7.1 ms in Horde Night, longest stall 0.17 s. The 6 ms target is still open.
- Still to come: set entrances (windows, doors, cars), swinging signs and flickering neon, and the other levels.

## 0.16.0 (Dec 22, 2026) Gore And Reactions (Live)
Jacob: "Let's push this towards a modern House of the Dead shooter. More reaction animations from hit enemies? Blow off heads on head shot?" Studied from The House of the Dead 2 Remake (2025), the House of the Dead Remake and Scarlet Dawn; measurements and links are in DESIGN.md.
- **Heads burst.** A headshot kill splits the head into skull caps, face, jaw and back, cut from the zombie's own model, or takes only the top off. Now and then the body staggers on for a moment without it.
- **Arms and legs come off.** A lost arm spins the zombie round. A lost leg drops it, and it crawls at you.
- **Real wounds.** Every round leaves a ragged hole in the body where it landed, with wet flesh inside.
- **New blood.** Dark liquid thrown across the screen in sheets that tear into ropes, with a spray of drops round it. It moves entirely on the graphics card, in two draws.
- **Reactions by body part.** 16 new motion-captured clips (Mixamo, retargeted by `tools/retarget/zombies.mjs`): stagger, spin, fold, stumble and seven ways to die.
- **Bigger and closer.** Zombies stop 2.9 m away (runners 3.4 m), side by side, and the view is tighter, so one fills about 75% of the screen height.
- **Full-quality zombies on PC.** The four street zombies were still the iPad models (3,200 triangles, 512 px). PC now uses the full ones: about 12,500 triangles, 1024 px textures and surface detail. Low Graphics keeps the light ones.
- **Nobody gets stuck behind a parked car.** A zombie that makes no headway goes round by the open street.
- **The gun torch eases down up close**, so a near zombie keeps its colour.
- **Works on phones.** Low Graphics keeps the light models with fewer drops and pieces; the burst heads, lost limbs, wounds and reactions are all there.
- **No freeze on the first burst head.** Loose pieces are sent to the graphics card while loading.
- Officers, workers, runners and cops have all of this. Horde zombies swap to a full body for a headshot; the boss keeps simple hits.

## 0.15.2 (Dec 22, 2026) Steady Hands (Live)
Jacob: "poor framerate, broken controls".
- **One hand on the crosshair.** With Steam running, its desktop layout sends an Xbox controller out twice: as a controller, and as a mouse and keyboard. One trigger pull fired two shots, the crosshair jumped between two places, and Start could pause and unpause at once. The mouse is ignored while a stick is tilted, a press seen both ways counts once, and a mouse that really moves takes over.
- **A stuck or drifting controller can't take the aim.** A stick or button that is already off rest when a pad appears counts only after it has moved. Stick dead zone 15% to 18%.
- **Menus keep their place.** `jss-pad.js` dropped its menu position on every key press, so with Steam's echo the D-pad could get stuck near the top of a menu. Changed in this game's copy; the studio master and the other games still have it.
- **Nothing is built mid-fight.** Rosie's and the station were unpacked and built during the first seconds of play. They now wait for a menu, a results card or the loading card (`HOLD` in core.js).
- **Everything is drawn once behind the loading screen** (`warmDraw`, `warmHud`), so textures, models and overlays no longer go to the graphics card the first time they come into view. PC only for the models, to spare phone memory.
- **Zombie shaders are built for each level's own lights** (`rewarm` in actors.js). Rosie's and the station have fewer lights than the street, and the waiting zombies weren't in the scene while those shaders were built, so the first one to walk in froze the picture.
- **Burnt car shaders are built while loading** (`warmWrecks` in world.js). The first car to blow up froze the game for about half a second.
- **Cheaper frames.** See-through two-sided materials are drawn in one pass (three.js re-checked their shader twice per object), and the lock-on ring is scaled, not laid out again every frame.
- A PC that averages under 50 fps may now lower its draw resolution, to 75% at most. It was fixed at full size.
Measured on the RTX laptop at 1920x1200, bot play, tests held to 60 fps. Time lost to stalls over 50 ms: Horde Night 0.64 s to 0.11 s in 24 s (from partway through this work); Level 1 at 0.24 s in 40 s; Rosie's one stall of 0.11 s in 24 s; the station one of 0.10 s in 12 s. No shader is built mid-play in any of them, and blowing up all eight kinds of car costs 10 ms at worst. Controls: 18 checks pass with a simulated controller echoed as mouse and keys; not tried with a real controller and Steam.

## 0.15.1 (Dec 22, 2026) Faster Loading (Live)
Jacob: "Fix the loading". Measured on the RTX laptop with a cold browser and local files: about 43 s to a title that responds, now about 12 s. Downloads were about 5 s of it; the rest was shaders built one after another.
- **The title no longer hides the torch.** Hiding a light changes the light count, so all of the street's shaders were rebuilt on the first title frame (14 s, frozen) and would have been again on a first death. The torch now dims to zero.
- **The street's reflection probe ships as a file** (`assets/street/probe.bin`, 0.85 MB, from `tools/bake-probe.mjs`). Capturing it at load built every shader a second time (17 s). Bake it again after changing the street's props, lamps or sky; `?probe=live` captures it as before. Same look: the difference is within run-to-run noise at 1920x1080. The lamp glows in a live capture grew with the window, so the reflections used to change with window size; now they don't.
- **Shaders build side by side** (`buildShaders` in core.js), and entering Rosie's or the station for the first time does it behind the loading card.
- **Less to download first:** the Major Invasion jet and drop ship are gone, the music waits for the title, and `tools/stamp.mjs` lists every module so they are fetched together. The tool now stamps the test page too.

## 0.15.0 (Dec 22, 2026) Quick Draw (Live, Working Name)
Jacob: "what have we done here? poorly placed assets? low framerate?" and "This game needs to play like the others." 0.14.0 brought over the others' effects but kept Hollis's own loop, a held trigger into a swarm. This changes the loop to Steel Badge's and Dead Man's Hand's.
- **One shot per pull.** A service pistol replaces the rifle: 8 rounds, 0.55 s reload (off the screen, or when it runs dry), head 1 shot, body 2. It is Steel Badge's hands-and-pistol model. Crate guns still hold to fire. In a horde, a new crate lands when a heavy gun runs dry.
- **Staged zombies.** They come in groups of three or four; the next group comes when one is left. Each takes a mark 3.6 to 6.4 m out, winds up under a closing ring (1.45 s, runners 1.25 s), then lunges. Any hit breaks the wind-up. At most two wind up at once.
- **Five lives** (Easy: seven), 1.2 s of safety after a hit. A health pickup is an extra life.
- **Shorter fights.** About 60% of the zombies per beat, story hordes 110/70/70 to 60/40/40, nothing jumps you while the camera moves. Horde Night keeps its numbers.
- **The view follows the crosshair** up to 2.9 degrees. Grenades go off on their own only against a horde or on your last life.
- **Placement.** Car centring had been switched off since 0.1.0 by a `//` note mid-line, so every car stood off its mark and into its neighbours. Cars, cones, barrels, bins and barriers now stand on the road or the walk (they were sunk or floating). The police car and taxi sit level with a shadow under them. A 3 m gap in the road under all four crosswalks is closed. Blank white shop fronts show rooms. The tyre lies flat. Rosie's alley lost two drainpipes that were a whole parts sheet blown up to 8 m, across the camera.
- **Freezes.** The first bullet hole (0.2 s) and the first burning car (0.5 s) built their shaders mid-play. Both now reuse shaders built while loading.
- **Speed.** The held gun has its own small scene (it used to run the whole street through the renderer twice). One shadow shape per block instead of one per material. Median about 9 ms; 95% of frames under 10.6 ms (0.14.0: 12.1), one run each at 1920x1080 on a shared GPU.
- **The tab crash was most likely the test setup, not the game.** The crash files show the browser's processes exiting the way a console signal closes them, and in a console of their own every run has passed.

## 0.14.0 (Dec 22, 2026) Arcade Pass (Test Page Only)
Jacob: "Hollis street needs the enhancements to gameplay we've made to the other shooters". Brought over from Steel Badge, Dead Man's Hand, Erebus and Bunker Zero. Starts from an unfinished pass of Dec 21 (branch `claude/arcade-pass`, never committed).
- **Bigger and closer.** View 56 to 47 degrees (Dead Man's Hand's), and zombies come from about half the distance. The held gun keeps its own 56 degree view (`VMR.fov`), so it doesn't grow. The horde keeps its range, because it walks out of the haze.
- **One trigger.** The rifle reloads itself when it runs dry; a shot off the screen still tops it up. Grenades go off on their own when 4 zombies are within 6 m (2 when health is low), at most every 12 s. Right click, middle click and the extra pad buttons do nothing in play. R and G still work on a keyboard.
- **Hit spark** (Steel Badge `impactHit`) where the round lands, in place of the white body flash.
- **Hits land on the part they strike.** The head snaps, an arm swings back, a leg buckles: springs on the struck bone, over the clip. Street zombies only; the instanced horde keeps its jolt.
- **Multi-hit.** Rounds jolt a falling body again and score 50 each, up to 6. They never block a shot at a live zombie.
- **Bodies** lie 3 s, then blink out over 1.1 s.
- **Muzzle flash** (Steel Badge 0.7.0): star, core, flame cone, glow and a light on the gun.
- **No red damage screen.** The glass cracks at one edge. The grenade's white screen flash is shorter and dimmer.
- **The Marauder** has a weak point that moves with his health: right shoulder, left shoulder, head. The ring sits on it and closes as he winds up. A hit there does about 2.5 times the damage of a body shot and breaks the attack. He calls in four zombies at each phase.
- **Easy mode** on the title screen (`?easy`, `?normal`): warnings 65% longer, one attacker at a time, bigger hit areas, 2 s of safety, 30% less damage.
- **Fairness.** Nothing swipes until it has been in view for 1.6 s, or from outside the screen. Warning rings are 18 to 40% of the screen; the crosshair is 25% bigger and grows with the screen.
- **Entrances.** A zombie with no hidden way in gets up off the street instead of appearing on its feet. A lost one comes back from cover twice before it may walk back in plain view. The Service Passage's one entrance in the open is gone.
- **Camera** leans toward the fight, banks into turns and pushes in up to 1.5 m on the last wave of a stop.
- **Pointer** stays visible on menus.
- **Names (Jacob, Dec 21).** Level 3 is Hollis St Station; 0.13.0 is Rain Check.
- **Measured** (bot, headless Edge). Nearest zombie, median share of the screen height: Level 1 12% to 22%, Level 2 34%, Level 3 28%, Horde Night 14%. All four modes finish; the longest beat outside Horde Night is 20 s. 229 of 229 head rays score head, none above.
- **Frame time** (Level 1, 1920x1080, RTX 4060 shared with other sessions, one run each): median 12.5 ms, live 0.13.3 10.9 ms. Both miss the 10 ms target.
- **Open: a browser tab crash.** On Dec 22, about 5:30 to 5:50, the page crashed (0xC0000005 in the page's process) 7 to 27 s into play in hidden Edge and Chrome, on live 0.13.3 as well as this build. The same tests then passed every time. No driver fault in the Windows log, memory was not full. Cause not found.

## 0.13.4 (Dec 22, 2026) Pointer Fix
Jacob: "i can't select anything on the main menu because the cursor is hidden".
- The live game still had the Dec 20 pad kit, which hid the pointer on any screen once a controller or light gun sent a signal; a drifting stick kept it hidden even when the mouse moved. It now has the Dec 21 kit, which hides it only during play. The test page already had it.
- QA: `tools/qa/pointer.mjs` fakes a drifting controller and checks the pointer on every menu.

## 0.13.3 (Dec 22, 2026) Phone And iPad
- **PC.** Windows is always treated as a PC. A touchscreen PC used to fall to the tablet tier and Low Graphics.
- **iPad.** Model textures 384 px instead of 512: peak graphics memory on Level 1 316 to 240 MB. Phones keep 256 px.
- **Measured** (simulated iPhone 844x390 and iPad mini 1133x744, headless Chrome), peak on a phone: Level 1 194 MB (live 0.9.0: 446), Level 2 271, Level 3 213, Horde Night 188. Level 2 is over the 200 MB budget.
- **PC High unchanged:** same texture memory as 0.13.2.
- Live from 0.9.0: brings everything since then on the test page with it (Low Graphics, three.js r187, no frame lock, the Wet Streets block).
- Played on Jacob's phone and promoted live, Dec 22, 2026. Not yet checked on a real iPad.

## 0.13.2 (Dec 21, 2026) Steady Glow (Test Page Only)
- **Glows.** Light bars, laser sights, markers and other steady glows were re-added every frame and piled up at high frame rates, about twice as bright at 165 fps. They now last two frames at any rate.
- **Smoke and spray.** Rocket smoke and hydrant spray are timed by the clock, not the frame.

## 0.13.1 (Dec 21, 2026) No Frame Lock (Test Page Only)
- **Frame rate.** The 60 fps cap is gone; the game draws at the screen's refresh rate.
- **Fire rate.** Every gun keeps the rate it had at 60 fps; without this the rifle would fire about 10% faster at 165.
- **Burning cars.** The flames before a car blows are timed by the clock instead of by the frame, so there are as many at 165 fps as at 60.

## 0.13.0 (Dec 21, 2026) Rain Check (was Wet Streets; Style Frame, Test Page Only)
Jacob asked for Hollis Street's world assets to be upgraded, one block first for his approval, then cars and buildings too. This is that block: Stop 1 to Stop 2 of Level 1, on PC High only. It goes street-wide only after he signs it off. Built on 0.12.3 (three.js r187, Low Graphics).
- **Sky.** Poly Haven "Donkin Reserve" (CC0, 2026) cut above the horizon, painted clear of its monument, graded cold, with a low city glow; it fades into the fog at the skyline.
- **Wet street.** More puddles on the road, nearly mirror-smooth and darker; ambientCG Asphalt031 grain and normals on the asphalt; the lamp map's flat "wet sheen" is turned down so puddles don't read as pale sheets.
- **Reflections.** A reflection probe of the street itself, captured once at load, on the block's own materials: puddles, paint and glass mirror this street. (A borrowed street HDRI was tried first: it showed as bright flat blobs in the puddles.)
- **Lamp highlights.** Every street lamp is also a small sphere light for glossy surfaces only, so wet asphalt and car paint carry long sodium streaks; the lamp map dims them where its light is blocked.
- **Light cones.** Each lamp throws a soft, slowly drifting cone of light through the haze (one instanced draw). A shot-out lamp loses its cone and its highlight.
- **Lamp poles** are dark painted steel instead of flat white.
- **Cars.** The parked passenger cars get clear-coated paint, dark glass and rubber tyres. A patrol car sits at the checkpoint with its light bar still turning (red and blue lights that land in the puddles), and a taxi is abandoned against the far kerb (Comrade1280's Generic Civil Service Vehicles, CC BY 4.0).
- **Checkpoint.** A Poly Haven work light on its generator throws a cold white beam across Hollis, with crates and tyres (all CC0).
- **Buildings.** The brick, plaster and concrete scans get their ambientCG normal maps (relief under the lamps), and every wall darkens toward the street like real contact shadow.
- **Bullet holes.** Rounds that end in the street, in cover or in a building front leave a chipped hole made from an ambientCG concrete photo (160 kept). A round that clears low cover now carries on to the wall behind it instead of flying through the building.
- **Unchanged:** Low Graphics, phones and tablets (`HIFX` is off there; Level 1 phone textures measured 158 MB before and after). `?sf=0` turns the look off on PC to compare.
- **Measured** (headless Edge, RTX 4060, 1920x1080, muted): Stop 1 drew in 6.7 ms before and 7.9 ms after (60 fps budget 16.7 ms); about 17 MB more textures; hit check 263 of 263 head rays scored head, none above. No page errors.
- **Not in this frame:** KTX2 textures (no encoder on this laptop; nothing new loads on phones), N8AO ambient occlusion and godrays (the light cones stand in for shafts), recorded night ambience, and the Kenney Road Block and Quaternius Zombie Apocalypse kits (their sites need a person to click Download).

## 0.9.0 (Dec 20, 2026) Horde Night
Jacob liked Major Invasion's Horde Night "better in the FPS format", so it comes to Hollis Street as an on-rails mode (his Option 2). Only the horde idea comes over: no Major Invasion mechanics until Jacob says which ones he doesn't like. The code reached live early, inside 0.8.2 and the 0.8.1 stamp (a shared working copy); this entry is the release.
- **The mode.** Horde Night is its own button on the title screen, not a story level. Ride in to Hollis & 9th, get 10 s to get ready with a shotgun crate in the street, then hold the crossroads through six waves. Each wave comes down one street (north, east, west, back up Hollis, north, east) and grows: 60, 90, 120 plus runners, 150, 190, 240. Heavy gun crates come between waves. It ends on the score ("Night Survived"), and continues work as in the levels.
- **Adaptive cap (Major Invasion's).** How many are on the street at once follows the frame rate: up to 260 on a PC, 120 on touch. It reads the median frame as well as the 95th percentile, because the game's 60 fps cap spaces frames unevenly on a 120 to 165 Hz screen.
- **Stand-off.** Horde zombies crowd onto the camera, where they can't be hit, and that held the last wave open. One that stays within 2.5 m for 5 s without losing health now walks back in 7 m in front.
- **Measured** in headless Edge on the RTX 4060 at 1920x1080 (muted): the bot clears the whole night in 3 minutes (878 kills, no errors, longest wave 50 s). With the street held full at 260 alive (about 170 in view): 165 fps uncapped, median frame 6.1 ms, 95th percentile 6.2 ms, 270 draw calls, 576,000 triangles. The GPU peaked at 70 C and 2.9 GB.
- **Known issue.** Up close in first person, the horde's low-poly models (made for Major Invasion's top-down camera) show torn, spiky faces. The same is true of the horde beats in Levels 1 to 3. It's on the backlog.
- **QA tools.** `tools/qa/hordenight.mjs` (the bot plays the night; logs cap, crowd and frames every 5 s; dumps any zombie that holds a wave) and `tools/qa/hordestress.mjs` (fills the street to the cap and measures it).

## 0.8.2 (Dec 20, 2026) Heavy Metal
The last two low-poly guns replaced (Jacob: "Better guns"; "Use blender to get the assets").
- **Shotgun.** A SPAS-12 made for a first-person view (DuqueCD7, CC BY) replaces the Quaternius auto shotgun. Its rig only assembles the gun while a clip plays, so it was posed on its Idle clip and baked; arms, gloves and the loose shell removed. 30K triangles, 1024 px textures, 0.8 MB.
- **.50 Cal.** An M2 Browning (Amapsis, CC BY) replaces the Quaternius machine gun: tripod and ammo box removed, its spec-gloss materials turned into dark gun metal. 26K triangles, 1.0 MB.
- **How.** Both downloaded through the Sketchfab link in Jacob's Blender (imported into a temporary scene, exported, scene removed; his scene left as found), then cleaned in background Blender (`fp_guns.py`) and packed with glTF-Transform (WebP, meshopt). Both load like the Scar-H and M134 (`fpGroup`), with their own normal maps; `FPK` in `buildVM` holds each gun's hold point and size.
- **Checked** in headless Edge on the RTX 4060 (muted, 1280x720): no console errors; each gun's muzzle point sits on its barrel end; Lightgun Mode still hides the gun.

## 0.8.1 (Dec 20, 2026) Hollis St Station (was The Subway Station)
Level 3, the first level built in Blender (Jacob: "Yes, use Blender"). Numbered past the rolled-back PC First pass (0.7.0) and Tight Grip (0.8.0).
- **The station.** Hollis St Station: a ticket hall with a turnstile line and a token booth, stairs up to the street west, east and south, a 56 m platform with I-beam columns, steel ceiling beams, pipes, fluorescent fittings (every fourth one dead), tiled walls with a green band, water stains, a track pit with sleepers, rails and a covered third rail, and dark tunnels at both ends. A service passage leaves the west end and turns a corner, with a Jersey-barrier barricade and a police work light at its mouth.
- **How it was built.** `tools/blender/subway_build.py` builds the whole shell and dressing in background Blender, then exports the model and `layout.json` (collision boxes, stairs, lamps) from the same numbers, so collision always matches what you see. Before export it checks every pair of faces for overlaps (the cause of the road flicker in 0.6.2) and every prop for floating: 0 and 0. Review stills from each stop were rendered and looked at, which caught a too-clean first pass (bare stairs, a plain booth, a brown ceiling, neon-thin lights) before it reached the game.
- **The train.** An R142-type subway car from Sketchfab (yarankepang, CC BY; Jacob: "Yes, use Sketchfab"), downloaded through Jacob's Blender (imported, exported, deleted; his scene left as found) and prepared in background Blender by `tools/blender/r142_build.py`: the MTA logos painted out with the car's own steel, its "A" route bullet replaced by an original green H, the doors split into sliding leaves, a lit interior with seats and poles added behind them, and true-to-life size (18.6 m). `train_build.py` (a car modelled from scratch) stays as a fallback. Three cars roll in from the east tunnel with a recorded horn and brake screech, stop along the platform and open their doors, and the next waves come out of the doorways.
- **Stairs.** Zombies now walk down stairways: new ramp boxes lift them step by step (`b.ramp`). Turnstiles, benches and crates are climbable.
- **Entrances.** A beat can name where its zombies come from (`from`): the tops of the stairs, the train's doors, round the passage corner.
- **Route.** The Turnstiles (3 beats), The Platform (2, the train arrives), The Open Doors (2), The Service Passage (a 70-strong horde).
- Level 3 preloads after Level 2 while the title shows.

## 0.8.0 (Dec 20, 2026) Tight Grip
Jacob: "look at the graphics additions and improvements made to dead man's gun. this game also still needs more work and is not feeling tight"
- **Hit feedback, from the Dead Man's Hand overhaul.** Every hit now flashes the zombie white for 3 frames and jolts the whole body back (stacking, fading in about 0.3 s), with a short stagger. A hot flash and a fan of spray streaks pop where the round lands. Before, only about 1 hit in 3 showed any reaction.
- **Kills.** The kill hit-stop is 0.06 s (was 0.035 s), the Dead Man's Hand value. Bodies sink from 2.4 s and are gone at 3.6 s (was 3.5 s and 5 s).
- **Pacing, to the measured Virtua Cop 2 timings.** The camera turns to each beat in about half a second (look easing 5/s, was 2.2/s). The pause before a beat's first zombie is 0.45 s (was 1.1 s; horde 1.4 s, was 2.2 s). Zombies come in bursts of 2 or 3 instead of a steady trickle. The quiet after a grenade is 1.2 s (was 2.5 s).
- **Gun.** Reload is 0.75 s (was 1.05 s) and rifle kick is a little stronger.
- **60 fps cap.** A fixed-clock cap, so 120-165 Hz screens play the same game.
- **Already shared with Dead Man's Hand:** the light stack (AgX, PMREM, sodium key), shader warm-up, vignette and light pools were in already.
- **Checked** headless in Edge on the RTX 4060: a close-up hit test (flash, jolt, headshot kill) and a full bot run of every level with no continues and no console errors.

## 0.6.3 (Dec 20, 2026) Sure Start
Jacob: "its not loading"
- **Stuck on Loading.** GitHub Pages answered one game file (src/core.js) with a 503 server error for a moment. The browser then never ran the game, and the title screen sat on Loading with no message. The game now notices a dropped file and reloads itself, up to 3 times in 2 minutes. After that it shows Tap To Retry.

## 0.6.2 (Dec 20, 2026) Clean Hits
Jacob: "stopped on first wave again. zombies came up off screen from the left again. fix hitboxes and why am i seeing texture collisions on the roads and buildings?"
- **The stall.** Reproduced with a new automatic test: a bot that only shoots zombies it can actually see. A runner got stuck on a Jersey barrier corner at the left edge of the screen. The game counted it as "on screen", so it never moved it and the wave never ended (60 s stuck in one of three runs). Zombies at the screen edge, or ones that stop moving, now count as lost after 4 s (was 7 s) and walk back in from in front of you. Three full Level 1 runs now finish with no wait over 16 s. Level 2 passes too.
- **Off-screen spawns.** Zombies rising from the ground now only rise well inside the screen, and close zombies are moved back in front using the real screen edge, so wide screens and phones are covered.
- **Hit zones.** They now follow each zombie's animated head bone instead of a fixed upright cylinder. The head is a ball on the head bone, and the body runs from the feet to just under the head, including while a zombie climbs a fence or rises from the ground. Checked automatically: every shot at a head scored a head hit (650 of 650) and every shot 55 cm above a head missed.
- **Flickering roads and buildings.** Two causes. The gutter strip sat 4 mm over the road, the sidewalk and kerb shared faces, and the kerb corners overlapped; all are now separated. And the camera's near plane was 4 cm, which wastes depth precision, so it is now 25 cm. The gun is drawn in its own pass, so it still never clips into walls. A new flicker scan counted shimmering pixels on Level 1 dropping from 80,317 to 21,176. Most of what is left is crosswalk paint and far edges.
- **New QA tools** in `tools/qa`: a stall hunter, a flicker scan, a probe that names the mesh under any pixel, and a hit check. They run before every ship from now on.

## 0.6.1 (Dec 20, 2026) Blood Gothic
Jacob: "you are recycling menu colours and fonts why". The menus used the studio's shared Teko and Chakra Petch and the same red as Scrap Dome, Crumple Zone and Wreck Rally. Three original directions were mocked up (Case File, Neon Rosie's, Blood Gothic) and Jacob picked Blood Gothic.
- **Type.** Cinzel, a carved Roman serif, now on every screen and the HUD. No other studio game uses it. Teko and Chakra Petch are removed from this game.
- **Colour.** Blood red (a dark-to-black gradient on the big words), bone white for figures, a cold green for the small print, and a deep red vignette with film grain behind the menus.
- **Title.** "Nobody Leaves" in spaced capitals over a blood-red "Hollis Street", with real drips under it (the ambientCG Leaking003 decal, CC0, as a mask).
- **Buttons.** They are now carved words instead of boxes. When aimed at (mouse, light gun or controller focus) they light white with a blood glow and red rules either side. Start always shows its rules.
- **Tally and end screens.** The rank is a big carved letter beside the stats, with red rules above and below. On phones it sits on one line under the heading.
- **The rest.** Stop banners, the level title card, continue, pause, What's New, score pops and the HUD figures all follow.
- Checked in headless Edge at 1280x720 and phone landscape (844x390): every screen screenshotted (title, What's New, banner, HUD, pause, continue, tally, level card, end). No console errors.

## 0.6.0 (Dec 20, 2026) Rosie's Diner
Jacob: "we need more levels". The plan he chose: every level is a part of Hollis Street through the same night, building to a dawn escape (The Block, Rosie's Diner And The Back Alley, The Subway Station, The Parking Garage Roof, The Last Stand At The Barricade At Dawn). This update adds the level system and Level 2. The target feel is Resident Evil 2: Arcade and the newest House of the Dead (see DESIGN.md).
- **Levels.** Each level's rail, stops and beats live in `src/levels.js`, and from Level 2 on its world lives in its own builder (`src/diner.js`). A level is a root group plus its own world state (collision boxes, lamps, fires). Switching levels swaps that state and rebakes the lamp map. Level 1 plays exactly as before.
- **Level select** on the title screen (Level 1 · The Block, Level 2 · Rosie's Diner). Start plays the whole night from Level 1.
- **Tally and ride.** After a level, a tally shows its kills, headshots, accuracy, damage taken, score, time and rank. Continue (or 15 s) fades to a title card, then the camera rides in on the next level's rail. Score carries on; health tops up; grenades come back to at least 3.
- **Level 2: Rosie's Diner And The Back Alley.** In the front door to the dining room (counter and stools, booths under the windows, a jukebox, globe lamps, a checker floor), through the swing door into the kitchen (stoves, fryers, fridges, racks, a grease fire on the griddle), and out the back into a 5 m alley (dumpsters, fire escapes, security lights, a barrel fire). Five stops: The Dining Room, The Kitchen, The Back Door, The Fences, Dead End.
- **Climbing in.** Window sills, the serving hatch, the yard fences and a dumpster are climbable cover. They hide zombies and stop bullets, but zombies climb over them, lifted over the top as they cross. The alley ends at a tall board fence the horde of 70 comes over.
- **Moody light.** A dimmer sky than the street, with warm pools under the lamps baked into the same lamp map Level 1 uses, at a shorter reach so the corners stay dark.
- **Draw calls** in Level 2 run 23 to 126 (bot run), within the block's range.
- Real models only: 10 Sketchfab models (CC BY) and 10 Poly Haven models plus 4 Poly Haven textures (CC0), simplified, 512 px WebP and Draco (credits in CREDITS.md).
- Checked in headless Edge on the RTX 4060:
  - A bot run of Level 2 alone, start to finish.
  - A full bot run from Level 1 through the Marauder, the tally and all of Level 2.
  - Switching Level 2, then the title, then Level 1 restores the block's 302 collision boxes and rail.
  - No console errors.
- Known, older than this update (0.5.1 too): Level 1's rail runs through a parked car's collision box between The Laundromat and The Crossroads.

## 0.5.1 (Dec 20, 2026) Nobody Leaves Hollis Street
Jacob renamed the game: "Nobody Leaves Hollis Street" (was Dead Aim). The web address stays /dead-aim/.
- **New name** on the title screen (two lines: "Nobody Leaves" over a red "Hollis Street"), the browser tab, the start banner, the app name (Home Screen: "Hollis Street") and the docs; the Showcase card and marquee follow in the gallery.
- **Boss stall fixed.** Since 0.4.2 the Marauder spawned like any zombie, behind cover or off-screen, and the stuck-zombie check skipped him, so the last stop could wait forever on a boss nobody could see. He now enters in plain view, and if he is out of sight for 7 s he walks back into view.
- Checked in headless Edge on the RTX 4060: full bot run beat the Marauder and cleared the block, no console errors.

## 0.5.0 (Dec 20, 2026) Big Booms
Jacob: "I walked through a fallen lamp post on the street. We need to enhance the car explosions and the mechanics, it's too clunky and we do it so much better in our other games."
- **Fallen lamps.** A lamp still falls away from the blast that dropped it, unless that would lay it across the rail. Then it takes the nearest heading that keeps the pole and its arm 2 m clear of every rail segment. Checked for all 20 lamps from 24 blast directions each: 37 of those 480 falls used to cross the rail, and now the closest any lamp lands is 2.17 m.
- **Car stages, after Scrap Dome's parked cars.** Every hit jolts the car. At 70% health it smokes white. At 35% it catches fire with black smoke and cooks off by itself in about 4 s; shooting it makes that sooner. At zero a 0.3-0.45 s fuse flares the flames, then it blows. A neighbouring blast starts the same fuse, so cars chain.
- **The blast.** The old explosion is kept and layered with a white-hot core flash, a wide glow, a ring of dust thrown flat along the street, falling embers, a black smoke column, a shockwave flash across the ground, a second smaller pop from the tank 0.42 s later, a warm screen flash, a 0.1 s hit-stop and heavier shake. The sound is the boom and sub, then glass, then the debris clatter. The blast reaches 7 m and deals 300 damage.
- **The wreck.** The car is thrown up 5.5-7.5 m/s and spins, bounces once with dust and a crunch, and settles low and tilted. One real wheel from the car model tears off, bounces with a metal sound, lies flat, then sinks away after 12 s. Dark body panels fly out. The hulk is rebuilt from the model sooted, with no glass, and merged again, so it costs the same draws as before. It burns hard with embers for 20 s, then smoulders.
- Draw calls are unchanged through the whole sequence (about 325 in the test view). Fire and smoke come from the existing pooled sheets, and the shockwave uses the shared ring decals.
- Checked in headless Edge on the RTX 4060: lamp fall check, a car shot through smoke, fire, fuse, blast and wreck with screenshots, and a full bot run with no console errors.

## 0.4.4 (Dec 20, 2026) Hidden Pointer
Mouse pointer hides once a controller or light gun is used; moving the mouse brings it back.

## 0.4.3 (Dec 20, 2026) Real Guns
Jacob: "I could not select anything with the controller on the menu. The gun muzzle flash is bad and not aligned to the end of the barrel. The textures for the guns need to be better" and "change the grenade mechanic to just toss out a grenade and clear out the screen"
- **Guns.** First-person models made for an FPS viewmodel, with their normal maps kept (the loader strips normal maps from world models; first-person guns now keep them): the Scar-H for the rifle and the M134 minigun with its ammo belt, both from Sketchfab (CC BY, see CREDITS.md), pulled through Blender. Their rigs only assemble the gun while an animation plays, so each was posed on its first frame and baked in background Blender; hands, rigs and clips removed (recoil stays in code), textures 1024 px (rifle 27.5K triangles / 1.2 MB, minigun 32K / 1.8 MB). Each gun is lined up by its own axes in code (barrel forward, muzzle found as the thin end), and held at lower right with the stock behind the eye, as in a standard FPS. The shotgun and .50 cal are unchanged.
- **Muzzle flash.** A real front-on flash (16 frames of flame prongs, from the CC BY "Machine Gun Muzzle Flash Test effect") replaces the drawn star. The flash point is measured from each model's barrel end (the bore centre of its last 2%), so it sits on the muzzle.
- **Grenade = smart bomb.** One toss lands mid-street 9 m ahead; the blast rolls outward and drops every zombie on screen, nearest first, with a white flash, a heavy shake and a 2.5 s pause before the next zombie comes in. The Marauder loses a fifth of his health instead of dying.
- **Controller menus.** The controller script took the first connected pad, so a lightgun receiver or other device in slot 0 hid the real controller. It now prefers a standard-mapped pad, then the one used last (checked with a fake lightgun in slot 0 and an Xbox pad in slot 1).
- Checked in headless Edge on the RTX 4060: full bot run through all six stops, no console errors.

## 0.4.2 (Dec 20, 2026) Real Entrances
Jacob: "it's frozen at the first round, no enemies or progression... It's an enemy spawn issue for sure. they also spawn out of nowhere. Can we enhance the enemy spawn process to make it more realistic"
- **The stall.** A stop clears only when no zombie is left nearby, so one stuck out of sight (behind a car or wall, or left behind the camera from an ambush on the way in) held the stop forever with nothing to shoot. Now a zombie out of sight for 7 s walks back in from a fresh entry point, and after two tries it is dropped.
- **Entrances (the arcade rule: never appear in plain view).** Each spawn tries 48 spots and keeps the best: behind a car, barrier or wall the camera can't see past, then past the edge of the screen, then deep in the haze. In a bot run of 218 entries: 140 behind cover, 23 from off-screen, 54 out of the haze (mostly the horde), 1 in the open.
- **Bodies get up.** At each stop one or two zombies start as bodies lying in the street (a dark pool under them) and climb to their feet over about 1.7 s (their death animation played backwards). They can be shot while rising.
- **No dead ends.** If no good spot turns up for a while, the next zombie takes any free spot, so a wave can't stall.
- Checked in headless Edge on the RTX 4060: full bot run through all six stops, no console errors.

## 0.4.1 (Dec 20, 2026) No Arms
Jacob: the arms are busted, take them out.
- **Arms removed.** The first-person arms no longer load or draw. The gun is back in its old spot with its old reload dip, and the heavy guns sit where they did before 0.4.0. The arms code and `assets/fp/jacob_arms.glb` stay in the repo, unused.

## 0.4.0 (Dec 20, 2026) Steady Hands
Jacob: make it look like a standard FPS with arms and a weapon, using his own avatar's hands and arms; hide them in Lightgun Mode.
- **His arms.** First-person forearms, hands and T-shirt sleeves cut from `jacob_magic.glb` (4.5K triangles, one 1K WebP colour map baked on the RTX onto fresh UVs, meshopt; 210 KB in `assets/fp/`). Built from the v5 avatar by `Tools/fp_arms.py` in the Jacob Character folder, in background Blender.
- **The hold.** The Pro Rifle Pack's idle-aim sets the shoulders and elbows; both arms are then solved with two-bone IK so the right fist wraps the pistol grip and the left wraps the handguard. The scan's hands are open with no finger bones, so the build curls the fingers and turns the thumb in to make fists. His body sits low behind the camera, the way FPS arms are framed: only the hands and a little forearm show, rising from the bottom right, never an arm across the screen (Jacob's call).
- **Reload.** The Pro Rifle Pack has no reload clip, so the reload is keyed by hand (left hand down to the magazine, away, back, seat it), in step with the reload timer. The rifle lifts and rolls about its barrel; with the low framing the hand works below the screen edge.
- **Every gun.** One arm pose for all guns: the shotgun, .50 cal and minigun slide so their grips sit in the right fist, and a small live IK moves the left hand onto each one's forend.
- **View.** The gun torch starts past the hands (from under the eye it washed the forearm out white). Lightgun Mode hides the gun and arms as before.
- **Checked** in headless Edge on the RTX 4060 (muted, 1280x720): no console errors; rifle, reload, shotgun and .50 cal screenshots; Lightgun Mode hides the arms.

## 0.3.1 (Dec 20, 2026) Fewer Pickups
Jacob: "powerups need to drop a lot less frequently here. there has to be a cooldown especially when a weapon is picked up. There is no time to actually use it before other powerups override it."
- **Heavy guns from crates only.** Kills no longer drop heavy guns (one came every 28 kills, so the minigun horde carpeted the street). Each stop's crate is the only source.
- **No accidental swaps.** While a heavy gun is in hand, rounds pass through other gun pickups instead of collecting them, and the stop's crate waits until that gun is empty.
- **Cooldown.** Health and grenades drop at most once every 14 s, 15 s after taking a heavy gun, and only one lies on the street at a time (was two, with no cooldown). Drop chances fell from 6% and 2.5% to 5% and 2%.

## 0.3.0 (Dec 20, 2026) Controller Support
Jacob: "Confirm that all games have controller support and are fully mapped."
- **Play on a controller.** Xbox or PlayStation: either stick moves the crosshair (slow and fine near the middle for lining up headshots, fast at full tilt for flicking to a new zombie), RT shoots (hold for full auto), X or LB reloads, Y or RB throws a grenade, Start pauses and resumes.
- **Menus on the pad.** Title, settings, What's New, Pause, Continue and the end screen: move a glowing frame with the stick or D-pad, A picks, B goes back (B also resumes from Pause). Start on the title starts the night; RT or A takes the continue.
- **Crosshair always on with the pad,** even in Lightgun Mode, since a controller has nothing else to aim with. It goes back to your setting the moment you pick up the lightgun or mouse.
- The lightgun and mouse work exactly as before. The title screen's controls list now includes the controller.

## 0.2.0 (Dec 20, 2026) Arcade Pass
Jacob: "Let's make some hard passes and optimize it against the arcade/fps experience. Deep dive on best practices." Research notes are in DESIGN.md.
- **Lock-on warnings.** A red ring closes on any zombie winding up a swipe and turns white just before it lands (the Virtua Cop reticle idea). Shooting a winding zombie staggers the swipe.
- **Fair swipes.** Walkers warn for 0.9 s (was 0.45), runners 0.7 s (was 0.32), the horde 0.75 s. Only two zombies wind up at once.
- **Readable crowds.** At most 8 zombies at once at a stop (was 14); the horde stop still runs to 150.
- **Steady camera.** Constant rail speed with a short start and settle (was a long ease in and out). Your rifle and minigun no longer shake the view; the shotgun and .50 cal barely do. Explosions and hits still shake.
- **Scoring.** Taking a hit breaks the combo. The end screen gives a rank, S to D, from accuracy, headshots, damage taken and continues.
- **Speed (the arcade way: draw only what the camera can see).** A linear night haze from 16 m that closes at 62 m, and the camera stops drawing at 66 m; the 38 rooftop air-con units (built for the top-down camera) are hidden; the moon's shadow map redraws every other frame. Draw calls fell about 40% (Hollis Street 587 to 358) and the CPU time to submit a frame there fell from 17.8 to 9.5 ms in headless Edge on the RTX.

## 0.1.0 (Dec 20, 2026) First Night
Jacob: "We are converting this game to a FPS and we are going to use a Lightgun as the controller." On rails, PC on a TV, a new game beside Major Invasion, arcade-style but easier and more action.
- **On rails.** The camera rides a route through Major Invasion's Hollis & 9th block at night and stops six times: Hollis Street, the Laundromat, the Crossroads (three directions), the Diner, a horde of 110 down the north street, and the Marauder.
- **Aiming.** The cursor is the aim, so a lightgun (which acts as a mouse) works as it is. Hold the trigger for full auto. Shoot off the screen or right click to reload; an empty trigger pull reloads too. G or middle click throws a grenade at the cursor.
- **Easier.** Big hit zones, a light aim assist (bigger in Lightgun Mode), hits do 55% of the top-down game's damage, zombies that get round beside or behind you are slid back to the front, unlimited continues (score halved).
- **More action.** Shoot the glowing crates for an auto shotgun, a .50 cal or a minigun; shoot cars to blow them up (chain reactions); headshots score 1.5x; chained hits build a combo up to X8; a Flawless bonus for a stop with no damage.
- **Look.** A first-person rifle in view that points at the cursor, a torch on the gun, muzzle flash and recoil. Lightgun Mode hides the gun and the crosshair. Fonts Teko and Chakra Petch, bone and blood red.
- **Checked** in headless Edge on the RTX 4060 (muted): the bot plays the whole route in about 4 minutes with no errors; 150 to 690 draw calls.
