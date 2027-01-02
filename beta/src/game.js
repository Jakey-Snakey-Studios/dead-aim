// Dead Aim: an on-rails zombie lightgun shooter on Major Invasion's night block (Hollis & 9th).
// The camera rides a set route and stops for fights; you aim at the cursor (a lightgun is a mouse) and shoot.
// Built on Major Invasion's world, zombies, horde, effects and sound; this file is the rail, the gun and the arcade layer.
import { PIC, FLOOR, VMR, glowTex, THREE, $, S, R, cam, DESK, SHOWCASE, opt, rnd, clamp, CLOCK, CAM, LOAD, draw, stepLater, clearLater, later, shake, hitStop, shotCam, timeScale, lowerRes, LOWGFX, warmGuns, buildShaders, HOLD, warmDraw, TOUCH } from './core.js';
import { preloadMusic, loadSfx, snd, gunshot, heavyShot, impact, music, unlock, pauseAudio, setSfxVol, setMusicOn, setMusicVol, ambience, stepAmbience } from './audio.js';
import { initFX, stepFX, beginFX, clearFX, clearAir, FX, explosion, sparks, dust, muzzleLight, impactHit, hitStar, armourHit } from './fx.js';
import { LEVELS } from './levels.js'; import { TRAIN } from './subway.js'; import { FLOOD } from './tunnel.js'; import { HOSP } from './hospital.js'; import { SHOW } from './theatre.js'; import { DAWN } from './dawn.js'; import { radio, hush, letterbox } from './story.js';
import { screenFlash, joinStreet, LINTEL, W, LV, useLevel, lightAll, buildLevel, lights, bakeLamps, stepWorld, flow, flowFront, blastProps, stepProps, rayCover, hurtProp, blocked, walkDist, clearWalk, flowDir, freeOfBld, resetBarrels, warmWrecks } from './world.js';
import { stepStill } from './batch.js';
import { shootFence, blastFence, resetFences, stepFences, rattleAt, burstAt } from './fence.js';
import { stepAlive, resetAlive, looseAt, shootLoose, blastLoose } from './alive.js';
import { warmGore, initGore, stepGore, clearGore } from './gore.js';
import { reel, FRONT, STAIRS, bossRig, comeIn, strike, react, loadCast, makePlayer, resetPlayer, P, EN, spawn, alive, stepEnemies, damage, clearEnemies, hurtPlayer, setHooks, warmPools, setCast, unwarm, rewarm, warmPicks, stepPickups, clearPickups, PICK, PK, dropGun, holdDrops, rise, setHeadQuery, rifleGroup, prefitGroup, GUNS, PKG, fit, DIFF, tellOf, hitBones, hitZone, hitReact, joltBody, stairFeet, CWIND } from './actors.js';
import { unifyWorld, HITLIGHT, BACK, play as playClip, PEOPLE } from './cast.js';
import { loadHorde, drawHorde, bakeNear, HSTAT } from './horde.js';
import { loadProbe, finishLook, bulletHole, LOOK } from './look.js';
import { voxRay } from './shape.js';
import { VM2, buildVM2, stepVM2, vm2Fire, vm2Muzzle } from './pistol.js';

export const VERSION = '0.38.1';
export const CHANGES = [
  ['0.38.1 Mirror, Mirror', 'The Orpheum: a mirror hung in the middle of a lobby doorway, in front of the zombies coming through it. It is on the wall beside the door now'],
  ['0.38.0 Eye To Eye', 'You stand at one height everywhere, level with the dead. The view used to rise and sink from fight to fight', 'A picture that fails to load holds up the loading card only once'],
  ['0.37.3 Smooth Start', 'The glowing box from the menu no longer stays on the screen when a level starts', 'Levels are built behind the loading card, so the title and the first seconds of play no longer stutter', 'A level waits for all its pictures before the curtain goes up'],
  ['0.37.2 Every Edge', 'With a calibrated light gun, the crosshair reaches every edge of the screen'],
  ['0.37.1 Bottom Row', 'The light gun can press the bottom menu buttons, even when it reads a little low', 'With several of our games open, the gun kicks for the one you are playing', 'Horde Night no longer sticks on a crawler you cannot see'],
  ['0.37.0 One At A Time', 'The horde takes your hits: they reel, spin, fold and keep coming, and each one goes down in its own way', 'Every gun works for its kills: two or three rounds to the body, or one to the head', 'A grenade throws the near ones, knocks back the next and rocks the rest, and no longer empties the street', 'Waves come on as a stream you can pick targets in', 'When you fall, the view goes down with you. Continue, and the dead around you are shoved back so you can get up and fight'],
  ['0.36.1 Gun Kick', 'Gun Kick has its own row in Settings: connect an X-Gunner, turn the kick on or off, and try each weapon', 'The magnum is one heavy kick for each pull, the shotgun a double one, the .50 cal one for each round'],
  ['0.36.0 Light Gun Standard', 'One Light Gun Mode for all our shooters: a crosshair from the title on, no mouse pointer, no gun in hand, full screen and a thin border. Turn it on in Settings', 'Calibration: shoot five marks once, and every shooter on the site uses it', 'Near misses are kinder, and every hit shows the same impact star as our other shooters', 'The magnum keeps up with ten pulls a second, in step with an X-Gunner in single or rapid fire. An X-Gunner can kick with every shot'],
  ['0.35.0 Eyes Front', 'The camera holds its shot in every fight, and the dead come at you from the front', 'The flood and hospital bosses call their help up in front of you', 'The lift opens on zombies already standing there, and nobody gets in through shut doors', 'The auto shotgun and the .50 cal sit low, like the pistol', 'The shadows of doors and walls no longer show as lines across your gun'],
  ['0.34.0 The Break-In', 'Mercy General: a horde hammers on the reception windows, the glass cracks, and they come through it pane by pane', 'Zombies walk in from behind doors, corners and curtains; nobody fades in where you can see them', 'Each boss of the new stages is there before you, or walks in', 'The new stages are dressed: a waiting room left in a hurry, pipework, abandoned cars, an aid post on the roof'],
  ['0.33.0 Townsfolk', 'Fourteen new zombies: nurse, doctor, orderly, paramedic, firefighter, builder, office clerk, guard, chef, trucker, local, teacher, jogger and gymgoer', 'Each level has the people who belong there, beside the old three', 'They sway like a real actor playing the dead, and walk, lunge, stagger and fall with their own weight'],
  ['0.32.2 Final Polish', 'A continue halves only what the level has earned so far, and an S rank now means no continues', 'Your pistol is the same steel in every level', 'Mercy General: a clear view of the second laundry fight, a shorter first lift ride, and a local ambulance', 'Dawn: real bricks under the parked wagon, still there to shoot out', 'Close shots no longer fill the screen with smoke'],
  ['0.32.1 Last Breath', 'Going down as the last one falls no longer leaves you in an empty level: continue, and the win counts', 'A lost connection no longer strands you on the loading card', 'Clicks while a level loads are ignored', 'A zombie that wandered off comes back over the edge or up out of its seat, never out of thin air'],
  ['0.32.0 Skyline', 'Real city buildings round the garage roof, with lit windows that fade as the sun comes up', 'Smoother first shots: the pistol, its flash and everything you pick up are made ready behind the loading card'],
  ['0.31.0 First Light', 'A new Level 7, the last one: up a parking garage to the roof, in five stops', 'Shoot a parked car and its alarm draws them off', 'Shoot the wedge on the ramp and let the car roll', 'Riot officers: knock the helmet off first', 'They pile up against the roof wall. Shoot the pile down', 'The sun comes up over the last fight, and you get out'],
  ['0.30.0 The Orpheum', 'A new Level 6: an old picture palace, still running its last show, in five stops', 'Drop the marquee sign and the chandeliers on whoever is under them', 'The Usher blinds you with his torch: shoot it out of his hand', 'A full house watches the film until the reel burns, then they all turn round', 'A new boss, the Leading Man, in front of the burning screen', 'The score comes up over the last thing you saw'],
  ['0.29.0 Mercy General', 'A new Level 5: a hospital with the lights on, in five stops', 'Shoot through the ward curtains: you can see who is standing behind them', 'The Screamer calls more of them. Hit it before it gets its breath', 'Hold the lift as its doors open on one floor after another', 'A new boss, the Surgeon: shoot what he throws, and drop the lamp on him', 'Every boss gets an entrance, every level an arrival', 'Somebody went this way before you: follow the paint, and listen for the radio', 'The train no longer shakes your aim away'],
  ['0.28.1 Softer Nights', 'Street lamps glow without the hard white glare', 'Moon shadows hold still while you move'],
  ['0.28.0 The Flooded Line', 'A new Level 4: out of the station into a dead, flooded tunnel, in five stops', 'The drowned lie under the water. Rings give them away: shoot early, or they stand up in front of you', 'Shoot the flare box to light the pump room', 'Fight through a stranded subway car, then hold the junction until the runaway train comes through', 'A new boss, the Motorman: shoot his lantern', 'The first Checkpoint fight starts closer'],
  ['0.27.0 Close Quarters', 'The station stairs are open to the ceiling: you see all of them coming, their feet land on the steps, and bodies lie along the stairs', 'Off the train they walk up the car, turn at the door and come out through the middle of it', 'You step in toward every fight, so they are closer and bigger', 'Normal is harder: zombies take more hits, come faster and in greater numbers, and up to three can swing at once. Easy is as it was', 'Bodies stay in one piece. Headshots still take the head; the heavy guns can still tear one apart up close', 'Cars, crates and lights no longer cut into each other, and nothing blocks the garage fight', 'New bullet impacts from real recordings: bodies, heads, wood, metal and stone each sound different, and you hear them after the shot'],
  ['0.26.1 Shared Look', 'The same finish as Steel Badge on a PC: contact shadows, uneven wear on surfaces and a sharper picture', 'The auto shotgun can be seen in the station'],
  ['0.26.0 Break Through', 'At The Fences they smash the boards down and come through the hole', 'Fences shake while somebody is pushing on the other side', 'The kitchen is finished in steel, with stock left out on the counters, and zombies climb in through the serving hatch', 'You can see who is outside the diner windows', 'The dead end starts closer to the horde', 'One headshot label that counts up', 'Smoke clears before the Marauder walks in, and gun names stay off him', 'Held guns are easier to see in the station'],
  ['0.25.0 Over The Top', 'Shoot above the screen to throw a grenade. It lands where they stand thickest', 'Shoot off the sides or the bottom to reload', 'The heavy guns turning over the street are the ones you will hold', 'The auto shotgun is a Saiga-12: fewer shells, much harder hits, and it punches through to the zombie behind', 'A new .50 cal with an ammo belt and box, and its own recorded shot', 'Small text is easier to read', 'Sound and Music volume in Settings', 'Loading shows real progress, on the title and between levels'],
  ['0.24.1 Clear Shots', 'Vehicles stop a shot only where you can see them: shoot over the hood, through the windows and under the bumper', 'The .44 Magnum sits lower and points at your cursor', 'In the station, zombies climbing off the tracks can be shot'],
  ['0.24.0 Heavier Hand', 'A new sidearm: the .44 Magnum. It hits harder, the slide and magazine move, and no hands in the way', 'The bus really burns now: inside, out of the windows and through the roof, under a column of black smoke',
    'The horde comes at you from half the distance, and there are twice as many', 'Every red ring sits on something you can hit, and hitting the Marauder\'s ring always breaks his attack', 'Crawling zombies can be shot anywhere on their bodies', 'Posts no longer stop your shots', 'Zombies crossing the bus crawl on its roof, not above it'],
  ['0.23.3 Lighter Nights', 'Less work for the graphics card on every street: lamps that light nothing are skipped. The picture is the same'],
  ['0.23.2 Smoother Fights', 'The game no longer stops for a moment when a car blows up, a street light goes out or your first shot hits the road', 'Cars that blow up burn out where they stood, instead of staying whole', 'Lighter work for the computer when a crowd is in pieces'],
  ['0.23.1 Eyes Front', 'The camera no longer swings round to look at a wall or the side of a van', 'The Marauder can no longer stop too close to be hit'],
  ['0.23.0 Round The Bus', 'Level 1 is a new place: a bus blocks Hollis Street, so you go through the garage, the yard and the alley to a fallen checkpoint', 'Every fight has its own camera shot and its own light', 'The dead come through set doorways, windows and corners in each fight, never from just anywhere', 'The minigun is gone, and the Marauder puts up a real fight', 'New hit sparks that light up what you hit', 'Less text over the action'],
  ['0.22.0 Meltdown', 'A big hit to the chest blows the whole top of a zombie away: the legs fold and drop', 'Bodies melt into the ground', 'They crawl in through the diner\'s windows, haul themselves up off the train tracks, and come over the roof of the train', 'Shoot the yard fences to pieces, board by board', 'The back alley is walled in and hung with bridges and cables', 'The train stands against the platform, with windows you can see into', 'Hollis Street runs about half as fast again on a PC'],
  ['0.21.1 Clear View', 'Fallen lamp posts stay out of your line of fire', 'The Marauder\'s health bar sits at the bottom, off its head', 'Steel counters in the diner kitchen', 'A lamp at the dark corner of the dead end'],
  ['0.21.0 Flesh And Steel', 'Every wall, car and zombie now has a lit side and a shaded side, with dark corners and highlights', 'The dead share one look up close and in a crowd: sick skin, blood on the mouth, chest and hands, cloth that looks like cloth', 'They climb the yard fences and drop down, run straight down the station stairs, and flood out of the train', 'The shops and brick blocks stand at full height with lit rooms behind the glass', 'New turnstiles, a steel train with glass, posters, a menu board and litter', 'The dead-end fence is gone: the horde comes round the dark corner'],
  ['0.20.1 The Marauder Keeps Its Distance', 'The Marauder walks in from down the street instead of landing on top of you, and you turn to face it if it gets round you'],
  ['0.20.0 Out Of The Dark', 'Zombies come round corners, out of the dark and off the train. None appear in front of you', 'The crowd builds: a few at first, more and more the longer a fight runs', 'They walk round cars, drums, stools and bins instead of through them', 'Nothing you cannot see can hit you', 'New cars, trucks, a bus and fuel drums, and burnt-out wrecks that look burnt', 'Street lights have real steel and concrete surfaces', 'Phones use about a third less graphics memory by the last level'],
  ['0.19.1 Quieter Rain', 'The rain sits well under the guns and the zombies now'],
  ['0.19.0 On Foot', 'The camera turns like a head: no more snapping round or looking at the floor between fights', 'You round corners in a curve, look where you are going, and arrive already facing the fight', 'Bodies on the longer walks get up as you reach them, and you stop until they are down', 'Kick cones, boxes and bags out of your way', 'Less waiting: zombies come in closer to the edge of the screen, and you turn to face one you cannot see', 'Shots go through wooden fences, and a crawler lost behind one no longer holds up the fight'],
  ['0.18.0 New Menus And HUD', 'A new title screen with a picture of every level', 'Settings, How To Play and Credits each have their own screen', 'Your magazine shows as rounds, lives as drops of blood and grenades as a count you can read at a glance', 'Bigger text everywhere, and it grows with your screen', 'Easy and Normal are both on the title screen: shoot the one you want', 'Shoot anywhere on the Continue screen to carry on', 'Arrow keys and Enter work in every menu'],
  ['0.17.0 The Living Street', 'Rain, rings on the wet road, blown paper, steam and far lightning', 'Cones, bins, drums and boxes jump and tumble when you hit them, and blasts throw them', 'New corner buildings close the street in around you', 'Recorded rain and thunder'],
  ['0.16.0 Gore And Reactions', 'Heads burst on a headshot: skull, jaw and face fly apart, or only the top comes off', 'Shoot off arms and legs. A zombie with a missing leg drops and crawls at you', 'Real wounds where every round lands, and blood that whips across the street and tears into ropes', 'New stagger, spin, stumble and fall animations for each part you hit', 'Zombies stand closer, bigger and side by side'],
  ['0.15.2 Steady Hands', 'Controllers: one trigger pull is one shot and the crosshair no longer jumps, even with Steam running', 'A resting or stuck controller no longer takes the aim away from the mouse', 'No more freezes in the first seconds of a level: everything is made ready behind the loading screen', 'Smoother all round, most of all in busy scenes'],
  ['0.15.1 Faster Loading', 'The first load takes about a third of the time it did', 'The title screen no longer freezes for several seconds when it first appears, and neither does your first death'],
  ['0.15.0 Quick Draw', 'Plays like the other shooters: a pistol that fires one shot per trigger pull, eight rounds, a quick reload', 'Three or four zombies at a time. Each takes a spot, winds up under a red ring, then lunges: shoot it first and the attack never comes', 'Five lives instead of a health bar', 'Cars, barriers and tyres stand properly on the street; the holes under the crosswalks are closed', 'The game no longer freezes at the first bullet hole or the first burning car'],
  ['0.14.0 Arcade Pass', 'Zombies read bigger and come at you from much closer', 'One trigger: the rifle reloads by itself when it runs dry, and grenades go off on their own when the street swamps you', 'New hit sparks where every round lands, in place of the white flash. Heads snap, arms swing back and legs buckle where you hit them', 'Keep shooting a falling body: every round jolts it again and scores', 'New muzzle flash on every gun', 'No more red screen when you are hit: the glass cracks at the edge of the screen', 'The Marauder has a weak point that moves as he gets hurt. Hit it while he winds up to break his attack; he calls for help twice', 'Easy mode on the title screen: slower swipes, one attacker at a time, bigger hit areas and longer safety after a hit', 'Fairer fights: nothing swipes from off the screen or before you have had time to see it', 'The camera leans toward the fight, banks into turns and pushes in on the last wave of a stop'],
  ['0.13.4 Pointer Fix', 'The mouse pointer always shows on the menus, even with a controller or light gun plugged in'],
  ['0.13.3 Phone And iPad', 'Phones and iPads use Low Graphics; a touchscreen PC now gets full PC graphics'],
  ['0.13.2 Steady Glow', 'Lights, laser sights, smoke and spray look the same at any frame rate'],
  ['0.13.1 No Frame Lock', 'No more 60 fps limit: the game runs at your screen\'s refresh rate'],
  ['0.13.0 Rain Check (Style Frame, PC High)', 'Stop 1 to Stop 2 of Hollis Street rebuilt as a style frame: a cloudy night sky over the rooftops, a wet street with puddles that mirror the lamps, cars and light bars', 'Every street lamp throws a soft cone of light through the haze and a sodium streak across wet surfaces', 'Parked cars get clear-coated paint and dark glass; a patrol car with its light bar still turning and an abandoned taxi', 'An overrun checkpoint: a work light on its generator, crates and tyres', 'Brick and plaster walls get real surface relief; walls darken where they meet the street', 'Rounds leave bullet holes in the street, cover and building fronts, and no longer fly through a building after clearing low cover', 'PC High only: Low Graphics, phones and tablets are unchanged'],
  ['0.12.2 Fire Escapes', 'Iron fire escapes climb the brick fronts around the block and down the streets, with stairs zigzagging floor to floor and a drop ladder', 'Drainpipes run down the building corners', 'Some closed shops have their roll-down shutters pulled, a few tagged with graffiti'],
  ['0.12.1 Arm\'s Length', 'Horde Night waves now come on from 9 to 22 m instead of 16 to 34 m, so the fight is up close', 'Zombies no longer crowd into the camera and get sliced open: nothing on foot comes nearer than 1.2 m', 'A tighter muzzle flash on every gun', 'A shot horde zombie flashes warm for a moment instead of turning white'],
  ['0.12.0 Close Horde', 'The horde zombies near you are now the full street zombies all the way up to the front row, with real shadows, a white flash and a jolt when you hit them', 'Headshots land on the head you see, even mid-lunge or falling, and a street of 500 stays smooth'],
  ['0.11.0 Downtown', 'Tall brick buildings now line every street past the block, with lit windows and rooms behind the glass, so looking down a street shows a city', 'The buildings around the block are rebuilt in brick with shopfronts, moulded bands, trimmed windows and cornices', 'The storefronts you can blow open still work'],
  ['0.10.0 Real Streets', 'Hollis & 9th is paved with modelled streets: raised curbs with gutters, rounded corners, crosswalks, manholes and storm drains, in place of the flat painted roads', 'Wet, cracked asphalt and worn lane paint to match the night'],
  ['0.9.2 Close Up', 'Horde zombies that get close now turn into the full street zombies, with proper faces and hair, instead of the torn low-detail crowd models', 'The far crowd stays light, so Horde Night runs as smoothly as before'],
  ['0.9.1 PC First', 'Built for a PC browser now: on a desktop the game draws at your screen\'s full resolution, with sharper moon shadows, sharper road and wall textures at an angle, and the night haze pushed back so you see further down the street', 'The HUD and menus scale up on 1440p screens instead of shrinking', 'The version number no longer sits on the grenade count during play', 'Phones and iPads keep the settings they had'],
  ['0.9.0 Horde Night', 'A new mode on the title screen: Horde Night. Hold Hollis & 9th through six waves of the horde, each one down a single street, growing from 60 to 240 with runners mixed in', 'Ten seconds to get ready at the start, with a shotgun crate in the street, and heavy gun crates between waves', 'On a gaming PC up to 260 are on the street at once; the count follows your frame rate', 'A zombie pressed right against you that you can\'t hit walks back out in front after 5 seconds'],
  ['0.8.2 Heavy Metal', 'Real first-person heavy guns: a SPAS-12 for the auto shotgun and an M2 Browning for the .50 cal, in place of the old low-poly props', 'All four guns now match: Scar-H rifle, SPAS-12, M2 and M134 minigun'],
  ['0.8.1 Hollis St Station', 'Level 3: down the stairs into Hollis St Station. Fight at the turnstiles, hold the platform, and a train pulls in full of them', 'Zombies walk down the street stairs, climb over the turnstiles and benches, pour out of the train doors, and come round the corner of the service passage', 'A new kind of build: the station was laid out and lit in Blender and checked from every angle (and for flickering faces) before it went in the game'],
  ['0.8.0 Tight Grip', 'Every hit reads: the zombie flashes white, jolts back and staggers, and a hot spark bursts where the round lands', 'Kills land harder with a longer hit-stop, and bodies clear away sooner', 'Less waiting: the camera snaps to each new threat, zombies show up faster at each stop and in quick groups of two or three', 'Faster reload (0.75 s) with a bit more kick, and the game holds a steady 60 fps on fast screens'],
  ['0.6.3 Sure Start', 'If the web host drops a game file while loading, the game now retries by itself instead of sitting on Loading forever, and after three tries it offers Tap To Retry'],
  ['0.6.2 Clean Hits', 'Shots now hit the body you see: the head counts where the head really is (hunched walkers, bodies getting up), and zombies climbing over sills and fences can be hit up top', 'No more waves stuck on zombies you cannot see: a close zombie just off the edge of the screen is pushed back into view, bodies getting up do it well inside the screen, and one out of sight for 4 seconds walks back in where you can see it', 'Roads, kerbs and walls no longer flicker in the distance: the gun is drawn in its own pass, so the world gets far better depth precision'],
  ['0.6.1 Blood Gothic', 'A look of its own: every screen and the HUD now use a carved horror serif in blood red, bone white and a cold green, with blood dripping off the title', 'Buttons are carved words that light up with a red glow when you aim at them', 'The rank after each level and at the end is a big carved letter'],
  ['0.6.0 Rosie\'s Diner', 'Level 2: Rosie\'s Diner And The Back Alley. Fight through the dining room and the kitchen, then out the back door into a tight alley', 'Zombies climb in over the window sills and the serving hatch, come through the doors, and climb over the yard fences and a dumpster; the alley ends at a tall fence the horde comes over', 'Level select on the title screen, and a tally after each level (kills, headshots, accuracy, damage, rank) before the ride to the next', 'Your score carries on from level to level; health tops back up at the start of each'],
  ['0.5.1 Nobody Leaves Hollis Street', 'Dead Aim has a new name: Nobody Leaves Hollis Street', 'The Marauder now always walks in where you can see him, and comes back into view if he wanders out of sight (the last stop could stall)'],
  ['0.5.0 Big Booms', 'Cars now go up like they should: a few hits and one smokes white, a few more and it catches fire with black smoke, then it cooks off on its own (or sooner if you keep shooting)', 'The blast is much bigger: a white-hot flash, a fireball, a dust ring rolling down the street, embers, a second pop from the tank, and it throws zombies and sets off the cars beside it', 'The car is thrown into the air and spins, a wheel tears off and bounces down the street, and it lands as a blackened wreck that burns hard, then smoulders', 'Fixed walking through a fallen street lamp: lamps now always fall clear of your path'],
  ['0.4.4 Hidden Pointer', 'Mouse pointer hides once a controller or light gun is used; moving the mouse brings it back.'],
  ['0.4.3 Real Guns', 'New first-person guns with proper textures: a Scar-H rifle and an M134 minigun with its ammo belt, held like a standard FPS', 'A real muzzle flash right on the end of the barrel', 'Grenades are now screen-clearing bombs: toss one and every zombie on screen goes down', 'The controller now works the menus even when a lightgun receiver is also plugged in'],
  ['0.4.2 Real Entrances', 'Fixed a stop that could stall with no zombies left to shoot: one stuck out of sight now walks back in from a new spot', 'Zombies no longer appear out of nowhere: they step out from behind cars, barriers and walls, come in from past the edge of the screen or out of the haze, and at each stop a body or two lying in the street gets up'],
  ['0.4.1 No Arms', 'The first-person arms are gone; the gun is back how it was, with its old reload dip'],
  ['0.4.0 Steady Hands', 'Your own arms in view: Jacob\'s forearms and hands, from his 3D avatar, hold every gun', 'The rifle lifts and rolls on a reload while your hand drops to the magazine', 'The gun torch no longer glares on your arm', 'Lightgun Mode still hides the gun and the arms'],
  ['0.3.1 Fewer Pickups', 'Heavy guns only come from the crate at each stop, never from kills, and a stray round can no longer swap the gun in your hand. The next crate waits until that gun is empty', 'Health and grenades drop far less: at most one every 14 seconds (15 after you take a heavy gun), one on the street at a time'],
  ['0.3.0 Controller Support', 'Play on an Xbox or PlayStation controller: either stick moves the crosshair (gentle near the middle, fast at full tilt), RT shoots, X or LB reloads, Y or RB throws a grenade, Start pauses', 'Every menu works on the pad: A picks, B goes back. RT or A continues', 'The crosshair always shows while you use the controller, even in Lightgun Mode. The lightgun and mouse work exactly as before'],
  ['0.2.0 Arcade Pass', 'A red lock-on ring closes on any zombie about to swipe you; shoot it to stagger the swipe. Swipes now warn for 0.7 to 0.9 s and only two wind up at once', 'At most eight zombies at once (the horde stays a horde), the camera moves at a steady speed between stops, and your own guns no longer shake the view', 'Getting hit breaks your combo; a rank (S to D) at the end', 'Faster: a night haze closes at 62 m and nothing past it is drawn, rooftop clutter the street never sees is gone, and the moon shadows redraw every other frame (about 40% fewer draw calls)'],
  ['0.1.0 First Night', 'An on-rails zombie shooter on the Hollis & 9th block at night: six stops, a horde and the Marauder',
    'Aim with the mouse or a lightgun. Hold the trigger for full auto; shoot off the screen or right click to reload',
    'Shoot the glowing crates for a shotgun, a .50 cal or a minigun; shoot cars to blow them up',
    'Chain hits for a combo multiplier; headshots score more; unlimited continues']
];

// ---------- the arcade state ----------
export const G = { state: 'load', score: 0, chain: 0, chainT: 0, maxMult: 1, shots: 0, hits: 0, hs: 0, kills: 0, conts: 0, stop: -1, beat: -1, phase: 'move',
  s: 0, q: [], spT: 0, beatT: 0, taken: 0, stopTaken: 0, contT: 0, boss: null, bot: SHOWCASE, manual: false, paused: false, t0: 0, speedK: 0, stopNode: null };
