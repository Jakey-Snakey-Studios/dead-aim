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
