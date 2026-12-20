# Dead Aim Changelog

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