const SET = { lg: false, xh: true, easy: false, snd: 4, mus: 4 };
try { SET.lg = JSSGun.on; SET.xh = localStorage.getItem('da_xh') !== '0'; SET.easy = localStorage.getItem('da_easy') === '1'; for (const k of ['snd', 'mus']) { const v = localStorage.getItem('da_' + k); if (/^[0-4]$/.test(v)) SET[k] = +v } } catch (e) {}
document.documentElement.classList.toggle('sc', SHOWCASE);
if (SHOWCASE) document.documentElement.classList.add('sc-wait');

// ---------- the route (0.6.0: one per level, see levels.js): the camera's rail. A node with a stop holds the fights (beats) ----------
let LVL = LEVELS[0], ROUTE = [], STOPS = [], ROUTE_LEN = 0;
/* 0.19.0 a corner with no stop on it is walked as a curve (up to 2.4 m either side of the corner), so the ride never changes direction in one frame. PTS: the walked line as short pieces, each with its distance */
const PTS = [];
function setRoute(L) { LVL = L; ROUTE = L.route; STOPS = ROUTE.map((n, i) => n.stop ? i : -1).filter(i => i >= 0); PTS.length = 0; ROUTE_LEN = 0;
  const add = (x, z) => { const q = PTS[PTS.length - 1]; if (q) { const l = Math.hypot(x - q.x, z - q.z); if (l < 1e-4) return; ROUTE_LEN += l } PTS.push({ x, z, s: ROUTE_LEN }) };
  for (let i = 0; i < ROUTE.length; i++) { const n = ROUTE[i], p = n.p, a = ROUTE[i - 1], b = ROUTE[i + 1];
    if (n.stop || !a || !b) { add(p[0], p[1]); n.s = ROUTE_LEN; continue }
    const la = Math.hypot(p[0] - a.p[0], p[1] - a.p[1]), lb = Math.hypot(b.p[0] - p[0], b.p[1] - p[1]), c = Math.min(2.4, la * 0.48, lb * 0.48);
    const x0 = p[0] + (a.p[0] - p[0]) * c / la, z0 = p[1] + (a.p[1] - p[1]) * c / la, x1 = p[0] + (b.p[0] - p[0]) * c / lb, z1 = p[1] + (b.p[1] - p[1]) * c / lb;
    for (let k = 0; k <= 12; k++) { const t = k / 12, u = 1 - t; add(u * u * x0 + 2 * u * t * p[0] + t * t * x1, u * u * z0 + 2 * u * t * p[1] + t * t * z1); if (k === 6) n.s = ROUTE_LEN } }
  W.rail = ROUTE.map(n => n.p) }  /* world.js keeps fallen lamps off the rail */
setRoute(LEVELS.find(L => L.world === 'block') || LEVELS[0]);  /* the old street is Horde Night's ground now */ W.sight = ROUTE.filter(r => r.stop).flatMap(r => r.stop.beats.map(b => { const dx = b.look[0] - r.p[0], dz = b.look[1] - r.p[1], l = Math.hypot(dx, dz) || 1, k = Math.min(l, 9); return [r.p, [r.p[0] + dx / l * k, r.p[1] + dz / l * k]] }));
function routeAt(s, out) { s = clamp(s, 0, ROUTE_LEN); let i = 0; while (i < PTS.length - 2 && s > PTS[i + 1].s) i++; const a = PTS[i], b = PTS[i + 1], l = b.s - a.s, k = (s - a.s) / l;
  out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k; out.tx = (b.x - a.x) / l; out.tz = (b.z - a.z) / l; return out }

// ---------- the guns: the rifle never runs dry (reload only); heavy guns come from crates and go when empty ----------
const GUN = {
  /* 0.15.0 (Jacob: "This game needs to play like the others"): Steel Badge and Dead Man's Hand's gun, one shot per trigger pull. The slot keeps its old key, 'rifle' */
  rifle: { name: '.44 Magnum', mag: 8, cd: JSSGun.gap(1), dmg: 50, bd: 44, hd: 66, spread: 0, reload: 0.6, kick: 1.45, shake: 0, semi: true },
  /* 0.25.0 (Jacob: "a more high caliber auto-shotgun"): the Saiga-12. Fewer, heavier shells; each pellet goes through one body into the next */
  shotgun: { name: 'Auto Shotgun', ammo: 20, cd: 0.3, dmg: 40, hd: 26, bd: 10, pellets: 9, pierce: 1, spread: 0.055, kick: 2.3, shake: 0.09 },
  /* 0.23.0 the minigun is gone (Jacob: "it's too powerful"). bd: what one round or pellet does to the boss, so a heavy gun helps against him without ending it */
  hmg: { name: '.50 Cal', ammo: 100, cd: JSSGun.RAPID, dmg: 110, hd: 58, bd: 24, pierce: 3, spread: 0.006, kick: 1.0, shake: 0.03 }
};
const GS = { buf: 0, w: 'rifle', mag: 8, ammo: 0, cd: 0, rel: 0 };
function setGun(w) { GS.w = w; P.wpn = w; GS.cd = 0.2; GS.rel = 0; if (w === 'rifle') GS.mag = GUN.rifle.mag; else GS.ammo = GUN[w].ammo; for (const [k, v] of Object.entries(VMG)) v.g.visible = k === w; VM2.w = VM2.on && w === 'rifle'; vmSwap = 0.35; fitArms(); hudAmmo() }
function giveHeavy(w) { if (!GUN[w]) return; setGun(w); snd('rack', { vol: 0.9 }); banner(GUN[w].name, GUN[w].ammo + (w === 'shotgun' ? ' Shells' : ' Rounds')) }

// ---------- input: the cursor IS the aim (mouse, lightgun or touch). Off-screen shots reload ----------
const AIM = { x: innerWidth / 2, y: innerHeight * 0.55, down: false, out: false, fresh: false, md: false, mt: -1e9 };
/* 0.25.0 (Jacob: "can shots off the top and bottom of the screen fire the grenade, and off the sides reload?"): over the top throws a grenade, the sides and the bottom reload. The bottom reloads because the
   ones at your feet stand low on the screen, and a near miss there would waste a grenade. A corner counts as a side. In a window the band is wider, since a mouse leaves the page there */
const edge = (x, y) => { const m = document.fullscreenElement ? 2 : 8; return x <= m || x >= innerWidth - 1 - m || y >= innerHeight - 1 - m ? 'side' : y <= m ? 'top' : '' };
/* 0.15.2 one hand on the crosshair at a time (Jacob: "broken controls"). Steam's desktop layout sends the same controller out twice, as a
   controller and as a mouse and keyboard: one pull fired twice, the crosshair jumped between two places, and Start paused and unpaused.
   While a stick is tilted the mouse is its echo and is ignored; a press seen both ways counts once; a mouse that really moves takes over */
const ECHO = 220;
addEventListener('pointermove', e => {
  if (e.isTrusted && e.pointerType === 'mouse' && G.state === 'play') {
    if (performance.now() - PADS.stickT < ECHO || padNow().tilt) return;
    if (PADS.on) { PADS.mv += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); if (PADS.mv < 6) return }
  }
  if (e.isTrusted) padOff();
  AIM.x = e.clientX; AIM.y = e.clientY; AIM.out = edge(e.clientX, e.clientY) });
addEventListener('pointerdown', e => {
  unlock();
  if (G.state === 'play' && !G.paused && e.isTrusted && e.pointerType === 'mouse') {
    if (e.button === 0 && (PADS.fire || performance.now() - PADS.fireT < ECHO || padNow().fire)) return;  /* the controller's own trigger, seen again as a click */
    if (!PADS.on) { AIM.x = e.clientX; AIM.y = e.clientY; AIM.out = edge(e.clientX, e.clientY) }
  } else { AIM.x = e.clientX; AIM.y = e.clientY; AIM.out = edge(e.clientX, e.clientY); if (e.isTrusted) padOff() }
  if (G.state === 'cont' && e.button === 0 && !e.target.closest('.btn')) { doContinue(); return }
  if (G.state !== 'play' || G.paused) return;
  /* 0.14.0 one trigger (Jacob, 21 Dec): the trigger is the only button. A shot off the screen still tops the rifle up */
  if (e.button !== 0) { e.preventDefault(); return }
  if (e.pointerType === 'touch') { const r = $('gw').getBoundingClientRect(); if (e.clientX > r.left - 14 && e.clientX < r.right + 14 && e.clientY > r.top - 14 && e.clientY < r.bottom + 14) { throwNade(); return } }  /* a finger has no off-screen: tap the grenade */
  if (AIM.out === 'top') { throwNade(); return }
  if (AIM.out) { startReload(); return }
  AIM.md = AIM.down = true; AIM.fresh = true; AIM.mt = performance.now()
});
addEventListener('pointerup', e => { if (e.button === 0) { AIM.md = false; AIM.down = PADS.fire } });
addEventListener('pointercancel', () => { AIM.md = false; AIM.down = PADS.fire });
document.addEventListener('mouseleave', () => { if (!PADS.on) AIM.out = AIM.out || 'side' });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('auxclick', e => e.preventDefault());
let escT = -1e9;
/* a key that arrives with a controller button is Steam's copy of that button */
addEventListener('keydown', e => { if (!e.isTrusted) return; if (performance.now() - PADS.btnT < ECHO || padNow().btn) { e.preventDefault(); e.stopImmediatePropagation() } else padOff() }, true);
addEventListener('keydown', e => {
  if (e.repeat) return; const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') { if (sheet()) return; if (G.state === 'play') { escT = performance.now(); G.paused ? resume() : pause() } return }
  if (G.state !== 'play' || G.paused) return;
  if (k === 'r') startReload(); if (k === 'g' || k === 'q') throwNade();
});
addEventListener('blur', () => { AIM.md = AIM.down = false; if (G.state === 'play' && !G.paused && !G.bot) pause() });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !G.paused && !G.bot) pause() });

// ---------- game controller: the sticks steer the crosshair (like the bot drives AIM), RT shoots ----------
// Menus use the Studio Pad Kit (jss-pad.js). The pad only takes over while it was the last thing used: a mouse,
// lightgun, touch or key hands control straight back. Attract demos (#showcase) never read the pad.
const PADS = { on: false, prev: [], fire: false, stickT: -1e9, btnT: -1e9, fireT: -1e9, mv: 0, seen: {} };
function getPad() {
  if (SHOWCASE) return null;
  if (window.JSSPAD) return JSSPAD.pad();
  const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of ps) if (g && g.connected) return g; return null;
}
/* a button that is down, or a stick that is off centre, when a pad first shows up counts only once it has moved: a stuck pad can't hold the aim */
function readPad(gp) { const s = PADS.seen[gp.index] || (PADS.seen[gp.index] = { up: [], ok: [], a0: [...gp.axes] });
  const held = gp.buttons.map((b, i) => { const d = b.pressed || b.value > 0.5; if (!d) s.up[i] = true; return d && !!s.up[i] });
  const ax = i => { const v = gp.axes[i] || 0; if (!s.ok[i] && (Math.abs(s.a0[i] || 0) < 0.3 || Math.abs(v) < 0.15 || Math.abs(v - s.a0[i]) > 0.25)) s.ok[i] = true; return s.ok[i] ? v : 0 };
  const b7 = gp.buttons[7]; return { held, l: stick(ax(0), ax(1)), r: stick(ax(2), ax(3)), rt: !!(b7 && s.up[7] && (b7.pressed || b7.value > 0.35)) } }
/* the pad as it is this moment, for telling a real mouse or key from Steam's copy */
function padNow() { const gp = getPad(); if (!gp) return { tilt: false, btn: false, fire: false }; const p = readPad(gp); return { tilt: !!(p.l[0] || p.l[1] || p.r[0] || p.r[1]), btn: p.rt || p.held.some(Boolean), fire: p.rt } }
function padOff() { if (!PADS.on) return; PADS.on = false; JSSGun.pad(false); if (PADS.fire) { PADS.fire = false; AIM.down = AIM.md } document.documentElement.classList.remove('padxh') }
function stick(x, y) { const m = Math.hypot(x, y), dz = 0.18; if (m < dz) return [0, 0]; const n = Math.min(1, (m - dz) / (1 - dz)), v = 0.25 * n + 2 * n * n * n; return [x / m * v, y / m * v] }  // screen heights per second: fine near the centre, fast at full tilt
function stepPad(rdt) {
  const gp = getPad(); if (!gp) { padOff(); PADS.prev = []; return }
  const { held, l, r, rt } = readPad(gp), now = performance.now(), edge = i => held[i] && !PADS.prev[i], tilt = l[0] || l[1] || r[0] || r[1];
  if (tilt) PADS.stickT = now; if (rt || held.some(Boolean)) PADS.btnT = now;
  if (tilt || held.some((h, i) => h && !PADS.prev[i])) { PADS.mv = 0; if (!PADS.on) { PADS.on = true; JSSGun.pad(true); document.documentElement.classList.add('padxh') } }
  if (edge(9) && now - escT > ECHO) {   // Start: pause and resume (the kit leaves Start to us), or start from the title
    if (sheet()) ; else if (G.state === 'play' && !G.bot) G.paused ? resume() : pause();
    else if (G.state === 'title' && $('bPlay').style.display !== 'none') { unlock(); start() }
  }
  if (PADS.on && G.state === 'play' && !G.paused && !G.bot) {
    const dt = Math.min(0.05, rdt), sp = innerHeight * dt;
    if (tilt) { AIM.x = clamp(AIM.x + (l[0] + r[0]) * sp, 3, innerWidth - 4); AIM.y = clamp(AIM.y + (l[1] + r[1]) * sp, 3, innerHeight - 4); AIM.out = false }
    if (rt && !PADS.fire) { unlock(); PADS.fireT = now; AIM.down = true; if (now - AIM.mt > ECHO) AIM.fresh = true } else if (!rt && PADS.fire) { PADS.fireT = now; AIM.down = AIM.md }
    PADS.fire = rt;
    /* 0.14.0: RT is the only button in play; reloads and grenades happen on their own */
  } else if (G.state === 'cont' && edge(7)) doContinue();   // shoot to continue
  else if (PADS.fire) { PADS.fire = false; AIM.down = AIM.md }
  PADS.prev = held;
}
window.JSS_PAD = {
  sheet: () => sheet(),
  playing: () => G.state === 'play' && !G.paused || G.state === 'load',   /* 0.37.3 the loading card too: the menu is still there under it, so its glowing ring stayed on top of the card */
  start: () => {},   // stepPad() handles Start
  anyA: () => { if (G.state === 'cont') doContinue() },
  back: () => {
    if (sheet()) return true;
    if (G.state === 'play' && G.paused) { resume(); return true }
    return true;   // the title, continue and end screens have nothing to go back to
  }
};

let NEAR = 12;
// ---------- the view: a first-person camera on the rail, the gun in hand, a torch on the gun ----------
const EYE = 1.6, /* 0.38.0 (Jacob: "the camera at times is much taller than the zombie, should be consistent height") the one standing eye height, level with a grown zombie's eyes. No fight sets its own any more */ VIEW = { x: 0, z: 0, tx: 0, tz: -1, lx: 0, ly: 1.4, lz: -10, yw: Math.PI, yv: 0, pt: 0, off: 0, lean: 0, sp: 0, bob: 0, kick: 0, fov: 60, h: 1.62, dl: 0, sx: 0, sz: 0, sv: 0, cp: 0, ck: 1, bt: 0 };
function fitFPS() { cam.near = 0.25; cam.far = LV.cur === 'dawn' ? 170 : DESK ? 78 : 66; /* the garage roof looks out over the city */ const a = innerWidth / innerHeight; const w = (1.78 / Math.max(1.2, a)) ** 0.45;
  /* 0.14.0 arcade size: 56 to 47 degrees, as Dead Man's Hand. The held gun keeps its old 56 degree view (VMR.fov), so it doesn't grow */
  cam.fov = clamp(44 * w, 40, 60); VMR.fov = clamp(56 * w, 50, 72); VIEW.fov = cam.fov; cam.updateProjectionMatrix();
  const ds = document.documentElement.style; ds.setProperty('--lk', Math.max(1, innerHeight / 540).toFixed(3)); ds.setProperty('--xs', (1.25 * Math.max(1, innerHeight / 1080)).toFixed(3)) }
addEventListener('resize', fitFPS); fitFPS();
const VMP = [0.14, -0.15, -0.2];  // where the held gun sits in front of the eye: close and low, so only the hands and a little forearm show
/* 0.35.0 (Jacob: "the guns all need to be lower, to match the perspective of the pistol. Top half of the gun only, nowhere visible where a hand would be"): how far each long gun drops, [always, more as you aim up, more as you aim down] */
const VMD = { shotgun: [0.095, 0.07, -0.05], hmg: [0.06, 0.08, -0.1] };
const VM = new THREE.Group(), VMH = new THREE.Group(), VMG = {}; let vmSwap = 0, vmFlash = null;
/* 0.4.3 (Jacob: "The gun muzzle flash is bad"): a real front-on muzzle flash (16 frames of flame prongs, from the CC BY
   "Machine Gun Muzzle Flash Test effect" on Sketchfab) in place of the drawn star; a random frame and roll each shot */
const FLASHT = new THREE.TextureLoader().load('assets/fx3/muzzle_star.webp'); FLASHT.colorSpace = THREE.SRGBColorSpace; FLASHT.repeat.set(0.25, 0.25);
/* 0.4.3 (Jacob: "The textures for the guns need to be better... FPS best practices"): first-person gun models made for a viewmodel,
   with their own normal maps, from Sketchfab (CC BY, see CREDITS.md): the Scar-H for the rifle.
   fpGroup turns the longest axis to +X with the muzzle at +X, and puts the tip at the bore centre of the barrel's very end, measured
   from the mesh, so the flash sits on the muzzle */
const FPG = {}; const loadFP = () => Promise.all([['hands', 'assets/fp/fp_44.glb'], ['shotgun', 'assets/fp/fp_saiga.glb'], ['hmg', 'assets/fp/fp_m2.glb']].map(([k, u]) => opt(u, true).then(g => { if (g) FPG[k] = k === 'hands' ? g : g.scene })));
function fpGroup(scene, grip = 0.3, roll = 0, flat = false) {
  const gun = scene.clone(true), a = new THREE.Group(), g2 = new THREE.Group(); a.add(gun); g2.add(a); g2.updateMatrixWorld(true);
  const pts = []; gun.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)) });
  /* align the gun's own axes (principal components of its vertices): the longest is the barrel, the next is up */
  const c = new THREE.Vector3(); for (const p of pts) c.add(p); c.divideScalar(pts.length);
  const C = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const p of pts) { const d = [p.x - c.x, p.y - c.y, p.z - c.z]; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) C[r * 3 + q] += d[r] * d[q] }
  const eig = skip => { let v = new THREE.Vector3(0.31, 0.53, 0.79); for (let k = 0; k < 80; k++) { v = new THREE.Vector3(C[0] * v.x + C[1] * v.y + C[2] * v.z, C[3] * v.x + C[4] * v.y + C[5] * v.z, C[6] * v.x + C[7] * v.y + C[8] * v.z); for (const s of skip) v.addScaledVector(s, -v.dot(s)); v.normalize() } return v };
  const e1 = flat ? new THREE.Vector3(1, 0, 0) : eig([]), e2 = flat ? new THREE.Vector3(0, 1, 0) : eig([e1]), e3 = new THREE.Vector3().crossVectors(e1, e2);
  const M = new THREE.Matrix4().makeBasis(e1, e2, e3).transpose(), q = new THREE.Quaternion().setFromRotationMatrix(M);
  for (const p of pts) p.sub(c).applyQuaternion(q);
  const turn = (axis) => { const r = new THREE.Quaternion().setFromAxisAngle(axis, Math.PI); q.premultiply(r); for (const p of pts) p.applyQuaternion(r) };
  let b = new THREE.Box3().setFromPoints(pts), L = b.max.x - b.min.x;
  /* the muzzle is the thin end (compare the height of the last 6% at each end); it goes to +X */
  const span = (lo, hi) => { let y0 = 1e9, y1 = -1e9; for (const p of pts) if (p.x >= lo && p.x <= hi) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) } return y1 - y0 };
  if (span(b.max.x - L * 0.06, b.max.x) > span(b.min.x, b.min.x + L * 0.06)) { turn(new THREE.Vector3(0, 1, 0)); b = new THREE.Box3().setFromPoints(pts) }
  /* the bore sits high on a gun and the grip and magazine hang below the middle: the muzzle end's centre goes above the centroid */
  const endY = () => { const e = pts.filter(p => p.x > b.max.x - L * 0.04); return e.reduce((s, p) => s + p.y, 0) / e.length };
  if (!flat && endY() < 0) turn(new THREE.Vector3(1, 0, 0));
  if (roll) turn(new THREE.Vector3(1, 0, 0));  /* per-model correction, checked on screen */
  b = new THREE.Box3().setFromPoints(pts);
  const e = pts.filter(p => p.x > b.max.x - L * 0.02), ty = e.reduce((s, p) => s + p.y, 0) / e.length, tz = e.reduce((s, p) => s + p.z, 0) / e.length;
  /* the hold point (where the old rifle's grip sat) at the origin */
  const ox = b.min.x + L * grip, oy = (b.min.y + b.max.y) / 2, oz = flat ? tz : (b.min.z + b.max.z) / 2;  /* the ammo box hangs off one side */
  a.quaternion.copy(q); a.position.copy(c).applyQuaternion(q).negate().sub(new THREE.Vector3(ox, oy, oz));
  const tip = new THREE.Object3D(); tip.position.set(b.max.x - ox, ty - oy, tz - oz); g2.add(tip);
  gun.traverse(o => { if (o.isMesh) o.castShadow = true });
  return { g: g2, tip };
}
function buildVM() {
  S.add(cam); VMR.rig.add(VM); VMR.root = VM; VM.add(VMH); VMH.rotation.order = 'YXZ'; VMH.rotation.y = Math.PI / 2;  // the guns are built barrel-along +X; this turns them to face -Z
  /* 0.25.0 no relief from the picture on a held gun: that is for walls, and this close it turned scratches into grain */
  if (FPG.shotgun) FPG.shotgun.traverse(o => { if (o.isMesh) { const m = o.material; m.defines = { ...m.defines, NO_RELIEF: '' }; m.color.setScalar(1.7); m.envMapIntensity = 2; m.needsUpdate = true } });
  const add = (k, o, len) => { if (!o) return; const g = o.g; g.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 5 } });
    const b = new THREE.Box3().setFromObject(g), L = b.max.x - b.min.x; if (L > 0) g.scale.multiplyScalar(len / L); g.visible = k === 'rifle'; VMH.add(g);
    const bolt = g.getObjectByName('bolt'), belt = g.getObjectByName('belt'); VMG[k] = { belt, by: belt ? belt.position.y : 0, g, tip: o.tip, bolt, bx: bolt ? bolt.position.x : 0, bt: 0 } };
  if (FPG.hands) buildVM2(FPG.hands); else add('rifle', rifleGroup(), 0.7);
  /* the auto shotgun (Saiga-12) and the .50 cal (M2 Browning), both built barrel along +X so their axes are taken as they are. Sketchfab, CC BY (see CREDITS.md): [hold point, roll, length, slide back, flat] */
  const FPK = { shotgun: [0.29, 0, 0.8, -0.04, true], hmg: [0.22, 0, 0.85, 0.06, true] };
  for (const k of ['shotgun', 'hmg']) if (FPG[k]) { const f = FPK[k]; add(k, fpGroup(FPG[k], f[0], f[1], f[4]), f[2]); VMG[k].g.position.x = f[3] } else if (GUNS[k]) add(k, prefitGroup(k), 0.6);
  /* 0.25.0 (Jacob: "make sure pickup weapon models match the FPS ones"): the gun turning over the street is the one you will hold */
  { const v = VMG.hmg, x = v && v.g.getObjectByName('box'); if (v) v.g.position.y -= 0.035; if (x) { x.position.y -= 0.05; x.scale.multiplyScalar(0.8) } }  /* 0.26.0 the ammo box stood where the nearest of them do */
  for (const k of ['shotgun', 'hmg']) if (FPG[k]) PKG[k] = fit(fpGroup(FPG[k], FPK[k][0], FPK[k][1], FPK[k][4]).g, 1.6);
  // a warm fill that only reaches the gun (2 m): the night street leaves a held gun black
  const fill = VMR.fill = new THREE.PointLight(0xffd2a0, 1.1, 2.2, 2); fill.position.set(0.25, 0.35, 0.25); VM.add(fill);
  /* 0.14.0 Steel Badge's muzzle flash: a small star just ahead of the bore, a white-hot core, a forward flame cone, a warm glow and a real
     light on the gun, popping open and fading over 50 to 65 ms */
  const F = vmFlash = new THREE.Group(); F.visible = false; F.userData = { t: 0, d: 0.06, s: 0.1 }; VM.add(F);
  const spr = (map, color, ro) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })); o.renderOrder = ro; o.frustumCulled = false; F.add(o); return o };
  const U = F.userData; U.glow = spr(glowTex, 0xff8a30, 8); U.star = spr(FLASHT, 0xffffff, 9); U.core = spr(glowTex, 0xfff4d8, 10); U.star.position.z = -0.02;
  { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 256, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(0.25, 'rgba(255,210,90,0.95)'); gr.addColorStop(0.65, 'rgba(255,120,30,0.55)'); gr.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(32, 256); g.bezierCurveTo(-4, 190, 14, 80, 32, 0); g.bezierCurveTo(50, 80, 68, 190, 32, 256); g.fill(); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0); geo.rotateX(-Math.PI / 2);
    U.cone = new THREE.Group(); for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(geo, m); p.rotation.z = i * Math.PI / 2; p.renderOrder = 9; p.frustumCulled = false; U.cone.add(p) } F.add(U.cone) }
  U.light = new THREE.PointLight(0xffa050, 0, 1.4, 2); VM.add(U.light);  /* always in the scene, so firing never recompiles a shader */
  VM.visible = !SET.lg;  /* 0.4.1: first-person arms taken out (Jacob: busted); the code below stays unused */
}
// ---------- first-person arms (0.4.0): Jacob's own forearms, hands and T-shirt sleeves, cut from his avatar by
// Game Assets/Models/People/Jacob Character/Tools/fp_arms.py. The GLB is in the rifle's frame: right fist at the origin,
// left fist on the handguard, +X the barrel; his head sits at this camera, so the shoulders stay behind the eye.
// Clips: Aim (held) and Reload (left hand to the magazine, out, in, seat it), scrubbed by GS.rel so it fits any reload time.
// One arms transform for every gun (the rifle's: right fist on the pistol grip at VMH (-0.17, -0.045), 0.253 scale; the body is
// baked so its head sits at this camera). Each heavy gun is shifted so its own grip lands in that fist, and the left hand is
// nudged onto its handguard by a small two-bone IK. grip/fore: measured from the models, VMH units, before the shift.
const ARMS = { root: null, mix: null, aim: null, rel: null, dur: 1, tone: 0.72, at: [-0.168, -0.052, 0], scale: 0.253, span: [0.32, 0.12],
  grip: { rifle: [-0.17, -0.045], shotgun: [-0.16, -0.02], hmg: [-0.02, -0.03] },
  fore: { shotgun: [0.19, 0.026], hmg: [0.26, 0.05] }, reach: {}, bones: null };
let ARMS_G = null; const loadArmsGLB = () => opt('assets/fp/jacob_arms.glb').then(g => { ARMS_G = g });  // loaded with the boot assets
function attachArms() {
  // heavy guns: slide each so its grip sits where the rifle's does, and work out how far the left hand must move
  const RG = ARMS.grip.rifle;
  for (const k in VMG) { const gp = ARMS.grip[k], f = ARMS.fore[k]; if (k === 'rifle' || !gp) continue; const dx = RG[0] - gp[0], dy = RG[1] - gp[1];
    VMG[k].g.position.x += dx; VMG[k].g.position.y += dy;
    if (f) ARMS.reach[k] = [f[0] + dx - (RG[0] + ARMS.span[0]), f[1] + dy - (RG[1] + ARMS.span[1])] }
  const g = ARMS_G; if (!g) return; const r = g.scene;
  r.traverse(m => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = 5; m.material.color.setScalar(ARMS.tone) } });  // the gun's fill light sits right by the forearms
  ARMS.root = new THREE.Group(); ARMS.root.add(r); VMH.add(ARMS.root); ARMS.root.position.fromArray(ARMS.at); ARMS.root.scale.setScalar(ARMS.scale);
  ARMS.mix = new THREE.AnimationMixer(r); const clip = n => g.animations.find(a => a.name === n), bone = n => r.getObjectByName(n);
  ARMS.bones = { arm: bone('LeftArm'), fore: bone('LeftForeArm'), hand: bone('LeftHand') };
  ARMS.aim = ARMS.mix.clipAction(clip('Aim')); ARMS.rel = ARMS.mix.clipAction(clip('Reload')); ARMS.dur = clip('Reload').duration;
  for (const a of [ARMS.aim, ARMS.rel]) { a.play(); a.paused = true } stepArms() }
function fitArms() {}  // (kept for setGun: the arms no longer change per gun)
const _ia = new THREE.Vector3(), _ib = new THREE.Vector3(), _ic = new THREE.Vector3(), _it = new THREE.Vector3(), _iu = new THREE.Vector3(), _iq = new THREE.Quaternion(), _iq2 = new THREE.Quaternion(), _ih = new THREE.Quaternion();
function setWorldQ(o, q) { o.parent.getWorldQuaternion(_iq2); o.quaternion.copy(_iq2.invert().multiply(q)); o.updateMatrixWorld(true) }
function leftReach(d) {  // move the left wrist by d (VMH units) with two-bone IK; the hand keeps its world rotation
  const B = ARMS.bones; if (!B || !B.arm || !B.fore || !B.hand) return; VM.updateMatrixWorld(true);
  const S = B.arm.getWorldPosition(_ia), E = B.fore.getWorldPosition(_ib), W = B.hand.getWorldPosition(_ic); B.hand.getWorldQuaternion(_ih);
  const T = VMH.localToWorld(VMH.worldToLocal(_it.copy(W)).add(_iu.set(d[0], d[1], 0)));
  const la = E.distanceTo(S), lb = W.distanceTo(E), dl = Math.min(T.distanceTo(S), (la + lb) * 0.999), dn = _iu.subVectors(T, S).normalize();
  const x = (la * la - lb * lb + dl * dl) / (2 * dl), y = Math.sqrt(Math.max(0, la * la - x * x));
  const pole = _it.subVectors(E, S); pole.addScaledVector(dn, -pole.dot(dn)).normalize();
  const En = pole.multiplyScalar(y).addScaledVector(dn, x).add(S), An = dn.multiplyScalar(dl).add(S);
  _iq.setFromUnitVectors(E.clone().sub(S).normalize(), En.clone().sub(S).normalize()); B.arm.getWorldQuaternion(_iq2); setWorldQ(B.arm, _iq.multiply(_iq2));
  const W1 = B.hand.getWorldPosition(new THREE.Vector3()), E1 = B.fore.getWorldPosition(new THREE.Vector3());
  _iq.setFromUnitVectors(W1.sub(E1).normalize(), An.clone().sub(E1).normalize()); B.fore.getWorldQuaternion(_iq2); setWorldQ(B.fore, _iq.multiply(_iq2));
  setWorldQ(B.hand, _ih) }
function stepArms() { if (!ARMS.mix) return; const p = GS.rel > 0 && GS.w === 'rifle' ? clamp(1 - GS.rel / GUN.rifle.reload, 0, 1) : -1;
  ARMS.rel.time = Math.max(0, p) * ARMS.dur; ARMS.rel.setEffectiveWeight(p >= 0 ? 1 : 0); ARMS.aim.setEffectiveWeight(p >= 0 ? 0 : 1);
  // the mixer only rewrites a bone when its clip value changes, so put back the clip pose the IK bent last frame
  const B = ARMS.bones, sv = ARMS.saved; if (sv) for (const k in sv) B[k].quaternion.copy(sv[k]);
  ARMS.mix.update(0); const d = ARMS.reach[GS.w];
  if (d && B.arm) { const s2 = ARMS.saved || (ARMS.saved = { arm: new THREE.Quaternion(), fore: new THREE.Quaternion(), hand: new THREE.Quaternion() }); for (const k in s2) s2[k].copy(B[k].quaternion); leftReach(d) } else ARMS.saved = null }
const _ndc = new THREE.Vector2(), RC = new THREE.Raycaster(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, -1);
function aimDir(sx, sy, out) { _ndc.set(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1); RC.setFromCamera(_ndc, cam); return out.copy(RC.ray.direction) }
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), yawTo = (x, z) => Math.atan2(x - VIEW.x, z - VIEW.z), _ra = {}, yawAt = s => { routeAt(s, _ra); return Math.atan2(_ra.tx, _ra.tz) };
const _bc = new THREE.Color(), _bd = new THREE.Vector3();
function stepView(dt, rdt) {
  /* 0.19.0 the view is a heading that turns like a head: it speeds up, tops out near 200 degrees a second and settles. (It used to slide a point through
     the air from the old target to the new one; when the new one was behind you that point went through your own head: a one-frame spin and a look at the floor) */
  const st = G.stopNode, b = st && G.phase === 'stop' ? st.stop.beats[Math.max(0, G.beat)] : null;
  if (VIEW.lx !== VIEW.olx || VIEW.lz !== VIEW.olz) { VIEW.yw = Math.atan2(VIEW.lx - VIEW.x, VIEW.lz - VIEW.z); VIEW.yv = 0; VIEW.pt = 0; VIEW.off = 0; VIEW.lean = 0 }  /* placed by a level start or a test */
  FRONT.on = false; let want, pitch = -0.022, soft = 0.2; const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
  if (b) { if (VIEW.beat !== b) { VIEW.beat = b; VIEW.off = 0; VIEW.none = 0 }
    const base = yawTo(b.look[0], b.look[1]); let n = 0, sum = 0, near = null, nd = 18, up = 0, face = 9, sd = 3.8, side = null, boss = false;
    for (const e of EN) { if (!e.alive || e.lie) continue; const d = Math.hypot(e.x - VIEW.x, e.z - VIEW.z); if (d > 18) continue; const y = yawTo(e.x, e.z), q = wrapA(y - VIEW.yw);
      if (Math.abs(q) < half * 0.88) face = Math.min(face, d); else if (e.type === 'boss') { sd = -1; side = y; boss = true } else if (d > 2.5 && tall(VIEW.x, VIEW.z, e.x, e.z)) continue;  /* 0.23.0 never turn to face someone behind a wall or a van: the camera filled with its side */ else if (d < sd) { sd = d; side = y } if (Math.abs(q) < half * 0.88) { if (d < 16) { n++; sum += wrapA(y - base - VIEW.off) }
        /* one standing on a car, a sill or a bin right in front of you: look up at it (its head was over the top of the screen) */
        if (d < 5 && e.c.root) { const h = e.c.root.position.y || 0; if (h > 0.2) up = Math.max(up, Math.atan((h + 1.75 - VIEW.h) / Math.max(1.2, d)) - cam.fov * Math.PI / 360 * 0.55) } }
      if (d < nd) { nd = d; near = y } }
    /* 0.35.0 (Jacob: "the camera goes nuts at the boss... spawns happen at the front of the player, or if at the sides, in a controlled event that will keep the focus steady"): in the story the view
       stays on its shot. Nobody on foot can turn it; the dead come round to the front instead (FRONT, actors.js). Only a boss moves it, and only by as much as he strays from the middle of the picture */
    if (!LVL.mode || b.horde) { let t = 0; for (const e of EN) if (e.alive && !e.lie && e.type === 'boss') { const q = wrapA(yawTo(e.x, e.z) - base), m = half * 0.5; t = clamp(Math.sign(q) * Math.max(0, Math.abs(q) - m), -1, 1) }
      VIEW.none = VIEW.side = VIEW.calm = 0; VIEW.off += (t - VIEW.off) * (1 - Math.exp(-rdt * 1.8)); if (Math.abs(VIEW.off) < 1e-4) VIEW.off = 0; FRONT.on = true; FRONT.yaw = base + VIEW.off; FRONT.half = half } else {
    /* nobody on screen but somebody close: turn to face the nearest one */
    VIEW.none = n || near === null || b.horde ? 0 : (VIEW.none || 0) + rdt; if (VIEW.none > 0.3) { VIEW.off = wrapA(near - base); VIEW.none = 0 }
    /* 0.20.0 one at your elbow, out of the picture, and nobody as close in it: turn to that one. With nobody about at all, look back to where the wave comes from */
    VIEW.side = side !== null && (boss || face > 3) && !b.horde ? (VIEW.side || 0) + rdt : 0; if (VIEW.side > (boss ? 0.35 : 0.8)) { VIEW.off = wrapA(side - base); VIEW.side = 0 }
    VIEW.calm = !n && near === null && VIEW.off ? (VIEW.calm || 0) + rdt : 0; if (VIEW.calm > 0.6) { VIEW.off = 0; VIEW.calm = 0 } }
    /* 0.14.0 the view leans a little toward whoever is still standing, too slowly to pull an aim off */
    VIEW.lean += ((n ? clamp(sum / n, -0.5, 0.5) * 0.07 : 0) - VIEW.lean) * (1 - Math.exp(-rdt * 1.1)); want = base + VIEW.off + VIEW.lean; pitch += clamp(up, 0, 0.3); if (VIEW.off && LVL.mode) soft = 0.24 }
  else { VIEW.beat = null; VIEW.off = 0; VIEW.lean *= Math.exp(-rdt * 3);
    /* walking: look at the line 4 m ahead, so the head goes into a corner before the feet; over the last 5 m turn to where the fight will be */
    routeAt(G.s + 4, _r); want = Math.hypot(_r.x - VIEW.x, _r.z - VIEW.z) > 0.6 ? yawTo(_r.x, _r.z) : Math.atan2(VIEW.tx, VIEW.tz);
    const nx = ROUTE[STOPS[G.stop + 1]]; if (nx && G.phase === 'move') { const left = nx.s - G.s, cor = yawAt(G.s); if (left < 4) want = cor; const w = clamp((5 - left) / 4, 0, 1), lk = nx.stop.beats[0].look; want += wrapA(Math.atan2(lk[0] - nx.p[0], lk[1] - nx.p[1]) - want) * w * w * (3 - 2 * w) }
    if (G.walkE && G.walkE.alive && !G.walkE.lie) { const q = wrapA(yawTo(G.walkE.x, G.walkE.z) - want); if (Math.abs(q) < 1) want += q * 0.6 } soft = 0.26 }
  /* 0.23.0 (Jacob: "there is something off about how we are making our stages"): every fight used to be seen from the same eye: same height, level, same lens, standing still.
     Now each beat is a shot. cam: the eye stays at one height (EYE), p tilt, f lens (under 1 is tighter), d metres of slow push in. back: where the light behind the dead comes from, and its colour */
  if (VIEW.rev) { const Q = VIEW.rev, e = Q.e; Q.t += rdt; if (!e.alive || Q.t >= Q.d || Q.hp - e.hp > 60 || G.state !== 'play') endReveal(); else { const k = clamp((Q.t - 0.35) / (Q.d - 0.9), 0, 1), s = k * k * (3 - 2 * k), h = e.c.t && e.c.t.h || 3, d = Math.max(3, Math.hypot(e.x - VIEW.x, e.z - VIEW.z)); want = yawTo(e.x, e.z); soft = 0.24; pitch = Math.atan((0.35 + (h * 0.86 - 0.35) * s - VIEW.h) / d) - VIEW.cp } }
  if (VIEW.fly) { want = VIEW.fly.yaw; pitch = VIEW.fly.p; soft = 0.5 }  /* 0.31.0 the lift-off */
  { const c = b && b.cam, q = 1 - Math.exp(-rdt * 1.7); VIEW.bt = b && VIEW.bt0 === b ? VIEW.bt + rdt : 0; VIEW.bt0 = b; VIEW.h += (EYE + FLOOR.y(VIEW.x, VIEW.z) - VIEW.h) * q; VIEW.cp += ((c && c.p || 0) - VIEW.cp) * q; VIEW.ck += ((VIEW.rev ? 0.62 : b ? (c && c.f || 1) * 0.94 : 1) - VIEW.ck) * (VIEW.rev || VIEW.ck > 0.88 ? q : 1 - Math.exp(-rdt * 5));  /* back to the fight's own lens before anyone can swing */
    const k = Math.min(1, VIEW.bt / 9); VIEW.dl += ((c && c.d || 0) * k * k * (3 - 2 * k) - VIEW.dl) * q; const B = b && b.back || LVL.back; BACK.col.value.lerp(B ? _bc.setRGB(...B[1]) : _bc.setRGB(0, 0, 0), q); if (B) BACK.dir.value.lerp(_bd.set(...B[0]).normalize(), q) }
  { /* critically damped turn with a top speed */ const w0 = 2 / soft, x = w0 * rdt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), mx = 3.5 * soft, c = clamp(wrapA(VIEW.yw - want), -mx, mx), goal = VIEW.yw - c, tmp = (VIEW.yv + w0 * c) * rdt;
    VIEW.yv = (VIEW.yv - w0 * tmp) * ex; VIEW.yw = wrapA(goal + (c + tmp) * ex) }
  VIEW.pt += (pitch - VIEW.pt) * (1 - Math.exp(-rdt * 4));
  VIEW.lx = VIEW.olx = VIEW.x + Math.sin(VIEW.yw) * 12; VIEW.lz = VIEW.olz = VIEW.z + Math.cos(VIEW.yw) * 12; VIEW.ly = VIEW.h + Math.tan(VIEW.pt + VIEW.cp) * 12;
  // shake (trauma squared), recoil kick, a walking bob while the rail moves
  CAM.trauma = Math.max(0, CAM.trauma - rdt * 1.6); const s = CAM.trauma * CAM.trauma, t = CLOCK.t * 31;
  const sx = s * 0.16 * (Math.sin(t * 1.3) + Math.sin(t * 2.9) * 0.5), sy = s * 0.12 * Math.cos(t * 1.7);
  const by = Math.sin(VIEW.bob * 2) * 0.035 * G.speedK, bx = Math.cos(VIEW.bob) * 0.025 * G.speedK;
  VIEW.kick *= Math.exp(-rdt * 14);
  const hx = Math.sin(CLOCK.t * 0.73) * 0.022, hy = Math.sin(CLOCK.t * 1.13 + 1) * 0.012;  /* held by a person, not bolted down */
  /* 0.31.0 the arrival: each level opens from higher up and comes down to your eyes as you start to walk */
  /* 0.37.0 you go down and get up again: the view used to drop a metre and roll in one frame, and jump back in one frame */
  VIEW.dk = clamp((VIEW.dk || 0) + (P.dead ? rdt / 0.55 : -rdt / 0.8), 0, 1); const DK = P.dead ? 1 - (1 - VIEW.dk) ** 2 : VIEW.dk * VIEW.dk * (3 - 2 * VIEW.dk);
  let up0 = 0; if (VIEW.arr > 0) { VIEW.arr = Math.max(0, VIEW.arr - rdt / 3.4); const k = VIEW.arr, s = k * k * (3 - 2 * k); up0 = s * (LVL.arrive || 0); if (!VIEW.arr) letterbox(false) }
  cam.position.set(VIEW.x + bx + sx + hx + Math.sin(VIEW.yw) * VIEW.dl, VIEW.h + up0 + by + sy + hy + - 0.9 * DK, VIEW.z + Math.cos(VIEW.yw) * VIEW.dl);
  cam.lookAt(VIEW.lx, VIEW.ly + VIEW.kick * 0.5 - 1.2 * DK, VIEW.lz);
  if (VIEW.fly) { const F = VIEW.fly; cam.position.set(F.x + hx, F.y + hy, F.z); cam.lookAt(F.x + Math.sin(VIEW.yw) * 12, F.y + Math.tan(VIEW.pt) * 12, F.z + Math.cos(VIEW.yw) * 12) }
  { const yaw = VIEW.yw; let dy = yaw - (VIEW.yaw ?? yaw); dy = Math.atan2(Math.sin(dy), Math.cos(dy)) / Math.max(rdt, 1e-3); VIEW.yaw = yaw; VIEW.bank = (VIEW.bank || 0) + (clamp(dy * 0.05, -0.035, 0.035) - (VIEW.bank || 0)) * (1 - Math.exp(-rdt * 5)) }  /* 0.14.0 banks into a turn */
  /* 0.15.0 the view follows the crosshair a little, up to 2.9 degrees each way (Steel Badge) */
  { const nx = G.state === 'play' ? clamp(AIM.x / innerWidth * 2 - 1, -1, 1) : 0, ny = G.state === 'play' ? clamp(AIM.y / innerHeight * 2 - 1, -1, 1) : 0, q = 1 - Math.exp(-rdt * 5); VIEW.swx = (VIEW.swx || 0) + (nx - (VIEW.swx || 0)) * q; VIEW.swy = (VIEW.swy || 0) + (ny - (VIEW.swy || 0)) * q; cam.rotateY(-VIEW.swx * 0.05); cam.rotateX(-VIEW.swy * 0.022) }
  cam.rotateZ(s * 0.03 * Math.sin(t * 2.3) + 0.25 * DK + VIEW.bank);
  // shot cam: slow motion and a punch-in
  if (CAM.shot > 0) { CAM.shot -= rdt; if (CAM.shot <= 0) document.documentElement.classList.remove('shot') }
  const f = VIEW.fov * VIEW.ck * (CAM.shot > 0 ? 0.86 : 1); if (Math.abs(cam.fov - f) > 0.05) { cam.fov += (f - cam.fov) * (1 - Math.exp(-rdt * 10)); cam.updateProjectionMatrix() }
  cam.updateMatrixWorld();
  CAM.x = VIEW.x; CAM.z = VIEW.z;  // sound positions are heard from here
  // the gun points at the cursor
  aimDir(AIM.x, AIM.y, _d); { const tv = Math.tan((VMR.fov || cam.fov) * Math.PI / 360); _p.set((AIM.x / innerWidth * 2 - 1) * tv * cam.aspect, (1 - AIM.y / innerHeight * 2) * tv, -1).normalize() }  /* 0.14.0 the gun has its own view angle, so its barrel is aimed in that view */
  _q.setFromUnitVectors(FWD, _p); VM.quaternion.slerp(_q, 1 - Math.exp(-rdt * 18));
  vmSwap = Math.max(0, vmSwap - rdt);
  const rl = GS.rel > 0 ? Math.sin(Math.min(1, 1 - GS.rel / GUN.rifle.reload) * Math.PI) : 0;
  const dr = VMD[GS.w] || [0, 0, 0], ay = 1 - AIM.y / innerHeight * 2;
  VM.position.set(VMP[0] + bx * 0.4, VMP[1] - dr[0] - Math.max(0, ay) * dr[1] - Math.max(0, -ay) * dr[2] - vmSwap * 0.9 - rl * 0.14 + by * 0.4, VMP[2] + VIEW.kick * 0.05);
  VMH.rotation.z = rl * 0.7; VMH.rotation.x = -rl * 0.5;
  { const v = VMG[GS.w]; if (v && v.bt > 0) { v.bt = Math.max(0, v.bt - rdt / (v.bolt ? 0.13 : 0.09)); const s = v.bt > 0 ? Math.sin((1 - v.bt) * Math.PI) : 0; if (v.bolt) v.bolt.position.x = v.bx - 0.085 * s; if (v.belt) v.belt.position.y = v.by + 0.006 * s } }  /* 0.25.0 the bolt runs back and home on every shell; the belt jumps on every round */
  stepFlash(rdt); VM2.env = LOOK.env || null; stepVM2(rdt, AIM, VIEW, vmSwap, GS.rel > 0 ? 1 - GS.rel / GUN.rifle.reload : 0, GS.mag <= 0);
  // the torch rides the gun and lights where you aim
  const tch = W.torch; if (tch) { tch.position.set(cam.position.x, cam.position.y - 0.25, cam.position.z).addScaledVector(_d, 0.75);  /* starts past the hands: from under the eye it blew the forearms out white */ tch.target.position.copy(cam.position).addScaledVector(_d, 18); tch.target.updateMatrixWorld(); let nd = 12; for (const e of EN) if (e.alive) { const d = Math.hypot(e.x - cam.position.x, e.z - cam.position.z); if (d < nd) nd = d } NEAR += (nd - NEAR) * 0.06; tch.intensity = P.dead ? 0 : 44 * clamp((NEAR - 1.2) / 8, 0.2, 1)  /* 0.16.0 eases down for anything close, the way an eye would, so skin keeps its colour */ }
}
function stepFlash(rdt) { const U = vmFlash.userData; if (!vmFlash.visible) return; U.t -= rdt; const k = Math.max(0, U.t / U.d), o = 1 - k;
  U.star.material.opacity = Math.min(1, k * 1.6); U.star.scale.setScalar(U.s * (0.85 + o * 0.45)); U.core.material.opacity = k; U.core.scale.setScalar(U.s * 0.45 * (1 - o * 0.5));
  U.glow.material.opacity = 0.45 * k; U.glow.scale.setScalar(U.s * (2.6 + o)); U.cone.scale.set(U.s * 0.55, U.s * 0.55, U.s * (1.5 + o * 0.8)); U.cone.children[0].material.opacity = k; U.light.intensity = 3 * k * k;
  if (U.t <= 0) { vmFlash.visible = false; U.light.intensity = 0 } }
function popFlash() { if (VM2.w) return vm2Fire(); const U = vmFlash.userData, v = VMG[GS.w]; if (v) v.bt = 1; vmFlash.visible = true; U.d = U.t = rnd(0.05, 0.065); U.s = { shotgun: 0.19, hmg: 0.15, rifle: 0.11 }[GS.w] * rnd(0.9, 1.1); U.star.material.rotation = rnd(0, 6.28); U.cone.rotation.z = rnd(0, 1.57);
  const f = (Math.random() * 15) | 0; FLASHT.offset.set((f % 4) * 0.25, 0.75 - ((f / 4) | 0) * 0.25);
  if (v) { v.tip.updateMatrixWorld(true); vmFlash.position.copy(VM.worldToLocal(v.tip.getWorldPosition(_p))); U.light.position.copy(vmFlash.position); U.light.position.z += 0.06 } }
function muzzleWorld(out) { if (VM2.w && VM.visible) { vm2Muzzle(out); out.z = 0.5; out.unproject(cam).sub(cam.position).normalize(); return out.multiplyScalar(0.7).add(cam.position) } const v = VMG[GS.w]; if (!v || !VM.visible) return out.copy(cam.position).addScaledVector(_d, 0.6).setY(cam.position.y - 0.2); v.tip.updateMatrixWorld(true); return v.tip.getWorldPosition(out) }

// ---------- shooting: hitscan from the camera through the cursor; generous bodies, a light aim assist ----------
const _o = new THREE.Vector3(), _dir = new THREE.Vector3(), _mz = new THREE.Vector3(), _sp = new THREE.Vector3();
/* 0.6.2 hit zones follow the body you see: the body cylinder starts at the feet's real height (a zombie climbing a sill or fence is
   lifted up to 2 m) and reaches the head bone; the head is a sphere on the head bone itself (hunched walkers, lunges, bodies getting up) */
const _hv = new THREE.Vector3(), _pb = new THREE.Vector3();
function headBone(e) { const c = e.c; if (!c) return null; if (c.hb === undefined) { let hd = null; if (c.m) c.m.traverse(o => { if (!hd && o.isBone && /(^|rig|:)Head$/.test(o.name)) hd = o }); c.hb = hd } return c.hb }
function bodyHit(e, o, d) {
  if (!e.alive) return null; const boss = e.type === 'boss', r = (e.r * 1.45 + 0.16) * (boss ? 1 : 1 + (DIFF.hit - 1) * 0.6), y0 = e.c && e.c.root ? e.c.root.position.y || 0 : 0, hb = boss ? null : headBone(e);
  let hy = y0 + (boss ? 3.2 : 1.78) * 0.9; if (hb) { hb.getWorldPosition(_hv); hy = _hv.y }
  const top = hb ? hy + 0.22 : y0 + (boss ? 3.2 : 1.3);
  let best = null;
  if (hb) { const dl = d.lengthSq(), th = ((_hv.x - o.x) * d.x + (_hv.y - o.y) * d.y + (_hv.z - o.z) * d.z) / dl;
    if (th > 0.3) { const qx = o.x + d.x * th - _hv.x, qy = o.y + d.y * th - (_hv.y + 0.05), qz = o.z + d.z * th - _hv.z; const hr = Math.max(0.26 * DIFF.hit, th * Math.sqrt(dl) * Math.tan(cam.fov * Math.PI / 360) * 2 * 0.022 * 0.7);  /* 0.14.0 a far head never counts as smaller than about 1.5% of the screen height */ if (qx * qx + qy * qy + qz * qz < hr * hr) best = { e, t: th, y: o.y + d.y * th, head: true } } }
  /* 0.24.0 (Jacob: "zombies crawled on the ground but I could not aim at them"): one lying along the ground, or stretched over a wall or a roof, is hit on its limbs and back, where you see them. The upright
     cylinder below only counted where the shot passed over its hips */
  const PB = !boss && (e.crawl || e.cl) && hitBones(e.c); if (PB) { const dl = d.lengthSq(); let bq = 1; best = null;
    for (const n in PB) { PB[n].getWorldPosition(_pb).sub(o); const t = _pb.dot(d) / dl; if (t < 0.3) continue; const q2 = _pb.addScaledVector(d, -t).lengthSq(), rr = (/chest|gut/.test(n) ? 0.36 : 0.25) * DIFF.hit; const k = q2 / (rr * rr); if (k < bq) { bq = k; best = { e, t, y: o.y + d.y * t, head: n === 'head' } } } if (best) return best }
  const hx = d.x, hz = d.z, a = hx * hx + hz * hz; if (a < 1e-8) return best;
  const rx = e.x - o.x, rz = e.z - o.z, t = (rx * hx + rz * hz) / a; if (t < 0.3) return best;
  const cx = o.x + hx * t - e.x, cz = o.z + hz * t - e.z, dd = Math.hypot(cx, cz); if (dd > r) return best;
  const tin = t - Math.sqrt(Math.max(0, r * r - dd * dd) / a), y = o.y + d.y * t; if (y < y0 + 0.05 || y > top + 0.12) return best;
  const body = { e, t: Math.max(0.3, tin), y, head: hb ? false : y > y0 + (top - y0) * 0.8 };
  /* 0.12.0 a ray through the head sphere that is still at head height where it crosses the body's axis is a headshot: the body
     cylinder is wide (0.65 m for the horde), so its front edge used to win over a head drawn in the middle of it */
  return best && (best.t <= body.t + 0.4 || y > hy - 0.28) ? best : body;
}
function assist(sx, sy) {  // the nearest chest on screen within a small ring of the cursor (bigger in Lightgun Mode)
  const L = [], K = innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360);   /* 0.36.0 the same reach as in every shooter, measured from the edge of the body, not its middle */
  for (const e of EN) { if (!e.alive) continue; for (let yy of [1.15, e.type === 'boss' ? 2.6 : 1.55]) { let ax = e.x, az = e.z; if (e.crawl || e.cl) { chestOf(e, _sp); ax = _sp.x; yy = _sp.y; az = _sp.z } _sp.set(ax, yy, az); const d = _sp.distanceTo(cam.position); _sp.project(cam); if (_sp.z > 1) continue;
    L.push([(_sp.x + 1) / 2 * innerWidth, (1 - _sp.y) / 2 * innerHeight, 0.2 * K / d, { e, x: ax, y: yy, z: az }]) } }
  return JSSGun.near(sx, sy, L);
}
function fire() {
  const g = GUN[GS.w], n = g.pellets || 1; G.shots++; if (!G.bot) JSSGun.shot(GS.w === 'rifle' ? 'magnum' : GS.w === 'hmg' ? 'auto' : 'shotgun'); let any = false;
  muzzleWorld(_mz);
  for (let i = 0; i < n; i++) {
    aimDir(AIM.x, AIM.y, _dir); _o.copy(cam.position);
    const sp = g.spread * (n === 1 ? 1 : 1.6); if (sp) { _dir.x += rnd(-sp, sp); _dir.y += rnd(-sp, sp) * 0.7; _dir.z += rnd(-sp, sp); _dir.normalize() }
    if (scan(_o, _dir, g, i === 0)) any = true;
  }
  if (!any && n === 1) { const a = assist(AIM.x, AIM.y); if (a) { _dir.set(a.x, a.y, a.z).sub(cam.position).normalize(); if (scan(cam.position, _dir, g, false)) any = true } }
  if (any) { G.hits++; G.chain++; G.chainT = 2.6; xh('hit') }
  // feel: the recorded shot, flash, light, kick, shake
  if (GS.w === 'rifle') gunshot(true); else heavyShot(GS.w);
  if (VM.visible) popFlash();
  if (FX.on) FX.gun(_mz.x, _mz.y, _mz.z, _dir, GS.w !== 'rifle'); muzzleLight(_mz.x, _mz.y - 1.6, _mz.z);
  VIEW.kick += g.kick * 0.16; if (g.shake) shake(g.shake);
  if (Math.random() < 0.5) snd('shell', { vol: 0.18, delay: 0.25, gap: 0.08 });
}
// one ray: zombies first, unless a prop, wall or the street is closer; returns true when a zombie took it
/* 0.24.1 what stops a round: every box along the ray, near to far. A measured model (shape.js) stops it only where the model is; glass, a post or a stand never saves the zombie behind it */
const _bx = [];
export function stopAt(o, d, fx = true) { const hl = Math.hypot(d.x, d.z); let stopT = 80, prop = null, post = null;
  if (hl > 1e-4) { const ux = d.x / hl, uz = d.z / hl, ky = d.y / hl, len = 80 * hl; _bx.length = 0;
    for (const b of W.boxes) { if (!b.on || b.h < 0.04 || b.ramp || b.walk) continue; const ox = o.x - b.cx, oz = o.z - b.cz, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c, dx = ux * b.c - uz * b.s, dz = ux * b.s + uz * b.c; let t0 = 0, t1 = len;
      if (Math.abs(dx) < 1e-6) { if (Math.abs(lx) > b.hx) continue } else { const q = -lx / dx, r = b.hx / Math.abs(dx); t0 = Math.max(t0, q - r); t1 = Math.min(t1, q + r) }
      if (Math.abs(dz) < 1e-6) { if (Math.abs(lz) > b.hz) continue } else { const q = -lz / dz, r = b.hz / Math.abs(dz); t0 = Math.max(t0, q - r); t1 = Math.min(t1, q + r) }
      if (t0 <= t1) _bx.push([t0, t1, b]) }
    _bx.sort((a, b) => a[0] - b[0]);
    for (const [s, e, b] of _bx) { if (s / hl > stopT) break; const tp = s / hl, yy = o.y + d.y * tp;
      if (b.thin) { if (yy <= b.h && yy > 0 && fx && (!b.fence || shootFence(b.fence, o.x + d.x * tp, yy, ux, uz, GS.w))) { if (!b.fence) sparks(o.x + d.x * tp, yy, o.z + d.z * tp, 3, [0.42, 0.3, 0.18], 4); impact('wood', o.x + ux * s, o.z + uz * s) } continue }  /* 0.19.0 board fences: a crawler behind one could be seen through the gaps but never hit */
      if (b.vox) { const h = voxRay(b, o.x, o.z, ux, uz, s, e, o.y, ky); if (h.g < h.s && (!post || h.g / hl < post.t)) post = { t: h.g / hl, b }; if (h.s < Infinity && h.s / hl < stopT) { if (b.soft) { if (!post) post = { t: h.s / hl, b } } else { stopT = h.s / hl; prop = b } } continue }
      if (b.soft || b.h > 1.4 && Math.max(b.hx, b.hz) <= 0.3) { if (!post && !b.soft && yy <= b.h && yy > 0 && Math.abs((b.cx - o.x) * uz - (b.cz - o.z) * ux) < 0.12) post = { t: tp, b }; continue }
      if (yy <= b.h + 0.05 && tp < stopT) { stopT = tp; prop = b } } }
  for (const l of LINTEL) { if (l.lv !== LV.cur) continue; const x = l.axis === 'x', dn = x ? d.x : d.z; if (Math.abs(dn) < 1e-5) continue; const t = (l.c - (x ? o.x : o.z)) / dn; if (t < 0.2 || t > stopT) continue; const u = x ? o.z + d.z * t : o.x + d.x * t, yy = o.y + d.y * t; if (u > l.a && u < l.b && yy > l.y0 && yy < l.y1) { stopT = t; prop = null } }
  if (d.y < 0) { let tg = -o.y / d.y; const gx = o.x + d.x * tg, gz = o.z + d.z * tg; for (const b of W.boxes) if (b.pit && Math.abs(gx - b.cx) < b.hx && Math.abs(gz - b.cz) < b.hz) tg = -(o.y + b.pit) / d.y; if (tg < stopT) { stopT = tg; prop = null } }
  return { stopT, prop, post } }
function scan(o, d, g, tracerOn) {
  const hits = []; for (const e of EN) { const h = bodyHit(e, o, d); if (h) hits.push(h) } hits.sort((a, b) => a.t - b.t);
  const hl = Math.hypot(d.x, d.z); let { stopT, prop, post } = stopAt(o, d);
  if (post && post.t < stopT && !hits.some(h => h.t > post.t && h.t < stopT)) { stopT = post.t; prop = post.b }
  // pickups lying on the street: shoot them to take them
  for (const p of PICK) { const tp = (p.x - o.x) * d.x + (0.55 - o.y) * d.y + (p.z - o.z) * d.z; if (tp < 0.5 || tp > stopT + 0.5 || p.t > p.life || (p.kind === 'gun' && GS.w !== 'rifle')) continue;  /* 0.2.1: a heavy gun in hand is never swapped by a stray round */
    const q = Math.hypot(o.x + d.x * tp - p.x, o.y + d.y * tp - 0.55, o.z + d.z * tp - p.z); if (q < (p.kind === 'gun' ? 1.05 : 0.8)) { JSSGun.impact(AIM.x, AIM.y); collect(p); return true } }
  { const pts = LVL.shot && LVL.shot(o, d, stopT); if (pts) { JSSGun.impact(AIM.x, AIM.y); addScore(pts); return true } }
  let left = (g.pierce || 0) + 1, hitAny = false, endT = stopT, crowd = 0;
  for (const h of hits) { if (h.t > stopT || left <= 0) break; left--; hitAny = true; endT = h.t;
    const e = h.e, dx = d.x / (hl || 1), dz = d.z / (hl || 1), boss = e.type === 'boss';
    const hx = o.x + d.x * h.t, hy = o.y + d.y * h.t, hz2 = o.z + d.z * h.t, wk = boss && onWeak(e, o, d);
    /* 0.14.0 the spark where the round lands (one per body every 45 ms, or a shotgun would white it out), and the struck part swings */
    if (!(CLOCK.t < e.impT)) { e.impT = CLOCK.t + 0.045; let glow = 0.9; HLF = 9; if (boss) { glow = 0.7 + 0.5 * armourHit(e, hx, hy, hz2, h.t, wk); hitStar(hx, hy, hz2, wk); HLF = 6 } else impactHit(hx, hy, hz2, h.t, h.head, dx, dz, e.D.horde ? 0.7 : 1); HITLIGHT.value.set(hx, hy, hz2, glow);
      if (!boss) { const zn = h.head ? 'head' : hitZone(e, hx, h.y, hz2, dx, dz); hitReact(e, zn, dx, dz, 1.15) } }
    if (wk) weakHit(e);
    if (e.riot && LVL.armour && LVL.armour(e, h.head ? 'head' : hitZone(e, hx, h.y, hz2, dx, dz), hx, h.y, hz2, dx, dz)) continue;  /* 0.31.0 the riot officer: helmet and vest */
    const zz = h.head && !boss ? 'head' : hitZone(e, hx, h.y, hz2, dx, dz), sk = boss && !wk ? 1 : strike(e, zz === 'head' && !h.head ? 'chest' : zz, hx, h.y, hz2, dx, dz, GS.w);  /* 0.16.0 */
    /* 0.37.0 hd: what a round does to one of the crowd. It used to go through four of them and kill every one; now the second takes half and it stops there */ const hk = e.D.horde ? ++crowd > 1 ? 0.5 : 1 : 1; if (crowd > 1) left = 0;
    G.lastHS = h.head && !boss; damage(e, (boss && g.bd || e.D.horde && g.hd || g.dmg) * hk * sk * (boss ? (wk ? 1.9 : 0.75) : h.head ? 3 : 1), dx, dz, GS.w === 'shotgun' ? 1.6 : 1); G.lastHS = false; if (!boss) react(e, dx, dz, GS.w);
    if (e.alive && e.state === 'wind' && !boss) { e.state = 'move'; e.cool = 0.9 * DIFF.stag; e.flinch = Math.max(e.flinch, 0.25) }  // a hit staggers the swipe (Virtua Cop / House of the Dead rule)
    if (h.head && !boss) sparks(o.x + d.x * h.t, h.y, o.z + d.z * h.t, 3, [0.5, 0.05, 0.03], 4) }
  /* 0.14.0 a round that found nobody standing jolts a body that is still falling (never blocks a shot at a live one) */
  if (!hitAny) for (const e of EN) { if (e.alive || e.dead > 1.3 || e.fly || e.type === 'boss' || (e.jug || 0) >= 6) continue; const H = hitBones(e.c); if (!H) continue; let zn = null, zt = 0;
    for (const n of ['head', 'chest', 'gut', 'legL', 'legR']) { const bn = H[n]; if (!bn) continue; bn.getWorldPosition(_wp).sub(o); const t2 = _wp.dot(d); if (t2 < 0.3 || t2 > stopT + 0.4) continue; if (_wp.lengthSq() - t2 * t2 < 0.36 * 0.36) { zn = n; zt = t2; break } }
    if (!zn) continue; joltBody(e, zn, d.x / (hl || 1), d.z / (hl || 1)); impactHit(o.x + d.x * zt, o.y + d.y * zt, o.z + d.z * zt, zt, false, d.x / (hl || 1), d.z / (hl || 1), 0.8); impact('flesh', e.x, e.z);
    const pts = 50 * mult(); addScore(pts); hitAny = true; left = 0; endT = zt; break }
  const lo = left > 0 ? looseAt(o, d, stopT + 0.3) : null;  /* 0.17.0 cones, bins, drums and boxes jump when they are hit */
  if (lo) { shootLoose(lo.L, d, GS.w === 'shotgun' || GS.w === 'hmg' ? 1.5 : 1); sparks(o.x + d.x * lo.t, o.y + d.y * lo.t, o.z + d.z * lo.t, 4, [1, 0.8, 0.45], 5); endT = lo.t }
  else if (left > 0 && stopT < 80) {  // the round reached a surface
    const x = o.x + d.x * stopT, y = o.y + d.y * stopT, z = o.z + d.z * stopT; endT = stopT;
    if (prop && prop.obj) { hurtProp(prop.obj, g.dmg * 0.8, false, { blast }); sparks(x, y, z, 4, [1, 0.8, 0.45], 6); impact(prop.obj && prop.mat || (prop.h > 2.5 ? 'stone' : 'car'), x, z); if (prop.h > 2.5) bulletHole(W, x, y, z, d.x, d.y, d.z) }  /* tall = a building front, never a car or barrel that moves */
    else if (prop) { sparks(x, y, z, 3, [0.9, 0.85, 0.7], 5); if (FX.on) FX.chip(x, y, z, d.x, d.y, d.z); else dust(x, z, -d.x, -d.z); impact(prop.mat || 'stone', x, z); if (!prop.nohole) bulletHole(W, x, y, z, d.x, d.y, d.z) }
    else { if (FX.on) FX.chip(x, y, z, d.x, d.y, d.z); else dust(x, z, -d.x, -d.z); impact('stone', x, z); bulletHole(W, x, y, z, d.x, d.y, d.z) }
  }
  if (tracerOn && Math.random() < 0.55) { const t = Math.min(endT, 60); FX.lines.add({ A: [_mz.x, _mz.y, _mz.z], B: [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t], life: 0.04, w: 0.035, c: [1, 0.85, 0.55], slide: true }) }
  return hitAny;
}
let HLF = 9;  /* how fast the light of a hit fades */
/* 0.14.0 the Marauder's weak point: right shoulder, then left, then the head as he gets hurt. A hit there does over twice the damage, and
   breaks an attack he is winding up (at most every 2.5 s) */
const _wp = new THREE.Vector3(), WEAK = ['armR', 'armL', 'head'];
function weakPos(e, out) { if (FLOOD.boss === e && FLOOD.lant) return FLOOD.lampPos(out); const H = hitBones(e.c), b = H && H[WEAK[Math.min(2, e.phase)]]; if (b) return b.getWorldPosition(out); return out.set(e.x, 2.7, e.z) }
function onWeak(e, o, d) { weakPos(e, _wp).sub(o); const t = _wp.dot(d); return t > 0.3 && _wp.lengthSq() - t * t < (0.5 * DIFF.hit) ** 2 }
function weakHit(e) { G.weakN = (G.weakN || 0) + 1; if ((e.state === 'throw' || e.state === 'cwind') && !(CLOCK.t < e.brkT)) { e.brkT = CLOCK.t + 1; e.state = 'move'; e.cool = 1.9;  /* 0.24.0 every ring can be broken: for 2.5 s after one, the next could not */ hitStop(0.06); shake(0.15); addScore(1000 * mult()); popAt(e.x, 3.2, e.z, 'Attack Broken', 'big') } }
function collect(p) {
  p.t = p.life + 1;  // stepPickups removes it this frame
  if (p.kind === 'gun') { giveHeavy(p.w); holdDrops(15) }
  else if (p.kind === 'health') { P.hp = Math.min(P.max, P.hp + 1); G.hpDirty = true; banner('Extra Life', ''); snd('ping', { vol: 0.7 }) }
  else if (p.kind === 'frag') { P.frags = Math.min(9, P.frags + 1); hudAmmo(); banner('Grenade', '+1'); snd('ping', { vol: 0.7 }) }
  addScore(250);
}
/* 0.15.0 a horde is never left to the pistol: when a heavy gun runs dry, the next crate lands */
function hordeCrate() { const b = G.phase === 'stop' && G.stopNode && G.stopNode.stop.beats[G.beat]; if (!b || !b.horde) return; later(0.5, () => { if (G.state !== 'play' || GS.w !== 'rifle' || PICK.some(p => p.kind === 'gun')) return; const a = Math.atan2(b.look[0] - VIEW.x, b.look[1] - VIEW.z); dropGun(VIEW.x + Math.sin(a) * 6, VIEW.z + Math.cos(a) * 6, G.hcr = G.hcr === 'hmg' ? 'shotgun' : 'hmg') }) }
function startReload() { if (GS.w !== 'rifle' || GS.rel > 0 || GS.mag === GUN.rifle.mag) return; GS.rel = GUN.rifle.reload; snd('reload', { vol: 0.8 }); hudAmmo() }
function stepGun(dt) {
  GS.cd -= dt;
  if (GS.rel > 0) { GS.rel -= dt; if (GS.rel <= 0) { GS.rel = 0; GS.mag = GUN.rifle.mag; snd('rack', { vol: 0.6 }); hudAmmo() } }
  /* 0.15.0 one shot per pull; a pull just before the gun is ready still counts. The bot pulls like a person, about four times a second */
  if (AIM.fresh) GS.buf = 0.14; else GS.buf -= dt; if (G.botFire && GUN[GS.w].semi && (G.botPull = (G.botPull || 0) - dt) <= 0) { G.botPull = 0.24; GS.buf = 0.1 }
  const want = GUN[GS.w].semi ? GS.buf > 0 : AIM.down || G.botFire;
  if (want && !P.dead && GS.cd <= 0 && GS.rel <= 0 && vmSwap < 0.15) {
    GS.buf = 0; if (GS.w === 'rifle' && GS.mag <= 0) { if (AIM.fresh) snd('click', { vol: 0.6, gap: 0.2 }); startReload() }  // easy mode: an empty trigger pull reloads
    else { fire(); GS.cd = Math.max(GS.cd, -dt) + Math.ceil(GUN[GS.w].cd * 60 - 0.01) / 60; /* 0.13.1 the fire rate each gun had at 60 fps, kept at any frame rate */ if (GS.w === 'rifle') { if (--GS.mag <= 0) startReload() } else if (--GS.ammo <= 0) { setGun('rifle'); banner(GUN.rifle.name, 'Heavy Gun Empty'); hordeCrate() } hudAmmo() }
  }
  AIM.fresh = false;
}
// grenades: thrown at the cursor, burst on landing
const NADES = [];
/* 0.4.3 (Jacob: "change the grenade mechanic to just toss out a grenade and clear out the screen"): the arcade smart bomb.
   It is tossed mid-street 9 m ahead of the camera (wherever you aim), and when it lands the blast rolls outward and drops every
   zombie on screen, nearest first; the Marauder loses a fifth of his health instead */
function throwNade() {
  if (P.dead || NADES.length) return; if (P.frags <= 0) { snd('click', { vol: 0.6, gap: 0.2 }); banner('No Grenades', ''); return } G.nadeHint = true;
  const fx = -cam.matrixWorld.elements[8], fz = -cam.matrixWorld.elements[10], fl = Math.hypot(fx, fz) || 1; let tx = cam.position.x + fx / fl * 9, tz = cam.position.z + fz / fl * 9, bn = 0;
  /* 0.25.0 it lands where they stand thickest: the one in view with the most others round it */
  { const L = EN.filter(e => { if (!e.alive || !inView(e.x, e.z, 1)) return false; const d = Math.hypot(e.x - cam.position.x, e.z - cam.position.z); return d > 3.5 && d < 22 }), st = Math.max(1, L.length / 40 | 0); for (let i = 0; i < L.length; i += st) { const a = L[i]; let n = a.type === 'boss' ? 4 : 0; for (const b of L) if (Math.hypot(a.x - b.x, a.z - b.z) < 3.5) n++; if (n > bn) { bn = n; tx = a.x; tz = a.z } } }
  { const dx = tx - cam.position.x, dz = tz - cam.position.z, q = Math.hypot(dx, dz) || 1; _dir.set(dx / q, 0, dz / q) } P.frags--; hudAmmo(); snd('pin', { vol: 0.7 }); snd('swish', { vol: 0.6, delay: 0.1 });
  const m = PK.frag ? PK.frag.clone(true) : new THREE.Mesh(new THREE.SphereGeometry(0.08), new THREE.MeshStandardMaterial({ color: 0x334033 })); S.add(m);
  NADES.push({ m, ax: cam.position.x + _dir.x * 0.6, ay: EYE - 0.25, az: cam.position.z + _dir.z * 0.6, tx, tz, t: 0, T: 0.6 });
}
/* 0.14.0 one trigger: the grenade goes off on its own when the street is swamping you (4 or more close in view, or 2 while you are low) */
let autoT = 0;
function autoNade(dt) { if ((autoT -= dt) > 0 || P.frags <= 0 || P.dead || NADES.length || G.bot) return; autoT = 0.25;
  let n = 0; for (const e of EN) if (e.alive && e.state !== 'rise' && e.type !== 'boss' && Math.hypot(e.x - VIEW.x, e.z - VIEW.z) < 6 && inView(e.x, e.z, 1)) n++;
  /* 0.15.0 only against a horde, or on your last life: in a normal fight it took the group away from you */
  const hb = G.phase === 'stop' && G.stopNode && G.stopNode.stop.beats[G.beat]; if ((hb && hb.horde && n >= 4) || (P.hp <= 1 && n >= 3)) {
    /* 0.25.0 a mouse or a light gun throws its own; a finger or a controller can't leave the screen, so theirs still go off by themselves */
    if (TOUCH || PADS.on) { throwNade(); banner('Grenade', ''); autoT = 12 } else if (!G.nadeHint) { G.nadeHint = true; banner('Grenade', 'Shoot Above The Screen') } } }
function stepNades(dt) { autoNade(dt); for (let i = NADES.length - 1; i >= 0; i--) { const n = NADES[i]; n.t += dt; const k = Math.min(1, n.t / n.T);
  n.m.position.set(n.ax + (n.tx - n.ax) * k, n.ay * (1 - k) + Math.sin(k * Math.PI) * 1.2, n.az + (n.tz - n.az) * k); n.m.rotation.x += dt * 12;
  if (k >= 1) { S.remove(n.m); NADES.splice(i, 1); clearScreen(n.tx, n.tz) } } }
function clearScreen(x, z) {
  explosion(x, z, 1.15); G.bomb = true; blast(x, z, 5, 260); G.bomb = false; /* the crowd's share is dealt below */ shake(0.6); hitStop(0.08); flashScreen(); G.spT = 1.2;  /* a beat of quiet after the bomb */
  const hit = EN.filter(e => e.alive && Math.hypot(e.x - VIEW.x, e.z - VIEW.z) < 40 && inView(e.x, e.z, 1.04)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  let booms = 0;
  /* 0.37.0 in the crowd it is a blast, not a switch: the near ones are thrown one after another as it reaches them, the next ring is hurt and knocked back, the rest are rocked on their feet. Everyone on the screen used to drop in half a second */
  let n = 0; /* nine at most, a beat apart: packed shoulder to shoulder, twenty stood inside the six metres */
  for (const e of hit) if (e.D.horde) { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1; const i = n++, dies = i < 9 && d < 6.5; later(dies ? i * 0.085 + rnd(0, 0.05) : d * 0.05 + rnd(0.05, 0.3), () => { if (!e.alive) return; if (dies) damage(e, 9999, dx / d, dz / d, 2.2, true); else if (d < 12) damage(e, rnd(30, 62), dx / d, dz / d, 1.8, true); else reel(e, dx / d, dz / d, false) }) }
  hit.forEach((e, i) => e.D.horde || later(Math.min(0.5, Math.hypot(e.x - x, e.z - z) * 0.022) + i * 0.004, () => { if (!e.alive) return;
    const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1;
    if (e.type === 'boss') { damage(e, e.max * 0.05, dx / d, dz / d, 1, true); return }
    if (booms < 4 && d > 4 && Math.random() < 0.35) { booms++; explosion(e.x, e.z, 0.55, { loud: false }) }
    damage(e, 9999, dx / d, dz / d, 2.2, true) }));
}
/* a white-hot flash over the whole screen for the smart bomb */
function flashScreen() { screenFlash('255,210,150', 0.4, 250) }
// one blast for everything: zombies, you (barely), cars and barrels (chain reactions)
function blast(x, z, r, dmg, skip = null, carChain = false, enemyFire = false) {
  let killed = 0;
  if (!enemyFire) for (const e of EN) { if (!e.alive || G.bomb && e.D.horde) continue; const d = Math.hypot(e.x - x, e.z - z); if (d < r + e.r) { const k = 1 - d / (r + e.r); if (e.D.horde) { const q = dmg * (0.25 + 0.75 * k), ux = (e.x - x) / (d || 1), uz = (e.z - z) / (d || 1); killed += q >= e.hp; later(d * 0.045 + rnd(0, 0.14), () => damage(e, q, ux, uz, 3, true)); continue } damage(e, dmg * (0.35 + 0.65 * k) * (e.type === 'boss' ? 0.7 : 1), (e.x - x) / (d || 1), (e.z - z) / (d || 1), 3, true); if (!e.alive) killed++ } }
  const pd = Math.hypot(P.x - x, P.z - z); if (enemyFire && pd < r * 0.55) hurtPlayer((enemyFire ? dmg : dmg * 0.08) * (1 - pd / r), (P.x - x) / (pd || 1), (P.z - z) / (pd || 1));
  blastProps(x, z, r, dmg, { blast }, skip); blastLoose(x, z, r); blastFence(x, z, r);
  if (killed >= 3 && CLOCK.t > (G.scT || 0)) { shotCam(x, z, 0.5); G.scT = CLOCK.t + 4 }
}

// ---------- score, combo, popups ----------
const mult = () => Math.min(8, 1 + Math.floor(G.chain / 8));
function addScore(n) { G.score += n; G.scoreDirty = true }
setHooks({
  onKill(e, bl) { G.kills++; const m = mult(), hsk = G.lastHS; if (hsk) G.hs++;
    const pts = Math.round((e.D.score || 10) * 10 * (hsk ? 1.5 : 1) * (bl ? 1.25 : 1)) * m; addScore(pts);
    /* 0.23.0 words over the action hid the action: a headshot is called at most every 0.7 s, and the points go to the score */ if (hsk) headPop(e); xh('kill');
    if (e.type === 'boss') { G.boss = null; $('boss').classList.remove('on'); shotCam(e.x, e.z, 1.3); explosion(e.x, e.z, 1.6); later(0.35, () => explosion(e.x + 1.4, e.z - 1, 1.1)); addScore(10000) } },
  onPlayerHit(dmg) { G.chain = 0; G.chainT = 0; P.inv = DIFF.inv; G.taken += 1; G.stopTaken += dmg; const h = $('hurt');
    /* 0.14.0 no red screen: the glass cracks at one edge, a different spot each time */
    { const k = ((G.crk = (G.crk || 0) + 1) * 5 + 2) % 8, X = [0.02, 0.5, 0.98, 0.98, 0.98, 0.5, 0.02, 0.02][k], Y = [0.08, 0.04, 0.08, 0.5, 0.92, 0.96, 0.92, 0.5][k], sz = Math.min(innerWidth, innerHeight) * 0.34;
      h.style.left = (X * innerWidth - sz / 2) + 'px'; h.style.top = (Y * innerHeight - sz / 2) + 'px'; h.style.transform = 'rotate(' + (k * 47) + 'deg)'; snd('hitglass' + (1 + (G.crk & 1)), { vol: 0.5, gap: 0.2 }) }
    h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); G.hpDirty = true },
  onPlayerDown() { later(1.3, () => { if (G.state === 'play') contScreen() }) },
  onGun(name) { const k = Object.keys(GUN).find(k => GUN[k].name === name); if (k) giveHeavy(k) },
  hurl: e => LVL.id === 'hospital' && HOSP.hurl(e),
  scream() { if (G.phase === 'stop' && G.stopNode) { G.q.push('walker', 'walker', 'runner', 'walker'); banner('It Called More', 'Shoot The Screamer First') } },
  /* 0.14.0 the Marauder calls for help each time he is badly hurt */
  horde() { if (G.phase === 'stop' && G.stopNode) { G.q.push('walker', 'walker', 'walker', 'runner'); banner('He Calls For Help', LVL.boss ? LVL.boss.hint : 'Shoot The Red Ring') } },
  blast
});
/* 0.26.0 one headshot label at a time: the next one inside a second and a half moves it there and counts up */
let HSP = null, HSN = 0, HSL = -9; function headPop(e) { const now = CLOCK.t; HSN = now >= HSL && now - HSL < 1.5 ? HSN + 1 : 1; HSL = now; const t = HSN > 1 ? 'Headshot X' + HSN : 'Headshot';
  if (HSP && HSP.isConnected) { if (now >= G.hsT - 0.7 && now < G.hsT) { HSP.textContent = t; return } HSP.remove() } G.hsT = now + 0.7; HSP = popAt(e.x, 1.9, e.z, t, 'hs') }
function popAt(x, y, z, text, cls = '') { _sp.set(x, y, z).project(cam); if (_sp.z > 1) return; const d = document.createElement('div'); d.className = 'pop ' + cls; d.textContent = text;
  d.style.left = ((_sp.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - _sp.y) / 2 * innerHeight) + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 850); return d }
let xhT = 0; function xh(c) { const el = $('xh'); el.classList.remove('hit', 'kill'); el.classList.add(c); xhT = c === 'kill' ? 0.16 : 0.07 }

// ---------- the director: the rail moves, stops, and each stop runs its beats ----------
const _r = {};
/* 0.4.2 (Jacob: "they spawn out of nowhere... make it more realistic"): the arcade entry rule. A zombie never appears in plain view:
   it steps out from behind a car, wall or corner, walks in from past the edge of the screen, or out of the haze; and at the start
   of a stop a body or two lying in the street gets up. mode 'rise' wants an open spot in view 7 to 13 m out; 'open' takes any spot. */
const _sv = new THREE.Vector3();
function inView(x, z, m = 1.06) { _sv.set(x, 1, z).project(cam); return _sv.z < 1 && Math.abs(_sv.x) < m && Math.abs(_sv.y) < 1.15 }
/* 0.35.0 not on the screen now, told from the lens itself: it hangs well in front of where you stand in a fight, and from your feet one beside it counted as seen */
const aside = e => { _sv.set(e.x, 1.2, e.z).project(cam); return _sv.z >= 1 || Math.abs(_sv.x) >= 0.96 };  /* past the left or right edge, or behind */
function offLens(e) { return unseen(e.x, e.z, camYaw(), cam.position.x, cam.position.z) }
function hidden(x, z) { const dx = x - cam.position.x, dz = z - cam.position.z, L = Math.hypot(dx, dz); return L > 1 && !!rayCover(cam.position.x, cam.position.z, dx / L, dz / L, L - 0.7, 1.45) }
const ARC = 0.5;
/* ---- 0.20.0 the swarm (Jacob: "it needs to feel like a naturally building swarm of zombies, coming out of areas and from around corners from the darkness") ----
   Nobody is ever made where you can see it. A zombie starts out of the picture, wholly behind something tall and wide, or far down the street in the dark, at a spot whose own walking route
   brings it into view within a few steps. Three to five in a row use the same way in, so a corner pours instead of dripping. */
const SW = { x: 0, z: 0, n: 0 }, halfW = () => Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), BODIES = [];
const tall = (ox, oz, x, z) => { const dx = x - ox, dz = z - oz, L = Math.hypot(dx, dz); if (L <= 1) return false; const c = rayCover(ox, oz, dx / L, dz / L, L - 0.5, 2.1), b = c && (c.b || c.box || c); return !!b && !(Math.max(b.hx, b.hz) < 0.45) };  /* a row of pillars is not a wall */
/* why a body standing at x,z can't be seen from ox,oz looking along yaw: 'off' the picture, 'hid' (both shoulders behind something over head height: a lamp post hides nobody), 'dark', or '' */
const camYaw = () => Math.atan2(-cam.matrixWorld.elements[8], -cam.matrixWorld.elements[10]);
function unseen(x, z, yaw = camYaw(), ox = VIEW.x, oz = VIEW.z) { const dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz) || 1, q = Math.abs(wrapA(Math.atan2(dx, dz) - yaw)); if (q > halfW() * 1.04 + Math.atan(0.7 / d)) return 'off';
  const sx = dz / d * 0.42, sz = -dx / d * 0.42; if (tall(ox, oz, x + sx, z + sz) && tall(ox, oz, x - sx, z - sz) && tall(ox, oz, x, z)) return 'hid'; return !LVL.build && d > 27 ? 'dark' : '' }
const DOORT = new Map(), turn = (L, gap) => { let f = null; for (const p of L) { const k = p[0].toFixed(1) + (p[2] || ''), t = DOORT.get(k) ?? -9; if (CLOCK.t - t > gap && (!f || t < f.t)) f = { p, k, t: t + Math.random() } } if (f) DOORT.set(f.k, CLOCK.t); return f && f.p };
/* 0.23.0 set entrances (Jacob: "zombies spawn everywhere"). A story fight names its ways in, like the gunmen of Dead Man's Hand: points of b.from that sit together are one way (a doorway, a corner, a window),
   b.top is one more (over the bus, up off the track). A group of two to four files in through one way, then the next group through the next way in the list. Nobody comes from anywhere else */
/* 0.35.0 (Jacob: "spawns happen at the front of the player"): a way in that opens beside you or behind the lens, once you have walked up and the picture has pushed in, is left out while another leads into the picture */
function toSide(b, w) { const p = G.stopNode.p, B = G.stopNode.stop.beats, x = b.look[0] - p[0], z = b.look[1] - p[1], l = Math.hypot(x, z) || 1, s = (b.step || 0) + (b.cam && b.cam.d || 0) + (B.length > 1 && b === B[B.length - 1] ? 1 : 0), X = p[0] + x / l * s, Z = p[1] + z / l * s, a = Math.atan2(x, z); return Math.min(...w.P.map(q => Math.abs(wrapA(Math.atan2(q[0] - X, q[1] - Z) - a)))) > Math.max(0.5, halfW()) + 0.2 }
function waysOf(b) { if (b.ways) return b.ways; const L = []; for (const p of b.from || []) { let w = L.find(w => w.P.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 3)); if (!w) L.push(w = { P: [], i: 0, top: /^(ledge|roof|drown|seat)$/.test(p[2]), t: -9 }); w.P.push(p) } if (Array.isArray(b.top)) L.splice(1, 0, { P: b.top, i: 0, top: true, t: -9 }); if (!G.stopNode || !G.stopNode.stop.beats.includes(b)) return L; const cut = L.filter(w => !w.top && toSide(b, w)), left = L.filter(w => !cut.includes(w)); if (cut.length && left.some(w => !w.top)) { (G.cut = G.cut || {})[G.stopNode.stop.name + ' ' + (G.stopNode.stop.beats.indexOf(b) + 1)] = [cut.map(w => w.P[0].slice(0, 2).join(',')).join(' '), left.length]; return b.ways = left } return b.ways = L }
function wayIn(b, type) { const W = waysOf(b); if (SW.n <= 0) { SW.w = SW.w === undefined ? 0 : (SW.w + 1) % W.length; SW.n = b.horde ? 6 + (Math.random() * 5 | 0) : 2 + (Math.random() * 3 | 0); SW.fresh = true }
  let w = W[SW.w]; if (w.top && (type === 'horde' || type === 'boss')) { SW.w = (SW.w + 1) % W.length; w = W[SW.w] } if (w.top && CLOCK.t - w.t < 1.1) return null; w.t = CLOCK.t; let p = w.P[w.i++ % w.P.length]; SW.n--;
  /* 0.35.0 up a ledge, a seat or a roof: a place in the picture before one beside you */
  if (w.top && FRONT.on) { const good = q => Math.abs(wrapA(Math.atan2(q[0] - cam.position.x, q[1] - cam.position.z) - FRONT.yaw)) < FRONT.half * 0.85; for (let k = 1; k < w.P.length && !good(p); k++) p = w.P[w.i++ % w.P.length] }
  if (SW.fresh) { SW.fresh = false; snd('zmoan', { vol: 0.8, x: p[0], z: p[1] }) }  /* you hear where to look before you see them */
  return w.top ? [p[0] + rnd(-0.12, 0.12), p[1], p[2], p[3]] : [p[0] + rnd(-0.25, 0.25), p[1] + rnd(-0.25, 0.25), p[2] || 'from', p[3], p[4]] }
function entrance(b, far = 0, type = '') {
  if (Array.isArray(b.from) && !LVL.mode) { const p = wayIn(b, type); if (!p || p[2] !== 'from') return p; const q = offstage(b, p, 9, type === 'horde'); if (q === undefined) G.spFail = Math.max(0, G.spFail - 0.25); if (q === null && G.spFail > 2.2) { /* 0.37.0 no cover by this way in: try the others, and look further back, before anyone is put down in sight */ const F = waysOf(b).filter(w => !w.top).flatMap(w => w.P), f = F[(G.tryI = (G.tryI || 0) + 1) % F.length]; /* one a call, it is a wide search */ if (f) { const r = offstage(b, [f[0], f[1], 'from', f[3]], 15, true, null); if (r) return r } if (G.spFail < 4) return null; G.fades = (G.fades || 0) + 1; return p } return q }
  /* 0.22.0 up off the tracks, or over the roof of the train: one body to a place at a time */
  if (b.top && !far && type && type !== 'horde' && Math.random() < (b.topK ?? 1)) { const T = typeof b.top === 'function' ? b.top() : b.top, p = T.length && turn(T, 1.7); return p ? [p[0] + rnd(-0.15, 0.15), p[1], p[2], p[3]] : null }
  const F = typeof b.from === 'function' ? b.from() : b.from; if (F && !F.length) return null;
  if (F && typeof b.from === 'function') { const f = turn(F, 0.62); return f && [f[0], f[1], 'door'] }  /* 0.22.0 one through each door at a time, so they file out */
  if (F && Math.random() < (b.fromK ?? 0.75)) { const f = F[Math.random() * F.length | 0]; return [f[0] + rnd(-0.35, 0.35), f[1] + rnd(-0.35, 0.35), typeof b.from === 'function' ? 'door' : 'from'] }
  const base = yawTo(b.look[0], b.look[1]) + VIEW.off, half = halfW(), max = LVL.build ? 17 : 33; let best = null, bs = -9; const few = AWAKE() < 2;  /* with the street nearly empty the next one comes the quickest way */
  for (let i = 0; i < 46; i++) { const near = SW.n > 0 && i < 12, a = base + rnd(-1, 1) * (half + 0.75), d = rnd(7, max), x = near ? SW.x + rnd(-1.6, 1.6) : VIEW.x + Math.sin(a) * d, z = near ? SW.z + rnd(-1.6, 1.6) : VIEW.z + Math.cos(a) * d;
    if (Math.abs(x) > 38.5 || Math.abs(z) > 38.5 || blocked(x, z)) continue; const wd = walkDist(x, z), dd = Math.hypot(x - VIEW.x, z - VIEW.z); if (wd > 60 || wd > dd * 1.9 + 6 || dd < 6) continue;
    const u = unseen(x, z); if (!u || unseen(x, z, base) === '' || u === 'off' && dd < 8.5 || u === 'hid' && bare(x, z)) continue;  /* 0.21.0 one just past the edge of the picture was at your elbow the moment you turned */
    /* walk its route until it shows */
    let px = x, pz = z, t = 0, ok = u === 'dark'; const lim = (far ? 14 : 8); while (!ok && t < lim) { const f = flowDir(px, pz); if (!f.x && !f.z) break; px += f.x * 0.7; pz += f.z * 0.7; t += 0.7; if (!unseen(px, pz, base)) ok = true } if (!ok) continue;
    const sd = Math.hypot(px - VIEW.x, pz - VIEW.z); if (sd < 4.6 && !far) continue;
    const s = (u === 'hid' ? 3 : u === 'dark' ? 1.8 : 1.4) + (near ? 1.6 : 0) - t * (few ? 0.55 : 0.25) + (few && u === 'dark' ? 1.3 : 0) - Math.abs(wrapA(Math.atan2(px - VIEW.x, pz - VIEW.z) - base)) * 0.5 - Math.max(0, sd - 14) * 0.05 + rnd(0, 0.9);
    if (s > bs) { bs = s; best = [x, z, u] } }
  if (best) { if (SW.n-- <= 0) SW.n = 2 + (Math.random() * 3 | 0); SW.x = best[0]; SW.z = best[1]; G.ways = G.ways || {}; G.ways[best[2]] = (G.ways[best[2]] || 0) + 1 } return best }
/* one that starts in the dark gathers out of it over a second */
/* off the train: it starts beside the door inside the carriage and walks out through it */
/* 0.27.0 (Jacob: "work in the train again there's clipping"): it slid out of the wall beside the door on a slant, through the door leaf and the pole. Now it walks down the middle of the car between the seats, turns at the door and comes
   straight out through the middle of it, one behind the other */
const AISLE = -0.72, WALK = 2.3, TURN = 0.38; function stepOut(dt) { for (const e of EN) { const o = e.out; if (!o) continue; if (!e.alive) { e.out = null; continue } const out = o.z - AISLE, arc = TURN * Math.PI / 2, L = WALK - TURN + arc + out - TURN; o.t += dt * o.v / L * (e.c.horde && e.flinch > 0 ? 0.2 : 1); if (o.t >= 1) { e.out = null; e.vx = 0; e.vz = o.v; continue }
  const q = o.t * L; let x, z, tx, tz; if (q < WALK - TURN) { x = WALK - q; z = 0; tx = -1; tz = 0 } else if (q < WALK - TURN + arc) { const a = (q - WALK + TURN) / TURN; x = TURN * (1 - Math.sin(a)); z = TURN * (1 - Math.cos(a)); tx = -Math.cos(a); tz = Math.sin(a) } else { x = 0; z = TURN + q - (WALK - TURN + arc); tx = 0; tz = 1 }
  e.x = o.x + x; e.z = AISLE + z; e.vx = tx * o.v; e.vz = tz * o.v; e.lost = e.stuck = 0; e.hold = Math.min(e.hold || 0, 0); e.face = Math.atan2(tx, tz); e.c.root.position.x = e.x; e.c.root.position.z = e.z; e.c.root.rotation.y = e.face } }
/* 0.27.0 what lies where it fell: along the slope of the stairs, not flat across them, and never through the side of the train */
const UPV = new THREE.Vector3(0, 1, 0), _sn = new THREE.Vector3(), _sq = new THREE.Quaternion(), _sy = new THREE.Quaternion(); let RAMPS = null, RAMPL = '';
const rampAt = (x, z) => { if (!STAIRS.has(LV.cur)) return null; RAMPS ||= W.boxes.filter(b => b.ramp); let f = null; for (const b of RAMPS) if (Math.abs(x - b.cx) <= b.hx + 0.01 && Math.abs(z - b.cz) <= b.hz + 0.01) { if (b.ramp[0] || b.ramp[1]) return b; f = b } return f };
const rampT = (b, x, z) => b.ramp[0] ? clamp(((x - b.cx) / b.hx * b.ramp[0] + 1) / 2, 0, 1) : b.ramp[1] ? clamp(((z - b.cz) / b.hz * b.ramp[1] + 1) / 2, 0, 1) : 1, STEPS = 25;
const treadY = (x, z) => { const b = rampAt(x, z); if (!b) return 0; const t = rampT(b, x, z); return b.ramp[0] || b.ramp[1] ? Math.min(b.h, LV.cur === 'dawn' ? b.h * t : b.h * Math.ceil(t * (LV.cur === 'orpheum' ? 17 : STEPS)) / (LV.cur === 'orpheum' ? 17 : STEPS)) : b.h };
const byTrain = (x, z) => LV.cur === 'subway' && TRAIN.state !== 'away' && z < 2.9 && Math.abs(x - TRAIN.x) < 28.3;
function stepFallen(dt) { if (RAMPL !== LV.cur) { RAMPL = LV.cur; RAMPS = null } if (!STAIRS.has(LV.cur)) { FLOOR.up = null; RAMPS = null; return } FLOOR.up = treadY;
  for (const e of EN) { if (e.D.horde && !e.c.m) { const q = e.c.root.position; if (!e.alive && byTrain(q.x, q.z) && q.z < 2.7) q.z += (2.7 - q.z) * Math.min(1, dt * 7); continue } const R = e.c.root; if (e.alive) { e.fwd = !e.cl && byTrain(e.x, e.z); const b = rampAt(e.x, e.z); e.st = !!b; if (b && !e.cl && !e.fly && e.state !== 'rise' && !e.crawl) stairFeet(e.c, treadY); continue }
    if (e.cl) continue; const q = R.position; if (byTrain(q.x, q.z) && e.fwd && q.z < 2) q.z += (2 - q.z) * Math.min(1, dt * 7);
    const b = rampAt(q.x, q.z); if (!b) continue; const [ax, az] = b.ramp, sl = !!(ax || az), t = rampT(b, q.x, q.z), y = b.h * t + (sl ? 0.17 : 0.01); if (e.ky && q.y > y) continue; e.ky = 0; e.spin = 0; q.y += (y - q.y) * Math.min(1, dt * 12);
    _sn.set(0, 1, 0); if (sl) _sn.set(-ax * b.h, 2 * (ax ? b.hx : b.hz), -az * b.h).normalize(); e.til = Math.min(1, (e.til || 0) + dt / 0.5); const k = e.til * e.til * (3 - 2 * e.til); R.quaternion.identity().slerp(_sq.setFromUnitVectors(UPV, _sn), k).multiply(_sy.setFromAxisAngle(UPV, e.face)) } }
/* 0.28.0 the drowned: it lies under the water, where rings give it away for a second and a half (shoot them and it never gets up), then stands up out of it */
function drown(e) { if (!rise(e, 1.5)) return; e.c.cur.paused = true; e.rise = 99; for (const [t, k] of [[0, 0.7], [0.4, 0.9], [0.8, 1.1], [1.15, 1.3]]) later(t, () => { if (e.alive) FLOOD.ripple(e.x, e.z, k) }); snd('goo', { vol: 0.35, x: e.x, z: e.z, rate: 0.7 });
  later(1.35 * DIFF.tell, () => { if (!e.alive) return; e.c.cur.paused = false; e.rise = 1.5; e.face = Math.atan2(VIEW.x - e.x, VIEW.z - e.z); snd('splash', { vol: 0.8, x: e.x, z: e.z }); snd('zmoan', { vol: 0.7, x: e.x, z: e.z }); FLOOD.ripple(e.x, e.z, 1.7) }) }
const enter = (type, p) => arrive(spawn(type, p[0], p[1]), p);
/* 0.32.1 how a body comes in at a way in, new or brought back: over the edge, up out of a seat, through the door, or out of the dark. Never just there */
function arrive(e, p) { const type = e.type; e.way = p[2]; if (p[2] === 'drown') { drown(e); return e } if (p[2] === 'seat') { if (e.D.horde) { e.state = 'rise'; e.rise = e.riseD = 0.9; e.sit = 1; e.face = Math.atan2(P.x - e.x, P.z - e.z) } else rise(e, 1); return e } if (p[2] === 'ledge' || p[2] === 'roof') { comeIn(e, p[2], p[0], p[1], p[3]); return e } if (p[2] === 'door') { e.out = { x: p[0], z: Math.max(p[1], 1.6), v: type === 'walker' ? 2.3 : 3.4, t: 0 }; if (e.c.gore) { e.shT = 0.6; e.c.gore.u.uSh.value = 0 } stepOut(0.001); return e } if (p[2] === 'stair') { e.x = p[0]; e.z = p[1]; e.ry = p[3] || 4.4; if (p[4] !== undefined) { e.z = p[4]; e.face = 0; walkIn(e, p[0], p[1], type === 'runner' ? 3.2 : 2.1, null, p[3]) } /* 0.34.0 out of the black doorway behind the landing */ return e } if ((p[2] === 'dark' || p[2] === 'from' && !unseen(p[0], p[1])) && e.c.gore) { e.shT = 0; e.c.gore.u.uSh.value = 0 } return e }
function stepShow(dt) { if ((SW.ht = (SW.ht || 0) - dt) <= 0) { SW.ht = 0.2; for (const e of EN) if (e.alive && !e.lie && e.type !== 'boss' && !e.D.horde) { const u = unseen(e.x, e.z); e.hidK = u === 'hid' || u === 'off' && Math.hypot(e.x - VIEW.x, e.z - VIEW.z) > 5 }
  /* 0.37.0 nobody to shoot: a good shot stood looking at an empty picture for up to 13 s while the next ones strolled round a corner. Whoever is still out of sight runs for it */ SW.dark = EN.some(e => e.alive && !e.lie && inView(e.x, e.z, 0.92) && !hidden(e.x, e.z)) ? 0 : (SW.dark || 0) + 0.2; for (const e of EN) { /* 0.37.1 and one that has been off the picture for two seconds runs too, whoever else is in it: it strolled round for 7 s */ e.offT = e.hidK ? (e.offT || 0) + 0.2 : 0; e.hurry = SW.dark > 0.5 || e.offT > 2 ? 6.8 : 4.2 } } for (const e of EN) if (e.shT !== undefined) { e.shT += dt / 1.3; const k = Math.min(1, e.shT); if (e.c.gore) e.c.gore.u.uSh.value = k; if (k >= 1) e.shT = undefined } }
/* the first few of a wave you have to turn round for: already out there, walking, when your eyes arrive */
function waiting(b, n, ox = VIEW.x, oz = VIEW.z) { const base = Math.atan2(b.look[0] - ox, b.look[1] - oz), half = halfW(); let c = 0;
  for (let i = 0; i < 70 && c < n; i++) { const a = base + rnd(-0.85, 0.85) * half, d = rnd(LVL.build ? 8.5 : 10, LVL.build ? 13 : 18), x = ox + Math.sin(a) * d, z = oz + Math.cos(a) * d; if (blocked(x, z) || walkDist(x, z) > 60 || unseen(x, z) !== 'off' || tall(ox, oz, x, z) || EN.some(e => e.alive && Math.hypot(e.x - x, e.z - z) < 1.6)) continue; spawn('walker', x, z); c++ } return c }
/* bodies lying ahead: put down while you look elsewhere, so they have always been there */
function plan(x, z) { BODIES.push([x, z, 0]) }
function planNext(from) { BODIES.length = 0; if (LVL.mode) return; planStays(from); const nx = ROUTE[STOPS[from + 1]], s0 = from < 0 ? 0 : ROUTE[STOPS[from]].s; if (!nx) return; const len = nx.s - s0;
  for (let k = 0, n = len > 12 ? 1 : 0; k < n; k++) for (let i = 0; i < 12; i++) { routeAt(s0 + rnd(0.45, 0.85) * len, _r); const sd = (Math.random() < 0.5 ? -1 : 1) * rnd(0.9, 1.7), x = _r.x + _r.tz * sd, z = _r.z - _r.tx * sd; if (!blocked(x, z)) { plan(x, z); break } }
  /* 0.29.0 bodies a stage puts there itself (stop.lie): they get up when you arrive */ for (const [x, z] of nx.stop.lie || []) plan(x, z);
  /* 0.23.0 no more bodies getting up in the middle of a fight: with set ways in, that was the one thing left that came from nowhere */ }
function stepBodies(dt, now = false) { if (!now && (SW.bt = (SW.bt || 0) - dt) > 0) return; SW.bt = 0.25; for (let i = BODIES.length - 1; i >= 0; i--) { const [x, z, , s, n] = BODIES[i]; if (s && s.pb !== undefined && !(G.beat >= s.pb)) continue; if (!now && !(veiled(x, z) || Math.hypot(x - VIEW.x, z - VIEW.z) > 24 && !s)) continue; BODIES.splice(i, 1); if (s) { putStay(s, n); continue } const e = spawn('walker', x, z); if (!rise(e, 1.15)) { e.alive = false; e.dead = 6; e.c.root.visible = false; continue } e.lie = true; e.c.cur.paused = true; e.rise = 99; FX.blood.add(x, z, rnd(1, 1.4)) } }
const wake = (e, d = 0) => { e.lie = false; later(d, () => { if (!e.alive) return; e.c.cur.paused = false; e.rise = 1.15; e.face = Math.atan2(VIEW.x - e.x, VIEW.z - e.z); snd('zmoan', { vol: 0.7, x: e.x, z: e.z }) }) };
/* ---- 0.34.0 nobody appears (Jacob: "Zombies appear out of thin air, not natural") ----
   offstage: a way in you can see into is only the direction. They start as near to it as a body can stand without you seeing any of it (round the door frame, behind the next curtain) and walk in through it.
   stays: the ones who were there all along. Put down while you can't see the place, they stand, press on the glass or lie on a bed until their fight, or until you shoot them. */
const AWAKE = () => { let n = 0; for (const e of EN) if (e.alive && (!e.lie || e.entr)) n++; return n };
/* hidden from where you stand and from where the lens is (it hangs back a little, and is still moving as a fight starts) */ const veiled = (x, z) => { const u = unseen(x, z); return u && unseen(x, z, camYaw(), cam.position.x, cam.position.z) && u };
/* the real shape of what is in front, as a round would find it: a pickup's box is as tall as a man, the pickup is not */ const _so = { x: 0, y: 0, z: 0 }; function bare(x, z, c = cam.position) { _so.x = c.x; _so.y = c.y; _so.z = c.z; const L = Math.hypot(x - c.x, z - c.z) || 1, sx = (z - c.z) / L * 0.58, sz = (c.x - x) / L * 0.58; for (const [h, w] of [[1.78, 0], [1.65, 0], [1.1, 0], [1.3, 1], [1.3, -1]]) { /* head, chest and both shoulders */ const dx = x + sx * w - c.x, dy = h - c.y, dz = z + sz * w - c.z, d = Math.hypot(dx, dy, dz) || 1, s = stopAt(_so, { x: dx / d, y: dy / d, z: dz / d }, false); if (s.stopT > d - 0.35 && !(s.post && s.post.t < d - 0.35)) return true } return false }
/* where your eye will be once you have walked up to this fight (b.step): a hiding place has to hold from there too, or your next stride uncovers it */ const _eye = { x: 0, y: 1.6, z: 0 }; function eyeAt(b) { const p = G.phase === 'stop' && G.stopNode ? G.stopNode.p : null; if (!p || !b.step) return null; const x = b.look[0] - p[0], z = b.look[1] - p[1], l = Math.hypot(x, z) || 1; _eye.x = p[0] + x / l * b.step; _eye.z = p[1] + z / l * b.step; return Math.hypot(_eye.x - VIEW.x, _eye.z - VIEW.z) > 0.25 ? _eye : null }
function offstage(b, p, deep = 9, crowd = false, E = eyeAt(b)) { const base = Math.atan2(b.look[0] - VIEW.x, b.look[1] - VIEW.z), end = E && Math.atan2(b.look[0] - E.x, b.look[1] - E.z), shy = (x, z) => { const u = veiled(x, z); if (!u || !unseen(x, z, base) || u === 'hid' && bare(x, z)) return false; if (E) { const v = unseen(x, z, end, E.x, E.z); if (!v || v === 'hid' && bare(x, z, E)) return false } return u }; /* and from where you will be looking once you have turned */ if (shy(p[0], p[1])) return p; const M = b.hide ||= new Map(), key = Math.round(p[0]) + ',' + Math.round(p[1]) + (E ? 'e' : '') + deep;
  const ok = q => { const u = shy(q[0], q[1]); return !!u && (u !== 'off' || Math.hypot(q[0] - VIEW.x, q[1] - VIEW.z) > 5.5) }, room = q => !EN.some(e => e.alive && Math.hypot(e.x - q[0], e.z - q[1]) < 0.7);
  let H = M.get(key), L = H ? H.L.filter(ok) : []; if (!L.length) { if (H && CLOCK.t - H.t < 0.8) return E ? offstage(b, p, deep, crowd, null) : null; const w0 = walkDist(p[0], p[1]); let stop = 99;
    for (let r = 0.7; r <= deep && r <= stop; r += 0.7) for (let i = 0, n = Math.max(8, Math.round(r * 6)); i < n; i++) { const a = i / n * 6.2832, x = p[0] + Math.sin(a) * r, z = p[1] + Math.cos(a) * r; if (Math.abs(x) > 38.5 || Math.abs(z) > 38.5 || blocked(x, z)) continue;
      const w = walkDist(x, z); if (w > 1e8 || w0 < 1e8 && w > w0 + r * 1.5 + 2) continue; if (!ok([x, z])) continue; L.push([x, z]); if (stop > 90) stop = r + 1.5; if (L.length > 14) { stop = 0; break } }
    M.set(key, H = { L, t: CLOCK.t }) }
  if (!L.length) return E ? offstage(b, p, deep, crowd, null) : null; let F = L.filter(room); if (!F.length) { if (!crowd) return undefined; /* they wait their turn behind the corner; a crowd packs in */ F = L } const q = F[Math.random() * F.length | 0], j = [q[0] + rnd(-0.12, 0.12), q[1] + rnd(-0.12, 0.12)], o = ok(j) && !blocked(j[0], j[1]) ? j : q; /* the little scatter must not put a shoulder back in sight */ return [o[0], o[1], 'from', p[3]] }
const STAYS = []; let PLANNED = new Set();
/* what a stop wants waiting there: its own list (stop.stay; pre: from the start of the level) and its Screamers */
const staysOf = n => n.stays ||= [...(n.stop.stay || []), ...n.stop.beats.flatMap((b, i) => b.screamer ? [{ x: b.screamer[0], z: b.screamer[1], b: i, t: 'runner', scr: true }] : [])];
function planStays(from) { for (let i = from + 1; i < STOPS.length; i++) { const n = ROUTE[STOPS[i]]; for (const s of staysOf(n)) if (!PLANNED.has(s) && (s.pre || i === from + 1)) BODIES.push([s.x, s.z, 0, s, n]) } }
function putStay(s, n) { PLANNED.add(s); if (s.boss) bossRig((LVL.boss || {}).rig || 'boss'); const type = s.boss ? 'boss' : s.t || 'walker', e = spawn(type, s.x, s.z), q = { s, n, e, b: s.b || 0, hp: e.hp, out: false, done: false }; e.lie = true; e.stay = s; e.state = 'rise'; e.rise = 99; if (s.v !== undefined && e.D.horde) e.key = e.D.tpl[s.v % e.D.tpl.length]; /* the three crowd bodies take turns along the glass */ if (s.scr) e.scr = true; if (s.boss && LVL.id === 'tunnel') FLOOD.setBoss(e);  /* his lantern is the first you see of him */
  if (s.k === 'bed' || s.k === 'lie') { rise(e, 1.5); e.c.cur && (e.c.cur.paused = true); e.rise = 99; e.sit = -(s.y || 0) } else if (e.c.mx) { playClip(e.c, 'idle', { fade: 0 }) || playClip(e.c, 'walk', { fade: 0, ts: 0.05 }); e.c.mx.setTime(rnd(0, 2)) }
  e.face = s.f ?? Math.atan2(VIEW.x - s.x, VIEW.z - s.z); e.c.root.position.set(e.x, FLOOR.y(e.x, e.z) - (e.sit || 0), e.z); e.c.root.rotation.y = e.face; STAYS.push(q); return q }
function free(q, d = 0) { if (q.out) return; q.out = true; const e = q.e, s = q.s; later(d, () => { q.done = true; if (!e.alive) return; if (e.scr) snd('rshriek', { vol: 0.8, x: e.x, z: e.z, rate: 0.9 }); else snd('zmoan', { vol: 0.7, x: e.x, z: e.z, gap: 0.15 });
    if (s.k === 'bed' || s.k === 'lie') { e.lie = false; e.c.cur && (e.c.cur.paused = false); e.rise = 1.5; e.bed = { t: 0, x0: e.x, z0: e.z, x1: s.o ? s.o[0] : e.x, z1: s.o ? s.o[1] : e.z, y: s.y || 0, f0: e.face } } else { e.lie = false; e.stay = null; e.state = 'move'; e.cool = rnd(0.5, 1); if (e.c.mx) playClip(e.c, 'walk', { fade: 0.35 }) } }) }
const held = i => STAYS.some(q => q.n === G.stopNode && q.b === i && !q.done && q.e.alive && !q.s.boss);
/* a boss walks in along a straight line (his doorway may be lower than he is, and nothing else may stop him), then he is shown */
function walkIn(e, x, z, sp, then = null, y = 0) { e.entr = { x0: e.x, z0: e.z, x1: x, z1: z, d: Math.max(0.1, Math.hypot(x - e.x, z - e.z) / sp), t: 0, then, y }; e.lie = true; e.state = 'rise'; e.rise = 99; if (y) e.sit = FLOOR.y(e.x, e.z) - y; if (!(e.type === 'runner' && playClip(e.c, 'run', { fade: 0 }))) playClip(e.c, 'walk', { fade: 0.1, ts: 1.1 }) }
function stepStays(dt) { for (const q of STAYS) { const e = q.e; if (q.s.boss && !q.out) e.hp = q.hp; /* not worn down before his fight */ if (!q.out && !q.s.boss && !q.s.own && e.alive && e.hp < q.hp - 0.5) free(q); if (e.alive && e.bed) { const w = e.bed; w.t += dt / 1.5; const k = Math.min(1, w.t), m = k * k * (3 - 2 * k), j = clamp((k - 0.35) / 0.65, 0, 1), y = j * j * (3 - 2 * j); e.x = w.x0 + (w.x1 - w.x0) * m; e.z = w.z0 + (w.z1 - w.z0) * m; e.sit = -w.y * (1 - y); if (k >= 1) { e.bed = null; e.sit = 0; e.stay = null } } }
  for (const e of EN) { const w = e.entr; if (!w || !e.alive) continue; w.t += dt / w.d; const k = Math.min(1, w.t); e.x = w.x0 + (w.x1 - w.x0) * k; e.z = w.z0 + (w.z1 - w.z0) * k; e.lost = e.stuck = 0; if (w.y) e.sit = FLOOR.y(e.x, e.z) - w.y; e.face += clamp(wrapA((k < 0.86 ? Math.atan2(w.x1 - w.x0, w.z1 - w.z0) : Math.atan2(P.x - e.x, P.z - e.z)) - e.face), -5 * dt, 5 * dt); if (k >= 1) { e.entr = null; e.lie = false; e.state = 'move'; if (w.y) { e.sit = 0; e.ry = w.y } w.then && w.then() } } }
function spawnPoint(b, mode = '') {
  const lx = b.look[0] - VIEW.x, lz = b.look[1] - VIEW.z, base = Math.atan2(lx, lz), R = mode === 'rise', B = mode === 'boss';
  /* 0.8.1: a beat can name its entrances (the top of a stairway, a train's open doors): most of its zombies come from there */
  const F = typeof b.from === 'function' ? b.from() : b.from;
  if (F && !R && !B) { if (!F.length) return null; if (Math.random() < (b.fromK ?? 0.75)) { const f = F[Math.random() * F.length | 0]; return [f[0] + rnd(-0.35, 0.35), f[1] + rnd(-0.35, 0.35)] } }
  let best = null, bs = -1;
  for (let i = 0; i < 48; i++) { const a = base + rnd(-1, 1) * (R || B ? 0.45 : b.horde ? 0.5 : 0.95), d = R ? rnd(5.5, 10) : B || LVL.mode || b.horde ? rnd(b.d[0], b.d[1] + 6) : rnd(Math.max(4.5, b.d[0] * ARC), Math.max(8, (b.d[1] + 6) * ARC)),  /* 0.14.0 arcade size: they come from about half the distance. The horde keeps its range: it needs the haze to walk out of, or it would pop up in plain view */ x = VIEW.x + Math.sin(a) * d, z = VIEW.z + Math.cos(a) * d;
    if (Math.abs(x) > 38.5 || Math.abs(z) > 38.5 || blocked(x, z) || !freeOfBld(x, z, 0.8)) continue;
    const v = inView(x, z, R || B ? 0.8 : 1.06), h = v && hidden(x, z);  /* 0.6.2: risers and the boss well inside the screen, never at its edge */
    /* behind cover scores best, then past the screen edge, then deep in the haze (fog closes from 16 m) */
    const s = R || B ? (v && !h ? 3 : 0) : h ? 3 : !v ? 2 : d > 26 ? 1 : 0;
    if (s > bs) { bs = s; best = [x, z]; if (s === 3 && Math.random() < 0.5) break } }
  if (best && !R) (G.sps || (G.sps = [0, 0, 0, 0]))[Math.max(0, bs)]++;  /* entry tally for tests: in the open, haze, off-screen, behind cover */
  return best && (bs > 0 || mode === 'open' || B) ? best : null;
}
function cullBehind() {  // zombies left far behind the rail are dropped quietly (no score)
  for (const e of EN) { if (!e.alive || e.stay) continue; const dx = e.x - VIEW.x, dz = e.z - VIEW.z, d = Math.hypot(dx, dz); if (d > 13 && (dx * VIEW.tx + dz * VIEW.tz) < -4 || d > 46) { e.alive = false; e.dead = 6; e.c.root.visible = false } }
}
function startBeat(i) {
  const b = G.stopNode.stop.beats[i]; G.beat = i; G.q = []; G.beatT = b.wait ?? (b.horde ? 1.4 : 0.45); const turn = Math.max(0, Math.abs(wrapA(yawTo(b.look[0], b.look[1]) - VIEW.yw)) - 0.4) / 3; G.beatT += turn;  /* 0.19.0 nobody comes in until you have turned to face them */ LVL.beat?.(b, G);  /* 0.8.0 less dead air at each beat (was 2.2 / 1.1 s); 0.8.1 a beat may wait (the train) */
  for (const [t, n] of b.waves) for (let k = 0, m = b.horde || b.boss ? n : Math.max(1, Math.round(n * 0.85)); k < m; k++) G.q.push(t); if (b.top && b.horde) G.q.sort(() => Math.random() - 0.5);  /* 0.15.0 a few at a time, each one worth a shot (was a swarm) */ G.grp = 0; if (!b.horde) G.q.sort(() => Math.random() - 0.5);
  G.spFail = 0;
  G.beatA = 0; G.runN = 0; SW.n = 0; SW.w = undefined; if (Array.isArray(b.from) && (b.ways = null, true)) for (const w of waysOf(b)) { w.i = 0; w.t = -9 }
  /* 0.20.0 when you have to turn for it, the front of the wave is already on its way */
  /* 0.23.0 one you walked past on the way in is behind you now: the camera swung round to it and off the shot. It is gone */
  if (Array.isArray(b.from) && !LVL.mode && i === 0) for (const e of EN) if (e.alive && !e.lie && !e.sit && e.type !== 'boss' && unseen(e.x, e.z)) { e.alive = false; e.dead = 6; e.c.root.visible = false }
  { let n = Math.max(0, G.pre || 0); G.pre = 0; if (!n && !b.horde && !b.boss && !b.train && !b.from && Math.abs(wrapA(yawTo(b.look[0], b.look[1]) - VIEW.yw)) > halfW() * 1.3) n = waiting(b, 3); for (; n > 0; n--) { const j = G.q.indexOf('walker'); if (j < 0) break; G.q.splice(j, 1) } }
  /* 0.34.0 the ones already waiting here take their places in the wave; those with own: true are let go by the level */
  { let k = 0; for (const q of STAYS) { if (q.n !== G.stopNode || q.b !== i || q.s.boss) continue; if (!q.s.scr && !q.s.own) { const j = G.q.indexOf(q.s.t || 'walker'); if (j >= 0) G.q.splice(j, 1) } if (!q.s.own) free(q, G.beatT + (q.s.d ?? rnd(0.2, 0.9) + 1.1 * k++)) } }
  { const b0 = b, n0 = G.stopNode; later(26 + G.beatT, () => { if (G.stopNode === n0 && n0.stop.beats[G.beat] === b0) for (const q of STAYS) if (q.n === n0 && q.b <= i && !q.s.boss) free(q) }) }
  /* 0.2.1: the beat's crate waits until the heavy gun in hand is spent */
  const crate = () => { if (G.state === 'end' || G.state === 'title') return; if (GS.w !== 'rifle') return later(1, crate); /* 0.21.0 only where a shot from your eye reaches it: it could land behind a turnstile, glowing and out of reach */ const a0 = Math.atan2(b.look[0] - VIEW.x, b.look[1] - VIEW.z); let cx = 0, cz = 0; for (let i = 0; i < 24; i++) { const a = a0 + rnd(-0.3, 0.3), L = i < 10 ? 7.5 : 7.5 - (i - 9) * 0.27, sx = Math.sin(a), sz = Math.cos(a); cx = VIEW.x + sx * L; cz = VIEW.z + sz * L; if (!blocked(cx, cz) && !rayCover(VIEW.x, VIEW.z, sx, sz, L - 0.3, 0.45)) break } dropGun(cx, cz, b.crate) }; if (b.crate) later(0.6, crate);
  if (b.screamer) later(b.wait ? b.wait : 0.8, () => { if (STAYS.some(q => q.n === G.stopNode && q.b === i && q.s.scr)) return; /* 0.34.0 it has been standing there since you came in */ if (G.stopNode?.stop.beats[G.beat] !== b) return; const e = G.enterAt('runner', b.screamer[0], b.screamer[1], b); e.scr = true });
  if (b.hint) later(b.boss ? 5.5 : 2.6, () => { if (G.stopNode?.stop.beats[G.beat] === b) banner(b.hint[0], b.hint[1]) });
  if (b.rattle) rattleAt(b.rattle[0], b.rattle[1], b.rattle[2]);
  if (b.burst) later(b.burst[2], () => { if (G.state !== 'play' || G.stopNode?.stop.beats[G.beat] !== b) return; if (burstAt(b.burst[0], b.burst[1], 1)) { W.dirty = true; for (const [x, z] of b.burst[3]) { const w = STAYS.find(q => q.n === G.stopNode && q.s.own && q.s.x === x && q.s.z === z), j = G.q.indexOf('walker'); if (j < 0) { if (w) free(w); continue } G.q.splice(j, 1); if (w) free(w); else spawn('walker', x, z) }  /* the ones who were pushing stand right behind the boards as they fly */ dust(b.burst[0], b.burst[1]); shake(0.45); snd('crumble', { vol: 1, x: b.burst[0], z: b.burst[1], rate: 0.8 }); snd('zmoan', { vol: 0.9, x: b.burst[0], z: b.burst[1] }) } for (const q of STAYS) if (q.n === G.stopNode && q.s.own && !q.out) free(q) }); /* the fence was already down: they come anyway */
  if (b.boss) later(1.2, () => { const BN = LVL.boss || { rig: 'boss', name: 'The Marauder', hint: 'Shoot The Red Ring' }; bossRig(BN.rig); document.querySelector('#boss .lb').textContent = BN.name; /* 0.20.1 the map ends about 16 m past this stop: asking for 23 m or more always failed and the fallback put it on top of you. Now: as far out as the street allows, never nearer than 10 m */
    let p = b.at || null; for (let k = 0; k < 6 && !p; k++) { const q = spawnPoint({ look: b.look, d: [Math.max(10, 15 - k), 15] }, 'boss'); if (q && Math.hypot(q[0] - VIEW.x, q[1] - VIEW.z) > 9.5) p = q }
    if (!p) { const a = Math.atan2(b.look[0] - VIEW.x, b.look[1] - VIEW.z); let d = 16; while (d > 10 && blocked(VIEW.x + Math.sin(a) * d, VIEW.z + Math.cos(a) * d)) d -= 0.5; p = [VIEW.x + Math.sin(a) * d, VIEW.z + Math.cos(a) * d] }  /* 0.5.1: the boss enters in plain view, never behind cover */ const st = STAYS.find(q => q.s.boss && q.n === G.stopNode), w = !st && b.out && (offstage(b, [...b.out, 'from'], 6) || b.out), e = st ? st.e : spawn('boss', ...(w || p)); if (st) { st.out = st.done = true; e.lie = false; e.stay = null; e.state = 'move'; p = [e.x, e.z] } e.hp = e.max = 4600; e.home = [p[0], p[1]]; if (!st && !w && e.c.gore && !unseen(p[0], p[1])) { e.shT = 0; e.c.gore.u.uSh.value = 0 } G.boss = e; $('boss').classList.add('on'); music('boss'); if (w) walkIn(e, p[0], p[1], 2.6, () => reveal(e, BN)); else reveal(e, BN); if (LVL.id === 'tunnel') FLOOD.setBoss(e) });
  if (b.horde) { banner('Here They Come', TOUCH || PADS.on ? 'Aim For The Heads' : 'Shoot Above The Screen For A Grenade'); G.nadeHint = true; snd('roar', { vol: 0.8 }) }
}
/* 0.31.0 a boss is shown before it is fought: two and a half seconds from its boots to its face, the lens closing in, everyone held where they stand. Shooting it cuts the shot short */
function reveal(e, BN) { VIEW.rev = { e, t: 0, d: 2.5, hp: e.hp }; letterbox(true); shake(0.3); snd('roar', { vol: 0.9, x: e.x, z: e.z, rate: 0.85 }); e.hold = 2.5; e.shown = true; e.cool = Math.max(e.cool || 0, 3); for (const o of EN) if (o !== e && o.alive) { o.hold = Math.max(o.hold || 0, 2.4); o.cool = Math.max(o.cool || 0, 3.2) } { const k = ['roar', 'throw', 'attack'].find(k => e.c.acts && e.c.acts[k]); if (k) playClip(e.c, k, { once: true, fade: 0.2, ts: k === 'roar' ? 0.9 : 0.6 }) } later(1.15, () => { if (e.alive) { banner(BN.name, BN.hint); shake(0.45) } }) }
function endReveal() { if (!VIEW.rev) return; VIEW.rev = null; letterbox(false) }
function startStop(ni) {
  G.stopNode = ROUTE[ni]; G.phase = 'stop'; { let k = 0; for (const e of EN) if (e.lie && !e.stay && !e.entr && Math.hypot(e.x - ROUTE[ni].p[0], e.z - ROUTE[ni].p[1]) < 14) wake(e, 0.3 + 0.8 * k++) } G.stop = STOPS.indexOf(ni); G.stopTaken = 0; cullBehind();
  $('stL').textContent = 'Stop ' + (G.stop + 1) + ' Of ' + STOPS.length; $('st').textContent = G.stopNode.stop.name;
  banner(G.stopNode.stop.name, 'Stop ' + (G.stop + 1), true); post(G.stopNode.stop.name); startBeat(0); planNext(G.stop);
}
// fair fights: a zombie that works round beside or behind the camera slides back round to the front (you can't shoot what you can't see)
/* 0.6.2: the edge is the screen's real half-width (a close zombie between 45 and 52 degrees off-centre used to stay off-screen, swiping), out to 6 m */
/* 0.20.0 only the horde, and at a walk: the others keep inside the picture by the places they take, and you turn to any that get round you */
function frontOnly(dt) { const fx = cam.matrixWorld.elements[8] * -1, fz = cam.matrixWorld.elements[10] * -1, fl = Math.hypot(fx, fz) || 1, ux = fx / fl, uz = fz / fl, edgeDot = Math.cos(Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) * 0.82);
  /* 0.37.0 one standing right on the edge of the picture was "gone" to you and "in sight" to the rule that fetches them back: it stood there for up to 14 s. After a second and a half out there it walks in */
  for (const e of EN) { const edge = e.alive && !e.D.horde && !LVL.mode && e.type !== 'boss' && e.oc >= 1.5 && !e.lie && !e.cl && !e.hop && !e.out && !e.entr && !e.fly; if (!e.alive || !e.D.horde && !edge) continue; const dx = e.x - VIEW.x, dz = e.z - VIEW.z, d = Math.hypot(dx, dz); if (d > (edge ? 10 : 6) || d < 0.01) continue;
    const dot = (dx * ux + dz * uz) / d; if (dot > edgeDot) continue;
    const a = Math.atan2(dx, dz), want = Math.atan2(ux, uz); let da = want - a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const na = a + Math.sign(da) * Math.min(Math.abs(da), dt * 2.4 / d), r = d, nx = VIEW.x + Math.sin(na) * r, nz = VIEW.z + Math.cos(na) * r; if (!blocked(nx, nz)) { e.x = nx; e.z = nz } } }
function startWalk() { G.phase = 'move'; G.moveT0 = CLOCK.t; G.s0 = G.s; G.held = 0; G.walkE = null; G.pre = 0; VIEW.sp = 0 }
function nearAlive() { let n = 0; for (const e of EN) if (e.alive && (!e.lie || e.entr) && Math.hypot(e.x - VIEW.x, e.z - VIEW.z) < 48) n++; return n }
/* 0.19.0 something happens on the long walks: a body lying near your line gets up as you come to it */
function stepAmbush(dt, gone, left) {
  for (const e of EN) if (e.lie && !e.stay && e.alive && Math.hypot(e.x - VIEW.x, e.z - VIEW.z) < 7.8 && left > 4) { wake(e); G.walkE = e }
  /* 0.20.0 round the corner you are about to turn, the front of the next wave is already walking */
  const nx = ROUTE[STOPS[G.stop + 1]], b = nx && nx.stop.beats[0]; if (b && left < 8 && !G.pre && !b.horde && !b.boss && !b.from && Math.abs(wrapA(Math.atan2(b.look[0] - nx.p[0], b.look[1] - nx.p[1]) - VIEW.yw)) > halfW() * 1.25) G.pre = waiting(b, 3, nx.p[0], nx.p[1]) || -1
}
function stepDirector(dt) {
  if (G.phase === 'move') {
    const next = ROUTE[STOPS[G.stop + 1]], goal = next ? next.s : ROUTE_LEN;  // the next stop by index (a distance test skipped a stop when the rail ended within 1 cm of it)
    const left = goal - G.s, gone = G.s - G.s0;
    /* 0.19.0 turn first, then walk: while you still face the wrong way at the start of a walk your feet wait for your head. A zombie on the way slows you, and one in your face stops you until it is down (20 s at most, so nothing can hold the ride for good) */
    let top = 5.2 * clamp(left / 1.5, 0.22, 1); if (gone < 3) top *= clamp(1.45 - Math.abs(wrapA(VIEW.yw - yawAt(G.s + 1))) / 1.1, 0, 1);
    stepAmbush(dt, gone, left); if (G.held < 20) { let d = 9; for (const e of EN) if (e.alive && !e.lie) { const q = Math.hypot(e.x - VIEW.x, e.z - VIEW.z); if (q < d && Math.abs(wrapA(yawTo(e.x, e.z) - yawAt(G.s))) < 1.2) d = q } if (d < 6.5) { top *= clamp((d - 3.4) / 3.1, 0, 1); G.held += dt } }
    const sp = VIEW.sp = (VIEW.sp || 0) + clamp(top - (VIEW.sp || 0), -dt * 16, dt * 11); G.speedK = sp / 5.2;
    G.s = Math.min(goal, G.s + sp * dt); VIEW.bob += dt * sp * 1.5;
    if (G.s >= goal - 0.001) { if (next) startStop(ROUTE.indexOf(next)); else win() }
  } else if (G.phase === 'stop') {
    G.speedK = Math.max(0, G.speedK - dt * 2); VIEW.sp = 0;
    /* 0.14.0 the last wave of a stop: push in along the rail, up to 1.5 m */
    { const S0 = G.stopNode, nx = ROUTE[STOPS[G.stop + 1]]; if (nx && S0.stop.beats.length > 1 && G.beat === S0.stop.beats.length - 1 && G.beatT <= 0) G.s = Math.max(G.s, Math.min(G.s + dt * 0.3, S0.s + 1.5, nx.s - 1)) }
    const b = G.stopNode.stop.beats[G.beat]; G.beatT -= dt;
    if (G.beatT <= 0 && G.q.length && !VIEW.rev && !(LVL.shut && LVL.shut())) { G.beatA += dt; /* 0.20.0 it builds: two or three to begin with, one more about every two seconds, up to eight on a PC and six on a phone. Only two ever swing at once */
      const cap = b.horde ? (b.cap ? b.cap() : 150) : Math.min((TOUCH ? 6 : 8) + DIFF.more, 2.6 + DIFF.more + G.beatA * (0.5 + 0.15 * DIFF.more));
      if (AWAKE() < cap && (G.spT -= dt) <= 0) { const t = G.q.shift(), p = entrance(b, G.spFail > 1.5, t); if (p) { enter(t, p); G.spFail = 0; if (p[2] === 'from' && inView(p[0], p[1]) && !hidden(p[0], p[1])) G.pops = (G.pops || 0) + 1 } else { G.q.unshift(t); G.spFail += 0.25; if (G.spFail > 5) { G.q.shift(); G.spFail = 2; G.drops = (G.drops || 0) + 1 } }
        G.spT = t === 'horde' ? AWAKE() < 9 ? 0.07 : rnd(0.1, 0.36) /* 0.37.0 they come on in a stream, not all in one wall */ : !p ? 0.12 : AWAKE() < 2 || SW.dark > 0.5 ? 0.2 : ++G.runN % 4 === 0 ? rnd(1.1, 1.9) : rnd(0.35, 0.75) } }
    /* 0.4.2 (Jacob: "it's frozen at the first round, no enemies or progression"): a stop clears only when no zombie is left near, so one stuck
       behind a car, a wall or the camera kept it waiting forever. One out of sight for 7 s walks back in from a fresh entry point; after two tries it is dropped */
    if ((G.wdT = (G.wdT || 0) - dt) <= 0) { G.wdT = 0.5;
      for (const e of EN) { if (!e.alive || e.state === 'rise') continue;
        if (e.crawl && (e.bleed = (e.bleed || 0) + 0.5) >= 14) { damage(e, 999, 0, 0); continue } /* 0.37.1 a leg gone: it bleeds out, so none can hold a wave open. One held Horde Night's last wave for good */
        /* 0.6.2: seen means well inside the screen (one hugging the edge counted as seen and held a wave), and moving: one stuck on
           a barrier corner for 4 s while still away from you counts as lost too */
        const far = Math.hypot(e.x - VIEW.x, e.z - VIEW.z) > (inView(e.x, e.z, 0.96) && !hidden(e.x, e.z) ? Math.max(3, P.line + 3) : 3), /* 0.37.0 waiting its turn in the line in front of you is not being stuck */ moved = Math.hypot(e.x - (e.wx ?? 1e9), e.z - (e.wz ?? 1e9)) > 0.4;
        if (moved || !far) { e.wx = e.x; e.wz = e.z; e.stuck = 0 } else e.stuck = (e.stuck || 0) + 0.5;
        /* 0.34.0 one that keeps shuffling but gets no nearer for 15 s (behind a shut door) is stuck as well: it held a fight open for good */
        if (e.type === 'walker' || e.type === 'runner' || e.type === 'horde') { const wd = walkDist(e.x, e.z); if (!far || wd < (e.wb ?? 1e10) - 0.6) { e.wb = wd; e.wq = 0 } else if ((e.wq = (e.wq || 0) + 0.5) >= (LVL.mode || inView(e.x, e.z, 0.96) ? 15 : 5)) { /* 0.35.0 5 s when it is out of the picture as well */ e.wq = 0; e.wb = undefined; e.stuck = 4 } }
        /* 0.35.0 (Jacob: "stuck, zombies outside the screen that I could not kill") a plain clock for the story: 3 s near you and outside the picture and it is brought back by a way in, the next time
           it is gone. A glimpse only stops the clock and winds it back; the rules below were wiped clean by one */
        if (!LVL.mode && e.type !== 'boss' && !e.fly && !e.out && !e.entr && !e.lie && !e.scr && SHOW.torch !== e && !(LVL.shut && LVL.shut())) {
          if (Math.hypot(e.x - VIEW.x, e.z - VIEW.z) < 10 && aside(e)) e.oc = Math.min(3, (e.oc || 0) + 0.5); else e.oc = Math.max(0, (e.oc || 0) - 0.5);
          if (e.oc < 3) e.oe = 0; else if (!offLens(e) && (e.oe = (e.oe || 0) + 0.5) >= 5) { e.oe = 0; damage(e, 999, 0, 0); continue } /* 0.37.0 it could not even be walked in (frontOnly) */
          if (e.oc >= 3 && !e.cl && !e.hop && offLens(e)) { e.oc = 0; e.lost = 4; e.stuck = 0; e.re = Math.max(e.re || 0, e.ob ? 2 : 0); e.ob = 1 } }
        if (inView(e.x, e.z, 0.85) && !hidden(e.x, e.z) && (e.stuck || 0) < 4) { e.lost = 0; continue }
        if (e.stuck >= 4) { e.lost = 4; e.stuck = 0 }
        if (e.wq === 0 && e.hidK && (e.lost || 0) < 4 && (e.gain = (e.gain || 0) + 0.5) < 8) continue; /* 0.37.0 still on its way round: it was put back to the start of its way in every 4 s */ e.lost = (e.lost || 0) + 0.5; if (e.crawl && e.lost >= 2.5) { damage(e, 999, 0, 0); continue }  /* 0.19.0 a crawler can't climb after you: out of sight, it bleeds out */
        if (e.lost < 4) continue; e.lost = 0; e.wb = undefined; e.wq = 0; e.re = (e.re || 0) + 1;  /* 0.6.2: 4 s out of sight (was 7) */
        /* 0.5.1: the boss is never dropped; out of sight 7 s, he walks back into plain view */
        if (e.type === 'boss') { const q = unseen(e.x, e.z) && e.home && offstage(b, [...e.home, 'from']); /* 0.34.0 only to somewhere you cannot see: he was put down on a theatre seat in front of you */ if (q) { e.x = q[0]; e.z = q[1]; e.vx = e.vz = 0; e.c.root.position.set(e.x, 0, e.z); if (e.c.gore && !unseen(e.x, e.z)) { e.shT = 0; e.c.gore.u.uSh.value = 0 } } continue }
        /* 0.6.2: it walks back in where you can see it (it used to re-enter from cover or off-screen, and could get lost again) */
        /* 0.20.0 moved only while you can't see it, to a place you can't see. In plain sight it tries another way round; after three tries it drops where it stands */
        if (!(LVL.mode ? unseen(e.x, e.z) : offLens(e))) { e.slot = undefined; e.vx = rnd(-3, 3); e.vz = rnd(-3, 3); if (e.re > 3) damage(e, 999, 0, 0); continue }
        const p = e.re <= (LVL.mode ? 4 : 2) && entrance(b, 1, e.type); if (p) { e.ovB = null;  e.x = p[0]; e.z = p[1]; e.vx = e.vz = 0; e.c.root.position.set(e.x, e.fly || 0, e.z); if (/^(ledge|roof|seat|drown|stair|door)$/.test(p[2])) arrive(e, p); else if (e.c.gore && !unseen(e.x, e.z)) { e.shT = 0; e.c.gore.u.uSh.value = 0 } } else { e.alive = false; e.dead = 6; e.c.root.visible = false } } }
    if (G.beatT <= 0 && !G.q.length && nearAlive() === 0 && !G.boss && !held(G.beat)) {
      if (G.beat + 1 < G.stopNode.stop.beats.length) startBeat(G.beat + 1);
      else { const bonus = 1000 * (G.stop + 1) + (G.stopTaken === 0 ? 2000 : 0); addScore(bonus); clearAir(); if (HSP) { HSP.remove(); HSP = null } banner(G.stopTaken === 0 ? 'Flawless' : 'Clear', '+' + bonus.toLocaleString()); snd('radio', { vol: 0.5 });
        if (G.stop === STOPS.length - 1) { if (LVL.finale) { G.phase = 'done'; clearPickups(); LVL.finale(win, VIEW, letterbox) } else if (ROUTE_LEN - G.s > 1) { startWalk(); G.stopNode = null } else { G.phase = 'done'; later(1.8, win) } } else { startWalk(); G.stopNode = null; music('fight') } }
    }
  }
  routeAt(G.s, _r);
  /* 0.27.0 (Jacob: "targets need all be closer"): a stop has two or three fights facing different ways, so no one spot is near all of them. Each fight can name a few steps toward its own ground (b.step, metres); you walk
     them as it starts, and walk back onto the line after. You really are there: what they walk to and what blocks your shots go with you */
  { const S0 = G.phase === 'stop' && G.stopNode, b = S0 && S0.stop.beats[Math.max(0, G.beat)]; let gx = 0, gz = 0; if (b && b.step) { const lx = b.look[0] - S0.p[0], lz = b.look[1] - S0.p[1], l = Math.hypot(lx, lz) || 1; gx = lx / l * b.step; gz = lz / l * b.step }
    const dx = gx - VIEW.sx, dz = gz - VIEW.sz, l = Math.hypot(dx, dz), v = l > 0.01 ? Math.min(l / dt, 2.6 * clamp(l / 0.8, 0.15, 1)) : 0; VIEW.sv += (v - VIEW.sv) * Math.min(1, dt * 6); const k = l > 1e-4 ? Math.min(1, VIEW.sv * dt / l) : 0; VIEW.sx += dx * k; VIEW.sz += dz * k; if (G.phase === 'stop' && l > 0.05) { VIEW.bob += dt * VIEW.sv * 1.9; G.speedK = Math.max(G.speedK, VIEW.sv / 5.2) } }
  VIEW.x = _r.x + VIEW.sx; VIEW.z = _r.z + VIEW.sz; VIEW.tx += (_r.tx - VIEW.tx) * Math.min(1, dt * 4); VIEW.tz += (_r.tz - VIEW.tz) * Math.min(1, dt * 4);
  P.x = VIEW.x; P.z = VIEW.z; P.vx = P.vz = 0;
  /* 0.37.0 how near to you a body can stand and still have its chest in the picture. The lens hangs ahead of you, and in Horde Night high up: a runner at your feet was below the picture and held the last wave for 30 s */
  { const a = Math.atan(0.72 * Math.tan(cam.fov * Math.PI / 360)) - (VIEW.pt + VIEW.cp), L = clamp((VIEW.h > 1.25 ? (VIEW.h - 1.25) / Math.tan(Math.max(0.12, a)) : 0) + VIEW.dl, 0, 4.2); P.line = (P.line || 0) + (L - (P.line || 0)) * Math.min(1, dt * 2);
    /* 0.37.1 the same for one that crawls */ const g = Math.atan(0.78 * Math.tan(cam.fov * Math.PI / 360)) - (VIEW.pt + VIEW.cp), W = clamp((VIEW.h - 0.35) / Math.tan(Math.max(0.12, g)) + VIEW.dl, 5.1, 8.5); P.low += (W - P.low) * Math.min(1, dt * 2) }
}

// ---------- states ----------
/* 0.26.0 in the boss fight a gun's name goes by the ammo count, off the boss */
function banner(t, s = '', low = false) { $('msg').classList.toggle('low', low); $('msg').classList.toggle('gun', !!G.boss && Object.values(GUN).some(g => g.name === t)); $('msgT').textContent = t; $('msgS').textContent = s; const m = $('msg'); m.classList.remove('on'); void m.offsetWidth; m.classList.add('on') }
const post = cap => { if (SHOWCASE) try { parent.postMessage({ jssCap: cap }, '*') } catch (e) {} };
export function start(li = 0) { if (G.state === 'load' || G.state === 'ride') return Promise.resolve(); /* 0.32.1 the title's buttons are still there under the black card: a click while a level loads does nothing */ return startLevel(li, true) }
/* 0.6.0: load (the first time) and enter a level. fresh: a new run (score and stats reset); otherwise the run carries on from the last level */
/* 0.15.2 the next level is read in and built only while nobody is fighting: building Rosie's in the first seconds of play froze the street for a third of a second at a time */
/* 0.37.3 a level is unpacked and built only behind a loading card: during the first load, or once it is the level asked for. Levels 2 and 3 used to be built on the title
   screen, each a freeze of its own, and any that were late spilled into the first seconds of play. They still download early */
HOLD.wait = () => new Promise(r => { const q = () => !window.__ready || G.state === 'load' && !LV.all[LEVELS[G.lv].world || LEVELS[G.lv].id] ? r() : setTimeout(q, 120); q() });
/* 0.37.3 every picture of a level has arrived before the curtain goes up (six seconds at most): a late one went to the card in the middle of play */
const picsIn = async (root, onP) => { const T = performance.now(), L = new Set(), A = []; root.traverse(o => { if (o.material) for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture && !t.isDataTexture && !t.userData.gone && !L.has(t)) { L.add(t); A.push(t) } } });
  const late = () => { for (const t of L) { const i = t.image; if (!i || i.complete === false) { if (!t.isCompressedTexture && !t.isCubeTexture) return true } else L.delete(t) } return false }; while (late() && performance.now() - T < 6000) await new Promise(r => setTimeout(r, 50));
  if (performance.now() - T >= 6000) for (const t of L) if (!t.image) t.userData.gone = true;  /* 0.38.0 one that never came is waited for once, not at every loading card */
  /* then they go to the card a few at a time, so the loading bar keeps moving (they went in one two-second lump). PC only: a phone sends up just what it draws */
  if (DESK) { let t0 = performance.now(); for (let i = 0; i < A.length; i++) { const im = A[i].image; if (im && im.complete !== false && !A[i].isCubeTexture) R.initTexture(A[i]); if (performance.now() - t0 > 10) { onP && onP(i / A.length); await paint(); t0 = performance.now() } } } };
const lvLoad = li => { const L = LEVELS[li]; if (!L.build) return Promise.resolve(); if (!L.ready) L.r0 = LOAD.done; return L.ready || (L.ready = L.build().catch(e => { L.ready = null; throw e })) };  /* 0.32.1 a failed build is forgotten, so the next try is a real one */
/* 0.32.1 the connection dropped while a level was read in: it tries again by itself, then asks; a click, a key or a pad button tries once more, Esc goes back to the title */
const lvSafe = async (li, live) => { for (let n = 1; ; n++) { try { return await lvLoad(li) } catch (e) { console.warn('level did not load', e); if (!live()) return; if (n % 3) { $('fadeT').textContent = 'Reconnecting'; await new Promise(r => setTimeout(r, 1500 * (n % 3))) } else { $('fadeT').textContent = 'Connection Lost · Shoot To Try Again';
  const esc = await new Promise(r => { let tm = 0, held = true; const end = v => { clearInterval(tm); removeEventListener('pointerdown', go); removeEventListener('keydown', key); r(v) }, go = () => end(false), key = e => end(e.key === 'Escape'); addEventListener('pointerdown', go); addEventListener('keydown', key); tm = setInterval(() => { const d = [...(navigator.getGamepads?.() || [])].some(p => p && p.buttons.some(b => b.pressed)); if (d && !held) end(false); held = d }, 80) });
  if (!live()) return; if (esc) { LV.n++; LOAD.onProg = null; toTitle(); return } $('fadeT').textContent = 'Reconnecting' } if (!live()) return } } };
async function startLevel(li, fresh) {
  const L = LEVELS[li]; if (!L) return; const me = ++LV.n; G.lv = li; window.JSSPAD?.refresh(); document.activeElement?.blur?.();  /* 0.37.3 at once, before the work that holds the page up */
  if (L.build && !LV.all[L.id]) { G.state = 'load'; fadeBar(0); fadeTo(1, L.full || L.name, true); const r0 = L.r0 ?? LOAD.done; LOAD.onProg = () => fadeBar(0.7 * (LOAD.done - r0) / Math.max(1, LOAD.req - r0)); LOAD.onProg(); await lvSafe(li, () => me === LV.n); if (me !== LV.n) return; LOAD.onProg = null; $('fadeT').textContent = L.full || L.name; fadeBar(0.7) }
  const wid = L.world || L.id, moved = LV.cur !== wid;
  if (!LV.warm.has(wid) && !$('fade').classList.contains('bar')) { G.state = 'load'; fadeBar(0); fadeTo(1, L.full || L.name, true); await new Promise(r => setTimeout(r, 720)); if (me !== LV.n) return }  /* 0.37.3 the card is fully up before the heavy work starts, so its fade never sticks */
  useLevel(wid); setCast(wid, R); fitFPS();  /* 0.9.0: a mode can play on another level's world */ setRoute(L); L.reset?.();
  STAYS.length = 0; PLANNED.clear(); G.fades = 0; G.stays = STAYS; G.free = free; G.putStay = putStay; G.walkIn = walkIn; G.enterAt = (t, x, z, b) => enter(t, offstage(b, [x, z, 'from']) || [x, z, 'from']);
  clearEnemies(); clearPickups(); clearFX(); clearGore(); resetAlive(); resetFences(); W.dirty = true; DOORT.clear(); clearLater(); if (resetBarrels) resetBarrels(); for (const n of NADES) S.remove(n.m); NADES.length = 0;
  resetPlayer(ROUTE[0].p[0], ROUTE[0].p[1]); P.c.root.visible = false; P.max = P.hp = SET.easy ? 7 : 5;  /* 0.15.0 lives, as in the others */ P.frags = fresh ? 3 : Math.max(3, P.frags);
  if (fresh) Object.assign(G, { score: 0, maxMult: 1, shots: 0, hits: 0, hs: 0, kills: 0, conts: 0, taken: 0, t0: CLOCK.t, runFrom: li });
  Object.assign(G, { state: 'play', chain: 0, chainT: 0, stop: -1, beat: -1, phase: 'move', s: 0, q: [], spT: 0, stopTaken: 0, boss: null, paused: false, moveT0: CLOCK.t, speedK: 0, stopNode: null, scoreDirty: true, hpDirty: true,
    lv0: { score: G.score, kills: G.kills, hs: G.hs, shots: G.shots, hits: G.hits, taken: G.taken, conts: G.conts, t: CLOCK.t } });
  startWalk(); routeAt(0, _r); VIEW.yw = Math.atan2(_r.tx, _r.tz); VIEW.x = _r.x; VIEW.z = _r.z; VIEW.tx = _r.tx; VIEW.tz = _r.tz; VIEW.lx = VIEW.x + _r.tx * 12; VIEW.ly = 1.35; VIEW.lz = VIEW.z + _r.tz * 12;
  planNext(-1); stepBodies(0, true);  /* 0.20.0 the first bodies are down before the picture comes up */
  VIEW.dk = 0; VIEW.h = EYE; VIEW.dl = VIEW.cp = VIEW.bt = VIEW.sx = VIEW.sz = VIEW.sv = 0; VIEW.ck = 1;
  if (moved) { cam.position.set(VIEW.x, EYE, VIEW.z); cam.lookAt(VIEW.lx, VIEW.ly, VIEW.lz); cam.updateMatrixWorld(); R.shadowMap.needsUpdate = true;
    /* 0.15.1 another level has other lights, so its shaders are new the first time: build them behind the black card instead of freezing for 4 s */
    if (!LV.warm.has(wid)) { LV.warm.add(wid); if (!$('fade').classList.contains('bar')) fadeBar(0); G.state = 'load'; fadeTo(1, L.full || L.name, true); fadeBar(0.7); await new Promise(r => setTimeout(r, 60)); rewarm(); await buildShaders(cam, null, k => fadeBar(0.7 + 0.15 * k)); await picsIn(S, k => fadeBar(0.85 + 0.12 * k)); if (me !== LV.n) { unwarm(); return } fadeBar(1); await paint(); VM2.env = LOOK.env || null; warmDraw(); unwarm(); setCast(wid, R); /* 0.33.0 the warm-up puts everyone's pictures on the card: hand back those who are not in this level */ if (DESK) for (let i = 0; i < 5; i++) { R.shadowMap.needsUpdate = true; draw(); await paint(); if (me !== LV.n) return } /* 0.32.0 the first full-size pictures take the card 40-80 ms each: they are made under the loading card */ G.state = 'play'; G.t0 += CLOCK.t - G.moveT0; G.lv0.t = G.moveT0 = CLOCK.t } }
  $('stL').textContent = L.place; $('st').textContent = L.time; setGun('rifle'); for (const id of ['title', 'end', 'cont', 'pause', 'tally']) $(id).classList.remove('on'); $('boss').classList.remove('on');
  $('hud').classList.add('on'); document.body.classList.add('play'); ambience(true); music('fight'); banner(L.mode ? L.name : 'Level ' + (li + 1), L.mode ? L.tag : L.full || L.name); post(L.place + ', ' + L.time); VIEW.rev = VIEW.fly = null; VIEW.arr = L.arrive ? 1 : 0; letterbox(!!L.arrive); hush(); if (L.radio) later(3.2, () => { if (G.lv === li && G.state === 'play') radio(L.radio) });
  document.documentElement.classList.remove('sc-wait'); hud(true); fadeTo(0);
}
/* the black card between levels (and over a level's first load) */
function fadeTo(on, text = '', bar = false) { const f = $('fade'); f.classList.toggle('on', !!on); f.classList.toggle('bar', bar); $('fadeT').textContent = text }
/* 0.25.0 the loading bars show real work: files in, then the scene being built, then shaders ready. They never run backward */
let ldK = 0; function loadBar(k, text) { if (!$('ldT')) return; ldK = Math.max(ldK, Math.min(1, k)); $('ldT').textContent = text; $('ldN').textContent = Math.round(ldK * 100) + '%'; $('ldB').style.transform = `scaleX(${ldK})` }
const paint = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r() } }; requestAnimationFrame(() => setTimeout(f)); setTimeout(f, 60) }), loadStep = (k, text) => { loadBar(k, text); return paint() };
let fdK = 0; const fadeBar = k => { fdK = k ? Math.max(fdK, k) : 0; $('fadeB').style.transform = `scaleX(${fdK})` };
function contScreen() { G.state = 'cont'; G.contT = 9.99; AIM.down = false; $('cont').classList.add('on'); document.body.classList.remove('play'); if (G.bot) later(1.5, doContinue) }
function doContinue() { if (G.state !== 'cont') return; G.conts++; G.score = G.lv0.score + Math.floor((G.score - G.lv0.score) * 0.5); /* 0.32.2 a continue halves what this level earned: halving the whole run gave the level a score below zero */ $('cont').classList.remove('on'); document.body.classList.add('play'); G.state = 'play';
  P.dead = false; P.hp = P.max; P.inv = 3.5; P.vx = P.vz = 0; CAM.trauma = 0; VIEW.kick = 0; G.hpDirty = G.scoreDirty = true; if (GS.w === 'rifle') { GS.mag = GUN.rifle.mag; GS.rel = 0; hudAmmo() }
  /* 0.37.0 you come back to a fight you can read. Whoever stood over you is thrown off one after another, everyone else near is shoved back and has to walk in again, and nobody swings for two and a half seconds.
     (All within 5 m used to drop dead in the same frame, and the ones behind them swung at once.) The view settles on the fight's own shot */
  let n = 0; for (const e of EN.filter(e => e.alive && !e.lie && !e.fly && e.state !== 'rise').sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))) { const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; e.cool = Math.max(e.cool, 2.5 + 0.25 * n);
    if (e.type === 'boss') { if (e.state !== 'roar') { e.state = 'move'; e.t = 0 } e.hold = Math.max(e.hold || 0, 1.6); continue } if (e.state === 'wind' || e.state === 'lunge') { e.state = 'move'; e.t = 0 }
    if (d < 9) { const i = n++; later(0.05 + d * 0.05 + rnd(0, 0.08), () => { if (!e.alive || e.cl || e.hop) return; if (d < Math.max(3, P.line + 0.6) && i < 8) return damage(e, 9999, ux, uz, 3, true); const v = Math.min(11, (10 - d) * 2.6); if (e.c.horde) reel(e, ux, uz, true); else { e.zn = 'chest'; react(e, ux, uz, 'shotgun') } e.vx = ux * v; e.vz = uz * v; e.hold = e.flinch = rnd(0.7, 1.2) }) } }
  if (G.phase === 'stop' && !G.boss) { VIEW.off = 0; VIEW.none = VIEW.side = 0 }
  explosion(P.x + VIEW.tx * 3, P.z + VIEW.tz * 3, 0.4, { debris: false }); banner('Back In', 'Score Halved') }
function endScreen(won) {
  G.state = 'end'; document.body.classList.remove('play'); $('hud').classList.remove('on'); $('cont').classList.remove('on'); AIM.down = false; ambience(false); music(null);
  const acc = G.shots ? Math.round(G.hits / G.shots * 100) : 0, secs = Math.round(CLOCK.t - G.t0);
  const grade = rankOf(acc, G.kills ? G.hs / G.kills : 0, G.taken, G.conts, won);
  $('eH').textContent = won ? LVL.clear : 'Game Over'; $('eT').textContent = 'Final Score ' + G.score.toLocaleString(); $('eR').innerHTML = '<small>Rank</small>' + grade;
  $('eS').innerHTML = [['Kills', G.kills], ['Headshots', G.hs], ['Accuracy', acc + '%'], ['Best Combo', 'X' + G.maxMult], ['Continues', G.conts], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  $('end').classList.add('on'); post(won ? LVL.clear : 'Game Over'); if (G.bot && SHOWCASE) later(5, start);
  try { const b = +localStorage.getItem('da_best') || 0; if (G.score > b) localStorage.setItem('da_best', G.score) } catch (e) {}
}
function win() { if (G.state === 'cont') { later(0.5, win); return } /* 0.32.1 the last one fell as you did: the win waits for you to continue (it was thrown away, and the empty level never ended) */ if (G.state !== 'play') return; if (LEVELS[G.lv + 1] && !LEVELS[G.lv + 1].mode && !LEVELS[G.lv + 1].soon && !LVL.mode) tally(); else endScreen(true) }  /* 0.9.0: a mode ends on the score, never chains */
const rankOf = (acc, hsr, taken, conts, won) => { const gp = acc * 0.5 + hsr * 100 * 0.3 + Math.max(0, 100 - taken) * 0.2 - conts * 12; return !won ? 'D' : gp >= 62 && !conts ? 'S' /* 0.32.2 an S is a run without a continue */ : gp >= 50 ? 'A' : gp >= 38 ? 'B' : 'C' };
/* 0.6.0: the tally after each level (its own kills, headshots, accuracy, score and rank), then the ride on to the next */
function tally() { if (TOUCH) lvLoad(G.lv + 1).catch(() => {});
  G.state = 'tally'; document.body.classList.remove('play'); $('hud').classList.remove('on'); AIM.down = false; music(null); ambience(false);
  const a = G.lv0, kills = G.kills - a.kills, hs = G.hs - a.hs, shots = G.shots - a.shots, hits = G.hits - a.hits, acc = shots ? Math.round(hits / shots * 100) : 0, secs = Math.round(CLOCK.t - a.t);
  $('tH').textContent = LVL.clear; $('tT').textContent = 'Level ' + (G.lv + 1) + ' · ' + LVL.name; $('tR').innerHTML = '<small>Rank</small>' + rankOf(acc, kills ? hs / kills : 0, G.taken - a.taken, G.conts - a.conts, true);
  $('tS').innerHTML = [['Kills', kills], ['Headshots', hs], ['Accuracy', acc + '%'], ['Damage', Math.round(G.taken - a.taken)], ['Level Score', (G.score - a.score).toLocaleString()], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  const N = LEVELS[G.lv + 1]; $('tN').textContent = 'Next · Level ' + (G.lv + 2) + ' · ' + (N.full || N.name);
  $('tally').classList.add('on'); post(LVL.clear); G.tallyT = G.bot ? 2.5 : 15; snd('radio', { vol: 0.5 });
}
function nextLevel() { if (G.state !== 'tally') return; G.state = 'ride'; $('tally').classList.remove('on'); const n = G.lv + 1, N = LEVELS[n];
  fadeTo(1, 'Level ' + (n + 1) + ' · ' + (N.full || N.name)); setTimeout(() => startLevel(n, false), 900) }
export function pause() { if (G.state !== 'play') return; G.paused = true; AIM.down = false; $('pause').classList.add('on'); document.body.classList.remove('play'); pauseAudio(true); document.documentElement.classList.add('paused') }
export function resume() { G.paused = false; $('pause').classList.remove('on'); document.body.classList.add('play'); pauseAudio(false); document.documentElement.classList.remove('paused'); last = performance.now() }
function toTitle() { G.state = 'title'; VIEW.dk = 0; G.paused = false; clearLater(); VIEW.rev = VIEW.fly = null; VIEW.arr = 0; letterbox(false); hush(); clearEnemies(); clearPickups(); useLevel('block'); fitFPS(); setRoute(LEVELS[0]); fadeTo(0); ['pause', 'end', 'cont', 'tally'].forEach(i => $(i).classList.remove('on')); $('hud').classList.remove('on'); document.body.classList.remove('play'); ambience(false); music(null); pauseAudio(false); $('title').classList.add('on') }

// ---------- HUD ----------
let hudN = 0;
function hudAmmo() { const am = $('am'); if (GS.w === 'rifle') { am.textContent = GS.rel > 0 ? '--' : GS.mag; $('amw').classList.toggle('empty', GS.mag === 0) } else { am.textContent = GS.ammo; $('amw').classList.remove('empty') }
  { const r = $('rds'), n = GS.w === 'rifle' ? GUN.rifle.mag : 0; if (r.children.length !== n) r.innerHTML = '<i></i>'.repeat(n); for (let i = 0; i < n; i++) r.children[i].classList.toggle('x', i < n - GS.mag || GS.rel > 0) } $('gw').classList.toggle('none', !P.frags);
  $('wn').textContent = GUN[GS.w].name; $('gn').textContent = P.frags; $('rl').classList.toggle('on', GS.w === 'rifle' && GS.mag === 0 && GS.rel <= 0) }
function hud(force) {
  if (G.scoreDirty || force) { $('sc').textContent = G.score.toLocaleString(); G.scoreDirty = false }
  const m = mult(); if (m > G.maxMult) G.maxMult = m; $('cb').textContent = 'X' + m + ' Combo'; $('cb').classList.toggle('on', m >= 2); $('cbar').firstChild.style.width = (G.chainT / 2.6 * 100) + '%';
  if (G.hpDirty || force || (hudN & 7) === 0) { const n = Math.max(0, P.hp), el = $('hpb'); if (el.children.length !== P.max) el.innerHTML = '<i></i>'.repeat(P.max); for (let i = 0; i < P.max; i++) el.children[i].classList.toggle('x', i >= n);
    $('hpw').classList.toggle('lowhp', P.hp <= 1); $('low').classList.toggle('on', P.hp === 1); G.hpDirty = false }
  if (G.boss) $('bossI').style.width = Math.max(0, G.boss.hp / G.boss.max * 100) + '%';
  if (force) hudAmmo();
}
// lock-on rings (Virtua Cop): a red ring closes on a zombie winding up a swipe; it lands when the ring closes. Shooting it staggers the swipe
/* 0.14.0 rings are sized to the zombie, 18 to 40% of the short side of the screen. The Marauder's ring sits on his weak point all the time and closes as he winds up */
const chestOf = (e, o) => { const H = hitBones(e.c); return H ? H.chest.getWorldPosition(o) : o.set(e.x, 1.35 + (e.c && e.c.root ? e.c.root.position.y || 0 : 0), e.z) };
const LOCKS = []; function stepLocks() { let n = 0; const sh = Math.min(innerWidth, innerHeight);
  if (G.state === 'play') for (const e of EN) { const boss = e.type === 'boss'; if (!e.alive || (!boss && e.state !== 'wind')) continue;
    if (boss) weakPos(e, _sp); else chestOf(e, _sp);  /* 0.24.0 on the body itself: over a crawler it was drawn a metre above it, round nothing */ const dist = _sp.distanceTo(cam.position); _sp.project(cam); if (_sp.z > 1) continue;
    let el = LOCKS[n]; if (!el) { el = document.createElement('div'); el.className = 'lock'; document.body.appendChild(el); LOCKS.push(el) } n++;
    const atk = !boss || e.state === 'throw' || e.state === 'cwind', k = !atk ? 0 : clamp(e.t / (e.state === 'cwind' ? CWIND * DIFF.tell : e.crawl ? tellOf(e) * 1.1 : tellOf(e)), 0, 1), hpx = innerHeight / (2 * dist * Math.tan(cam.fov * Math.PI / 360));
    const sz = boss ? clamp(hpx * 1.0, sh * 0.09, sh * 0.3) * (atk ? 1.9 - k * 0.9 : 1) : clamp(hpx * 1.3, sh * 0.18, sh * 0.4) * (1 - k * 0.6); /* 0.15.2 one size, scaled: changing its width laid out and repainted the ring every frame */ const B = Math.round(sh * 0.4); if (el.B !== B) { el.B = B; el.style.width = el.style.height = B + 'px' } if (!el.on) { el.on = true; el.style.display = 'block' }
    el.style.transform = `translate(${(_sp.x + 1) / 2 * innerWidth - sz / 2}px,${(1 - _sp.y) / 2 * innerHeight - sz / 2}px) scale(${sz / B})`; el.classList.toggle('hot', atk && k > 0.7) }
  for (let i = n; i < LOCKS.length; i++) if (LOCKS[i].on) { LOCKS[i].on = false; LOCKS[i].style.display = 'none' } }
/* 0.15.2 paint each on-screen overlay once, all but invisible, before the title: the browser froze for up to a fifth of a second the first time each one showed */
async function warmHud() { const w = document.createElement('div'); w.style.cssText = 'position:fixed;inset:0;opacity:.01;pointer-events:none;z-index:9999';
  for (const id of ['hud', 'msg', 'hurt', 'xh', 'boss']) { const c = $(id).cloneNode(true); c.classList.add('on', 'hit'); c.style.cssText += ';display:block;opacity:1;animation:none'; /* 0.32.1 with what only shows after the first shot: spent rounds, the combo line */ const q = s => c.querySelector(s); if (id === 'hud') { q('#rds').innerHTML = '<i></i><i class="x"></i>'.repeat(4); for (const [s, t] of [['#cb', 'X2 Combo'], ['#wn', '.44 Magnum'], ['#gn', '3'], ['#am', '6789']]) { q(s).textContent = t; q(s).classList.add('on') } } w.appendChild(c) }
  for (const k of ['lock', 'lock hot', 'pop', 'pop hs']) { const d = document.createElement('div'); d.className = k; d.textContent = k[0] === 'p' ? '100' : ''; d.style.cssText = 'display:block;width:40vh;height:40vh'; w.appendChild(d) }
  document.body.appendChild(w); for (let i = 0; i < 3; i++) await new Promise(r => setTimeout(r, 50)); w.remove() }
function stepXH(dt) { const el = $('xh'); el.style.transform = `translate(${AIM.x}px,${AIM.y}px) scale(var(--xs,1))`;  /* scale after the move, so it stays centred on the aim */ if (xhT > 0 && (xhT -= dt) <= 0) el.classList.remove('hit', 'kill') }

// ---------- the showcase bot: aims at the nearest zombie on screen and holds the trigger ----------
function stepBot(dt) {
  let best = null, bd = 1e9; for (const e of EN) { if (!e.alive) continue; if (G.botHuman && hidden(e.x, e.z)) continue;  /* test bot that plays like a person: only what it can see */
    if (e.type === 'boss') weakPos(e, _sp).project(cam); else { const hb = headBone(e); if (hb) { hb.getWorldPosition(_sp); _sp.y -= 0.12 } else _sp.set(e.x, 1.45 + (e.c && e.c.root ? e.c.root.position.y || 0 : 0), e.z); _sp.project(cam); if (Math.abs(_sp.x) < 0.95) _sp.y = clamp(_sp.y, -0.9, 0.9) } if (_sp.z > 1 || Math.abs(_sp.x) > 0.95 || Math.abs(_sp.y) > 0.95) continue; const d = Math.hypot(e.x - VIEW.x, e.z - VIEW.z); if (d < bd) { bd = d; best = _sp.clone() } }
  for (const p of PICK) if (p.kind === 'gun' && p.t < p.life) { _sp.set(p.x, 0.6, p.z).project(cam); if (_sp.z < 1 && Math.abs(_sp.x) < 0.9 && Math.abs(_sp.y) < 0.9) { best = _sp.clone(); break } }
  if (!best) { G.botFire = false; AIM.x += (innerWidth / 2 - AIM.x) * dt * 2; AIM.y += (innerHeight * 0.55 - AIM.y) * dt * 2; return }
  const tx = (best.x + 1) / 2 * innerWidth, ty = (1 - best.y) / 2 * innerHeight, k = 1 - Math.exp(-dt * 9); AIM.x += (tx - AIM.x) * k; AIM.y += (ty - AIM.y) * k;
  G.botFire = Math.hypot(tx - AIM.x, ty - AIM.y) < 40;
  if (P.frags > 0 && alive() > 14 && Math.random() < dt * 0.4) throwNade();  /* the bot keeps its bombs for crowds */
}

// ---------- the frame ----------
let last = performance.now(), perfT = 0, perfN = 0;
function tick(rdt, doDraw = true) {
  CLOCK.f = (CLOCK.f || 0) + 1; CLOCK.k = Math.min(1, rdt * 60); CLOCK.h = Math.min(0.034, rdt * 2.5);
  let dt = Math.min(0.05, rdt); if (CAM.stop > 0) { CAM.stop -= dt; dt *= 0.08 } const sdt = dt * timeScale();
  CLOCK.t += sdt; stepLater(); beginFX();
  if (G.state === 'play') {
    VM.visible = !SET.lg && !P.dead && !VIEW.fly; if (VMR.fill) { const u = LVL.id === 'subway' || LVL.id === 'tunnel' || LVL.id === 'hospital' || LVL.id === 'dawn' ? 2 : LVL.id === 'diner' || LVL.id === 'orpheum' ? 1 : 0; VMR.fill.intensity = [1.1, 1.6, 2][u]; VMR.fill.color.setHex(u === 2 ? 0xe2e8f0 : 0xffd2a0); VMR.fill.position.x = u ? -0.3 : 0.25 }  /* 0.26.1 indoors the light sits on the side of the gun that faces you: from the right it only caught the top edge */ stepDirector(sdt); stepBodies(sdt); stepStays(sdt); stepShow(sdt);
    if ((CLOCK.f & 7) === 0) { flow(P.x, P.z); FRONT.way = FRONT.on && flowFront(cam.position.x, cam.position.z, FRONT.yaw, P.x, P.z) }
    stepView(sdt, rdt); if (G.bot) stepBot(rdt); stepGun(sdt); stepNades(sdt);
    frontOnly(sdt); stepEnemies(dt, sdt); stepOut(sdt); stepClimb(); stepFallen(sdt); stepPickups(sdt); LVL.step?.(sdt);
    if ((G.chainT -= sdt) <= 0) { G.chainT = 0; G.chain = 0 }
    if (++hudN % 3 === 0) hud();
    if (P.inv > 0) P.inv -= sdt;
  } else if (G.state === 'cont') { stepView(sdt, rdt); G.contT -= rdt; $('cN').textContent = Math.max(0, Math.floor(G.contT)); if (G.contT <= 0) endScreen(false) }
  else if (G.state === 'tally') { G.tallyT -= rdt; $('tC').textContent = 'Continue In ' + Math.max(0, Math.ceil(G.tallyT)); if (G.tallyT <= 0) nextLevel() }
  else if (G.state === 'ride' || G.state === 'load') {}
  else { G.speedK = 0; if (G.state !== 'end' && G.state !== 'tally') stepTitleCam() }  /* the score comes up over the last thing you saw */
  drawHorde(sdt); stepProps(sdt); stepWorld(sdt, VIEW.x + VIEW.tx * 10, VIEW.z + VIEW.tz * 10); stepFX(sdt); HITLIGHT.value.w = Math.max(0, HITLIGHT.value.w - sdt * HLF); stepGore(sdt); stepAlive(sdt, VIEW.x, VIEW.z, EN, G.state === 'play' && G.phase === 'move' ? VIEW : null);
  if (G.state === 'play') stepAmbience(sdt, W.fires, [-25, -25]);
  FX.blobs.begin(); for (const e of EN) if (e.alive || e.dead < 3) FX.blobs.put(e.x, e.z, e.type === 'boss' ? 3.4 : 1.2); FX.blobs.end();
  stepXH(rdt); stepLocks(); stepFences(sdt, EN); stepStill();
  if (doDraw && G.state !== 'load') {  /* nothing is drawn under the loading card: a draw would wait for the unfinished shaders */ if (CLOCK.f & 1 || !R.shadowMap.enabled) R.shadowMap.needsUpdate = true; draw() }
}
/* 0.6.0 zombies climbing over fences, dumpsters, window sills and the serving hatch: those boxes hide them and stop bullets but
   don't block their path, so the body is lifted over the top as it crosses */
function stepClimb() { const C = W.boxes; for (const e of EN) { if (!e.alive || e.fly || e.state === 'rise') continue; let y = 0;
  if (e.cl || e.hop) continue; for (const b of C) { if (!b.climb || !b.on || !b.ramp && !e.D.horde) continue; const dx = e.x - b.cx, dz = e.z - b.cz;
    /* 0.8.1 stairs: a ramp lifts a zombie in step with how far up it is (b.ramp is the climb direction; [0, 0] is a flat landing) */
    if (b.ramp) { if (Math.abs(dx) > b.hx + 0.05 || Math.abs(dz) > b.hz + 0.05) continue; const [ax, az] = b.ramp;
      const t = ax ? (dx / b.hx * ax + 1) / 2 : az ? (dz / b.hz * az + 1) / 2 : 1; y = Math.max(y, b.h * Math.min(1, Math.max(0, t)) + (t > 0.03 && t < 0.98 ? (e.c.ft ? 0.02 : 0.09) : 0)); continue } if (Math.abs(dx) > b.hx + b.hz + 1 || Math.abs(dz) > b.hx + b.hz + 1) continue;
    const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ex = Math.max(0, Math.abs(lx) - b.hx), ez = Math.max(0, Math.abs(lz) - b.hz), m = 0.6; if (ex > m || ez > m) continue;
    y = Math.max(y, b.h * Math.sin((1 - Math.max(ex, ez) / m) * Math.PI / 2)) }
  if (y > 0) e.c.root.position.y = e.ry = e.ry === undefined ? y : e.ry + (y - e.ry) * 0.35; else e.ry = undefined } }
// the title screen: a slow look down Hollis Street
function stepTitleCam() { const t = CLOCK.t * 0.05; VIEW.x = 2.8 + Math.sin(t) * 0.8; VIEW.z = 31; VIEW.tx = 0; VIEW.tz = -1;
  cam.position.set(VIEW.x, EYE + 0.4, VIEW.z); cam.lookAt(Math.sin(t * 0.7) * 4, 1.6, 0); cam.updateMatrixWorld(); CAM.x = VIEW.x; CAM.z = VIEW.z; VM.visible = false;
  const tch = W.torch; if (tch) tch.intensity = 0;  /* 0.15.1 dimmed, never hidden: hiding a light changes the light count, and every shader on the street was rebuilt for it (14 s on the first title frame, and again on a first death) */ }
/* 0.13.1 no frame cap: the game draws at the screen's refresh rate (0.8.0 held it at 60). Everything steps by real time, so speed is the same at any rate */
function frame(now) { requestAnimationFrame(frame); if (G.manual) return; const raw = (now - last) / 1000; last = now; stepPad(raw); if (G.paused) return;
  const n = Math.min(4, Math.max(1, Math.ceil(raw / (1 / 30) - 0.01))), st = Math.min(raw, 4 / 30) / n; for (let i = 0; i < n; i++) tick(st, i === n - 1);
  if (G.state === 'play') { if (raw < 0.1) { perfT += raw; perfN++ } if (perfT > 3) { if (perfT / perfN > 1 / 50) lowerRes(); perfT = perfN = 0 } } }

// ---------- title buttons and settings ----------
/* 0.25.0 sound and music levels, in quarters */
const volApply = () => { const t = v => v ? v * 25 + '%' : 'Off'; $('bSND').textContent = t(SET.snd); $('bMUS').textContent = t(SET.mus); setSfxVol(SET.snd / 4); if (SET.mus) { setMusicOn(true); setMusicVol(0.2 * SET.mus / 4) } else setMusicOn(false); try { localStorage.setItem('da_snd', SET.snd); localStorage.setItem('da_mus', SET.mus) } catch (e) { } };
for (const [b, k] of [['bSND', 'snd'], ['bMUS', 'mus']]) $(b).onclick = () => { SET[k] = (SET[k] + 4) % 5; volApply() };
function applySet() { document.documentElement.classList.toggle('lg', SET.lg); document.documentElement.classList.toggle('noxh', !SET.xh);
  $('bXH').textContent = SET.xh ? 'On' : 'Off';
  if (/[?&]easy\b/.test(location.search)) SET.easy = true; else if (/[?&]normal\b/.test(location.search)) SET.easy = false;
  Object.assign(DIFF, SET.easy ? { tell: 1.5, wind: 1, grace: 1.4, hit: 1.3, inv: 2, dmg: 1, hp: 1, sp: 1, stag: 1, more: 0 } : /* 0.27.0 (Jacob: "raise the difficulty for normal") */ { tell: 0.85, wind: 3, grace: 0.5, hit: 1, inv: 1, dmg: 1, hp: 1.55, sp: 1.12, stag: 0.65, more: 1 }); for (const b of $('bEZ').children) { const on = (b.dataset.ez === '1') === SET.easy; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on) }
  try { localStorage.setItem('da_easy', SET.easy ? '1' : '0'); localStorage.setItem('da_xh', SET.xh ? '1' : '0') } catch (e) {} }
/* 0.36.0 the studio's one light gun mode (lib/jss-lightgun.js): no gun in hand, the shared crosshair, pace, impact and calibration */
JSSGun.hook({ playing: () => G.state === 'play' && !G.paused && !G.bot, changed: on => { SET.lg = on; applySet() }, own: '#xh', grow: '.btn,.seg button' });
$('bXH').onclick = () => { SET.xh = !SET.xh; applySet() };
$('bEZ').onclick = e => { const b = e.target.closest('[data-ez]'); if (b) { SET.easy = b.dataset.ez === '1'; applySet() } };
/* 0.12.3 Low Graphics: model textures are sized when they load, so switching saves the choice and reloads */
$('bGFX').textContent = LOWGFX ? 'Low' : 'High';
$('bGFX').onclick = () => { try { localStorage.setItem('da_gfx', LOWGFX ? 'high' : 'low') } catch (e) {} location.reload() };
$('bPlay').onclick = () => { unlock(); start(0) };
$('bAgain').onclick = () => start(G.runFrom || 0);
$('lvRow').innerHTML = LEVELS.map((L, i) => L.soon ? '' : `<button class="lv" data-lv="${i}"><img src="beta/ui/lv-${L.id}.webp?v=${VERSION}" alt=""><span><small>${L.mode ? 'Survival' : 'Level ' + (i + 1)}</small>${L.name}</span></button>`).join('');
$('lvRow').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (b) { unlock(); start(+b.dataset.lv) } });
$('bNext').onclick = nextLevel; $('bMenu').onclick = toTitle; $('cont').onclick = () => { if (G.contT < 9.2) doContinue() };   /* any shot counts, after a beat so a panicked trigger can't skip the screen */
$('pResume').onclick = resume; $('pRestart').onclick = () => { resume(); start(G.lv || 0) }; $('pQuit').onclick = toTitle;
/* 0.17.0 sheets (Settings, How To Play, What's New, Credits) open over the title or the pause screen; Back, B or Esc closes the one on top */
const SHEETS = ['set', 'how', 'changes', 'cred'];
function sheet() { const id = SHEETS.find(i => $(i).classList.contains('on')); if (!id) return false; $(id).classList.remove('on'); return true }
document.addEventListener('click', e => { const o = e.target.closest && e.target.closest('[data-open]'); if (o) { sheet(); $(o.dataset.open).classList.add('on'); const s = $(o.dataset.open).querySelector('.scroll'); if (s) s.scrollTop = 0 } else if (e.target.closest && e.target.closest('[data-back]')) sheet() });
/* the artists whose CC BY work is in the game (full list with links: CREDITS.md) */
const CREDITS = [['Zombies And Moves', 'Meshy; Adobe Mixamo; "Umbra Marauder Rig" by DM-913; Microsoft Rocketbox (MIT); "Zombie idle footage" performed by Bennet Artworks (CC BY)'], ['Guns And Hands', '"Desert Eagle" by ELIZION; "Saiga-12" by 42manako; "M2 Browning .50 Cal Machine Gun" by haoliu95; "Remington 870" by tris.blend; "M249 Light Machine Gun" by AK; "RPG7" by m7md_3bdh; "Scar-H First-Person" by Jainesh Pathak; "FPS Character Animation Pack Saps-12" by DuqueCD7; "Browning M2" by Amapsis; "Machine Gun Muzzle Flash Test Effect" by maxi.ariani'],
  ['Cars', 'Daniel Zhabotinsky; "Mercedes Benz Sprinter 2006" by Max; "Generic Civil Service Vehicles Pack" by Comrade1280; "Dodge Charger Police NYPD" by David_Holiday'],
  ['Buildings And Street', '"Realistic Chicago Buildings" and "London, Kinnaird House" by 99.Miles; "Old Apartment Building" and "Modular Apartment Building" by jimbogies; "Buildings Front" by Zambur; "Concrete Barrier" by Myjato; "Abandoned Street Lights Pack" by sergeilihandristov; "Street Asset Pack" by vmatthew; "Dumpster" by TheMadraver; "Chain Link Fence" by Kain Hunter; "Red Brick Pile" by 3DWALKABOUT; "Debris Pack" by pranavy94'],
  ["Rosie's Diner", '"Bar Counter American Diner" by Skapeloff; "Diner Classic Leather Bench" by blinkee; "Rusty Old Diner Table" by cansuaydin; "Diner Door" by MickChambers; "Jukebox" by I_Live; "Commercial Refrigerator" by allenbranch; "Commercial Stove" by christiangadelha1; "Commercial Deep Fryer" by JaystGames; "Old Kitchen Cabinets" by GameDevNick; "Wooden Fence" by DmitriyGDS'],
  ['Station', '"New York City Subway Car Type-R142" by yarankepang'], ['Flooded Tunnel', '"Subway Section: Train Tunnel" by UPWARD; "Centrifugal Water Pump" by Poly-Arms; "Work Light" by HippoStance; "Road Flare" by amt16; "Pirate Ship Lantern" by Stuffin3D.com (CC0)'], ['Mercy General', '"Waiting Chair" by creative_beast; "Retro Office Props" by YJ_; "Game Ready Water Cooler & Brochure Stand" by RenendStudio; "Vending Machine" by AtTheSpeedOf; "Low Poly Exit Sign" by Poligonik; "smartinius body bag 3D asset" by smartinius; "Hospital Bed" by loxfear; "Curtain -Emergency -Injection -Hospital" by Mehdi Shahsavan; "Hospital Trolley" by creative_beast; "Crutch and IV Drip" by Matt LeMoine; "Rusty medical cart" by CarlosTorresVFX; "Wheelchair" by Maxence Rouillet; "Realistic Medical Equipment and Accessories Set" by daonware; "Operating Table" by shashkinv1ad'], ['The Orpheum', '"Theater Chair - Red Velvet" by Glowbox 3D; "Curtains" by CommunicationNode; "Popcorn Machine" by Jared64; "Eumig Film Projector" by AleixoAlonso; "CINEMA PROJECTOR" by yomans; "Lustre Luxe" by Apophisie'], ['Dawn', '"EC 135" by GRIP420; "Road Gate Barrier" by ngooiwong; "ESMAD Helmet" by Juan Pablo Camacho; car alarm by Bluezone Corporation'], ['Surfaces And Effects', 'ambientCG; Poly Haven; Kenney; Quaternius (CC0)'], ['Sound And Music', 'Sonniss GDC Bundles; FunWithSound (CC0); Holst, "Mars", United States Air Force Heritage of America Band'], ['Lettering', 'Cinzel; Zilla Slab (SIL Open Font License)']];
const lst = (h, l) => `<h4>${h}</h4><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>`;
$('chgB').innerHTML = CHANGES.map(c => lst(c[0], c.slice(1))).join('');
$('credB').innerHTML = CREDITS.map(c => lst(c[0], [c[1]])).join('') + '<p style="margin-top:1.4em">Sketchfab models by the named artists are used under CC BY 4.0 (creativecommons.org/licenses/by/4.0), resized and retextured for the game.</p>';
$('pz').onclick = () => { if (G.state === 'play' && !G.paused) pause() };
if (TOUCH) { $('bCont').textContent = 'Tap To Continue'; $('hRel').textContent = 'Tap the edge of the screen, or just run dry.'; $('hNad').textContent = 'Tap the grenade. They also go off on their own when you are swamped.'; $('hAim').textContent = 'Tap to shoot. One tap, one shot.'; $('rlH').textContent = 'Tap The Edge Of The Screen' }
$('ver').textContent = 'v' + VERSION; applySet(); volApply();

// ---------- boot ----------
(async () => {
  W.R = R; loadBar(0, 'Loading'); { let known = 0; try { known = +localStorage.getItem('da-files') || 0 } catch (e) { } LOAD.onProg = () => loadBar(0.75 * LOAD.done / Math.max(LOAD.req, known || LOAD.req + 20), 'Loading') }  /* the count of files grows as it goes, so last time's total keeps the bar true */
  /* 0.2.0 arcade draw distance: a linear night haze from 16 m that closes fully at 62 m, and the camera stops drawing at 66 m.
     Like the old boards, nothing past the haze is drawn at all (looking down Hollis Street cost 17 ms a frame before) */
  /* 0.7.0 PC first: the desktop haze closes at 74 m and the camera draws to 78 m (touch keeps 62 and 66) */
  S.fog = new THREE.Fog(S.fog.color.getHex(), 16, DESK ? 74 : 62);
  initFX(); initGore(); lights();
  await Promise.all([buildLevel(), loadCast(), loadSfx(), loadHorde(), loadFP(), loadProbe(), FX.load && FX.load(R)]);
  LOAD.onProg = null; try { localStorage.setItem('da-files', LOAD.done) } catch (e) { } await loadStep(0.76, 'Waking The Dead');
  bakeNear();  /* 0.12.0 the near horde bakes from the street zombies, so after the cast is in */
  await loadStep(0.79, 'Lighting The Street'); unifyWorld(S); bakeLamps(); bakeLamps([0, 0]); lightAll(); await finishLook(); await loadStep(0.82, 'Lighting The Street');
  { let n = 0; S.traverse(o => { if (o.isMesh && /aircon/i.test(o.name + (o.parent ? o.parent.name : ''))) { o.visible = false; o.userData.never = true; n++ } }); console.log('roof units hidden', n) }  // built for the top-down camera; never seen from the street
  joinStreet();
  R.shadowMap.autoUpdate = false;  // the moon's shadows redraw every other frame (half the shadow cost; nothing moves far in 33 ms)
  makePlayer(); W.P = P; W.EN = EN; P.c.root.visible = false; buildVM();
  setCast('block', R); warmPools({ worker: 33, officer: 33, cop: 9, ...Object.fromEntries(PEOPLE.map(k => [k, 4])), runner: 34, boss: 1, motor: 1, surgeon: 1, lead: 1 });  /* 0.9.2: +22 each for horde zombies swapped to full rigs up close */
  warmPicks(); explosion(0, -60, 0.1, { loud: false });
  for (const v of Object.values(VMG)) v.g.visible = true; vmFlash.visible = true;
  cam.position.set(2.8, EYE, 30); cam.lookAt(0, 1.4, 0); cam.updateMatrixWorld();
  VM2.env = LOOK.env || null; /* 0.32.0 as in play: with another reflection picture the pistol was built twice, the second time on the first frame (a third of a second) */ warmGuns(); warmWrecks(); warmGore(); await loadStep(0.85, 'Loading The Guns'); await Promise.all([buildShaders(cam, null, k => loadBar(0.85 + 0.12 * k, 'Loading The Guns')), warmHud()]); await picsIn(S); await loadStep(0.97, 'Opening The Street');  /* 0.15.1 every shader builds side by side while the page stays alive */
  R.shadowMap.needsUpdate = true; draw(); VM2.w = false; draw(); VM2.w = VM2.on;  /* both kinds of held gun are drawn once here, so neither compiles mid-play */ warmDraw();
  unwarm(); clearFX(); clearGore(); clearPickups(); for (const [k, v] of Object.entries(VMG)) v.g.visible = k === 'rifle'; vmFlash.visible = false;
  await lvLoad(0).catch(e => console.warn('level 1', e)); await picsIn(S); await loadStep(1, 'Ready');  /* 0.37.3 Level 1 is built behind the loading bar, no longer on the title screen */
  $('ld').style.display = 'none'; $('bPlay').style.display = 'inline-block'; $('lvRow').style.visibility = 'visible'; $('title').classList.add('in');
  preloadMusic(); if (!TOUCH) setTimeout(() => lvLoad(0).then(() => lvLoad(1)).then(() => lvLoad(2)).catch(e => console.warn('level preload', e)), 1500);  /* 0.20.0 a phone reads each level in on the score card before it, so it never holds three levels while you play the first */  /* Rosie's, then the station, load in the background while the title shows */ G.state = 'title'; window.__ready = true; requestAnimationFrame(frame);
  if (SHOWCASE) start();
})().catch(e => { console.error('boot', e); const l = $('ld'); l.textContent = 'Connection Hiccup · Tap To Retry'; l.style.pointerEvents = 'auto'; l.onclick = () => location.reload() });

/* 0.14.0 the pointer rule: the shared kit may hide the pointer only while play runs, never on a menu */
{ const f = () => window.jssCursor && jssCursor.play && jssCursor.play(document.body.classList.contains('play')); new MutationObserver(f).observe(document.body, { attributes: true, attributeFilter: ['class'] }); f() }

// ---------- test hook ----------
setHeadQuery(() => G.lastHS);
window.__da = { VMD, PIC, FLOOD, HOSP, SHOW, DAWN, /* tests: one body posed at a moment of a clip */ show: (rig, x, z, clip, k) => { bossRig(rig === 'scr' ? 'runner' : rig); const e = spawn('boss', x, z), c = e.c, a = c.acts[clip] || c.acts.walk; bossRig('boss'); c.mx.stopAllAction(); a.reset().play(); a.time = a.getClip().duration * k; c.mx.update(0); c.root.rotation.y = 0; return Object.keys(c.acts).join() }, stopAt, dropGun, unseen: (...a) => unseen(...a), blocked, waysOf, entrance: b => entrance(b), HSTAT, G, P, EN, W, R, S, cam, VIEW, AIM, GS, GUN, VM, VMH, VMG, VMP, ARMS, fitArms, get ROUTE() { return ROUTE }, LEVELS, LV, PICK, start, nextLevel, ui: { tally, endScreen, contScreen, fadeTo, pause }, bodyHit, headBone, tick: (dt, d = true) => tick(dt, d), draw, fire, DIFF, SET, weakPos, hitBones, popFlash, spawn, setGun, giveHeavy, throwNade, startReload,
  /* tests: to the last few steps before stop n (0 is the first) */ jump(n) { const s = ROUTE[STOPS[n]].s; for (let i = EN.length - 1; i >= 0; i--) if (!EN[i].stay) { EN[i].alive = false; EN[i].dead = 6; EN[i].c.root.visible = false } G.q = []; G.boss = null; G.stopNode = null; G.stop = n - 1; startWalk(); G.s = Math.max(n ? ROUTE[STOPS[n - 1]].s : 0, s - 7); routeAt(G.s, _r); VIEW.x = _r.x; VIEW.z = _r.z; VIEW.tx = _r.tx; VIEW.tz = _r.tz; VIEW.yw = Math.atan2(_r.tx, _r.tz); LVL.beat?.({}, G); planNext(n - 1); stepBodies(0, true) },
  ouch: () => hurtPlayer(5, 0, 1), back: () => doContinue(), manual(on) { G.manual = on }, bot(on) { G.bot = on }, aimAt(x, y, z) { _sp.set(x, y, z).project(cam); AIM.x = (_sp.x + 1) / 2 * innerWidth; AIM.y = (1 - _sp.y) / 2 * innerHeight } };
