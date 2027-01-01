// 0.6.0 the levels: one night on Hollis Street, building to a dawn escape. Each level carries its own rail, stops and beats;
// a level with build() makes its own world (src/<level>.js) the first time it is played. New levels slot in here.
// Route nodes: p = [x, z]. A node with a stop holds the fights (beats):
// look: where the camera faces for the beat; waves: [type, count]; d: spawn distance band; crate: a heavy gun dropped in view;
// horde: the set piece; boss: the level's boss.
// 0.8.1: from: the beat's entrances ([[x, z], ...] or a function), most of its zombies come from there (fromK, 0.75 by default);
// step: 0.27.0 metres you walk toward this fight's ground as it starts, so nobody dies far off;
// wait: seconds before the first spawn; train: the train pulls in when the beat starts. A level may add beat(b), step(dt), reset()
import { TOUCH } from './core.js';
import { buildHollis } from './hollis.js';
import { buildDiner } from './diner.js';
import { buildSubway, TRAIN } from './subway.js';
import { buildTunnel, FLOOD } from './tunnel.js'; import { buildHospital, HOSP, CROWD } from './hospital.js'; import { buildTheatre, SHOW } from './theatre.js'; import { buildDawn, DAWN } from './dawn.js';
import { HN, hnCap, hnBeat, hnStep, hnReset } from './hordenight.js';

/* 0.22.0 top: another way in for the full bodies of a beat (topK: how many take it). Here, up from the track at the tunnel's mouth, clear of the train */
const PIT = [[-24.7, 1, 'ledge'], [-23.7, 1, 'ledge'], [-25.1, 1, 'ledge']];
export const LEVELS = [
  /* 0.23.0 Level 1 is its own set now (hollis.js). Each beat is a shot: cam h eye height, p tilt, f lens, d slow push in; back: the light behind them */
  { id: 'hollis', arrive: 4.2, radio: 'The Last Helicopter Leaves The Roof Of The Ninth Street Garage At Dawn. If You Can Hear This, Start Walking.', name: 'The Block', full: 'Hollis Street', place: 'Hollis & 9th', time: 'Night', clear: 'Block Cleared', build: buildHollis, back: [[0.2, 0.5, -1], [0.5, 0.62, 0.8]],
    route: [
      { p: [1.6, 38] },
      { p: [1.6, 30], stop: { name: 'Hollis Street', beats: [
        { step: 2.5, look: [-0.6, 14], waves: [['walker', 7], ['runner', 1]], d: [8, 16], from: [[-9.6, 19.7], [-10.6, 19.2], [8.4, 23.6], [9.2, 23.4]], fromK: 0.8, cam: { h: 1.2, p: 0.055, d: 0.7 }, back: [[0, 0.35, -1], [1.5, 0.62, 0.2]] },
        { step: 3.5, look: [-1.6, 14], waves: [['walker', 7], ['runner', 3]], d: [8, 16], from: [[-9.6, 19.7], [-10.6, 19.2], [8.4, 23.6]], fromK: 0.9, top: [[-3.0, 14.5, 'roof', 2.46], [-1.5, 14.32, 'roof', 2.46], [0.1, 14.13, 'roof', 2.46]], topK: 0.45, cam: { h: 1.2, p: 0.075, d: 1.2, f: 0.94 }, back: [[0, 0.35, -1], [1.5, 0.62, 0.2]] }] } },
      { p: [2.4, 23.5] }, { p: [5, 20.2] },
      { p: [9, 20.2], stop: { name: 'The Garage', beats: [
        { step: 5, look: [20.4, 21.3], waves: [['walker', 7], ['runner', 2]], d: [5, 12], from: [[21.8, 18.6], [22.6, 18.9], [21.7, 24], [22.3, 23.6]], fromK: 0.8, crate: 'shotgun', cam: { h: 1.45, p: 0.0, d: 0.6 }, back: [[1, 0.25, 0.05], [0.8, 1.1, 1.4]] },
        { step: 1, look: [16.8, 14.6], waves: [['walker', 7], ['runner', 3]], d: [5, 13], from: [[22.4, 14.6], [22.8, 15.4], [14.8, 9.8], [15.2, 9]], fromK: 0.9, cam: { h: 1.3, p: 0.03, d: 0.8, f: 0.92 }, back: [[0.4, 0.3, -1], [0.6, 0.9, 1.4]] }] } },
      { p: [15.8, 18.9] }, { p: [16.5, 12.4] },
      { p: [17.6, 7.2], stop: { name: 'The Yard', beats: [
        { rattle: [18.6, -0.5, 2.6], step: 3, look: [19.2, -0.6], waves: [['walker', 7], ['runner', 3]], d: [4, 11], from: [[15.6, -2.6], [16.2, -3.3], [19.4, -3.9], [19, -4.6]], fromK: 0.9, cam: { h: 2.05, p: -0.05, d: 0.5 }, back: [[0, 0.5, -1], [0.7, 1.05, 1.6]] },
        { step: 4, look: [4, 6.7], waves: [['walker', 8], ['runner', 4]], d: [8, 16], from: [[4.6, 10], [4.4, 3.2], [3.4, 10.4], [3.6, 2.6]], fromK: 0.95, crate: 'hmg', cam: { h: 1.25, p: 0.03, d: 1.4, f: 0.86 }, back: [[-1, 0.3, 0.1], [1.7, 0.72, 0.22]] }] } },
      { p: [14, 6.7] }, { p: [4.4, 6.7] },
      { p: [0.6, 3.6], stop: { name: 'The Checkpoint', beats: [
        { step: 12, look: [-0.4, -14], waves: [['walker', 9], ['runner', 3]], d: [8, 18], from: [[-7.6, -13.8], [-8.4, -14.4], [7.6, -18.8], [8.4, -19.4]], fromK: 0.6, cam: { h: 1.5, p: 0.03, d: 0.9 }, back: [[0, 0.3, -1], [0.95, 1.15, 1.4]] },
        { step: 2.5, look: [-0.6, 13], waves: [['walker', 8], ['runner', 4]], d: [6, 12], from: [[-9.2, 9], [-10, 9.6], [9.6, 7.6], [10.4, 7]], fromK: 0.95, cam: { h: 1.15, p: 0.06, d: 0.5 }, back: [[0, 0.3, 1], [1.8, 0.7, 0.2]] }] } },
      { p: [0.4, -2] },
      /* 0.24.0 (Jacob: "the horde event felt thin. Move the player closer"): the stop was 24 m from the corners they come round; now it is 13, and twice as many come */
      { p: [0.2, -17.6], stop: { name: 'The Horde', beats: [
        { step: 2, look: [0, -36], waves: [['horde', 64]], d: [12, 20], horde: true, cap: () => 26, crate: 'hmg', from: [[-10, -31.6], [-12, -35.2], [-11, -34.6], [10, -31.6], [12, -33], [11, -34.6]], fromK: 1, cam: { h: 2.1, p: -0.03, f: 0.92, d: 0.4 }, back: [[0, 0.4, -1], [1.3, 0.85, 0.6]] }] } },
      { p: [0, -19.8], stop: { name: 'The Marauder', beats: [
        { look: [0, -36], waves: [['walker', 6]], d: [10, 16], boss: true, out: [-9.4, -32.2], at: [-1, -31.2], from: [[-8.6, -31.4], [-9.4, -32.2], [8.6, -31.4], [9.4, -32.2]], cam: { h: 1.1, p: 0.07 }, back: [[0, 0.4, -1], [1.4, 0.8, 0.5]] }] } }
    ] },
  /* Level 2: in through Rosie's front door, a fight in the dining room, through the kitchen and out the back into the alley.
     Tight rooms: zombies climb in over window sills and the serving hatch, come through the doors, and over the yard fences
     and dumpsters; the alley ends at a tall board fence the horde comes over */
  { id: 'diner', arrive: 2.6, radio: 'The Avenue Is Gone. Go Through The Diner And Take The Alley.', name: "Rosie's Diner", full: "Rosie's Diner And The Back Alley", place: "Rosie's Diner", time: 'Night', clear: 'Alley Cleared', build: buildDiner,
    route: [
      { p: [3, 33] }, { p: [3, 24.5] },
      { p: [3, 18.6], stop: { name: 'The Dining Room', beats: [
        { cam: { h: 1.3, p: 0.02, d: 0.6 }, back: [[-1, 0.3, 0], [0.6, 0.95, 1.4]], step: 5, look: [-9, 17], waves: [['walker', 6], ['runner', 1]], d: [5, 13], from: [[-12, 10.2], [-12.8, 9.4], [-11.4, 21.6], [-12, 21.9]] },
        { cam: { h: 1.3, p: 0.02, d: 0.5 }, back: [[1, 0.3, 0.2], [0.6, 0.95, 1.4]], step: 2, look: [9, 20], waves: [['walker', 6], ['runner', 2]], d: [5, 13], from: [[11.8, 21.4], [12.6, 22], [12, 12], [12.8, 11.2]] },
        { cam: { h: 1.55, p: 0.01, d: 0.8, f: 0.92 }, back: [[-0.3, 0.3, -1], [1.3, 0.8, 0.45]], step: 3.5, look: [-2.4, 9], waves: [['walker', 6], ['runner', 2]], d: [5, 12], from: [[-0.6, 8.7], [0.2, 8.8], [-7.8, 8.7], [-8.4, 8.6]], crate: 'shotgun' }] } },
      { p: [6, 13] },
      { p: [6, 6.4], stop: { name: 'The Kitchen', beats: [
        { cam: { h: 1.75, p: -0.03, d: 0.7 }, back: [[-1, 0.4, 0], [1.5, 0.45, 0.2]], step: 4, look: [-8.6, 6.8], waves: [['walker', 7], ['runner', 2]], d: [6, 14], from: [[-11.8, 3.6], [-12.4, 3.8], [-4.6, 11.3], [-2.9, 11.3], [-11.8, 8.4], [-12.4, 9]] },
        { cam: { h: 1.3, p: 0.03, d: 0.6, f: 0.9 }, back: [[0, 0.3, -1], [0.6, 0.95, 1.4]], step: 1, look: [6, -4], waves: [['walker', 7], ['runner', 3]], d: [6, 13], from: [[2.4, 0.3], [1.6, -0.3], [9.7, 0.3], [10.5, -0.3]] }] } },
      { p: [6, -0.5], stop: { name: 'The Back Door', beats: [
        { cam: { h: 1.2, p: 0.05, d: 0.5 }, back: [[0, 0.5, -1], [1.3, 0.8, 0.45]], rattle: [5.4, -9.2, 2.4], step: 3, look: [6, -10], waves: [['walker', 6], ['runner', 2]], d: [5, 12], from: [[3.2, -11.6], [4, -12.4], [7.8, -11.8], [8.2, -12.4]], fromK: 0.85 },
        { cam: { h: 1.45, p: 0.01, d: 1, f: 0.9 }, back: [[-1, 0.3, 0], [1.5, 0.45, 0.2]], step: 6, look: [-24, -0.5], waves: [['walker', 7], ['runner', 3]], d: [8, 18], from: [[-14.6, 3.7], [-15, 4.5], [-6.2, -5], [-7.2, -5.8]], crate: 'hmg' }] } },
      { p: [-9, -0.5], stop: { name: 'The Fences', stay: [{ x: -10.2, z: -10, own: true }, { x: -9, z: -10.3, own: true }, { x: -7.7, z: -10, own: true }], beats: [
        { cam: { h: 2.0, p: -0.05, d: 0.5 }, back: [[0, 0.5, -1], [0.6, 0.95, 1.4]], rattle: [-9, -9.2, 1.7], burst: [-9, -9.2, 1.7, [[-10.2, -10], [-9, -10.3], [-7.7, -10]]], step: 3, look: [-9, -10], waves: [['walker', 8], ['runner', 3]], d: [5, 12], from: [[-13.1, -11.9], [-13, -12.8], [-4.9, -11.9], [-5, -12.8]], fromK: 0.85 },
        { cam: { h: 1.25, p: 0.03, d: 1, f: 0.88 }, back: [[-1, 0.3, 0], [1.3, 0.8, 0.45]], step: 3, look: [-30, -0.5], waves: [['walker', 8], ['runner', 4]], d: [8, 18], from: [[-14.8, 3.9], [-15.2, 4.7], [-33.2, -0.9], [-33.8, -0.3]] }] } },
      { p: [-24, -0.5], stop: { name: 'Dead End', beats: [
        { cam: { h: 1.9, p: -0.03, d: 0.6, f: 0.9 }, back: [[-1, 0.4, -0.3], [1.5, 0.45, 0.2]], step: 2.5, look: [-40, -0.5], waves: [['horde', 30]], d: [10, 18], horde: true, cap: () => 20, crate: 'hmg', from: [[-37.5, -4.8], [-37, -6.2], [-38.5, -6], [-37.5, -8.5], [-36.5, -10.5], [-38.6, -10.5]], fromK: 1 }] } }
    ] },
  /* Level 3: down the stairs into the ticket hall, through the turnstiles to the platform, a train pulls in full of them, then west
     along the platform to the service passage. Zombies come down the street stairs, climb the turnstiles and benches, pour out of the
     train's doors and come round the passage's corner. Entrances from the Blender layout (stairs tops: west 6,19; east 38,19) */
  { id: 'subway', arrive: 0.5, radio: 'Get Under The Street. Somebody Went Ahead And Marked The Way.', name: 'Hollis St Station', full: 'Hollis St Station', place: 'Hollis St Station', time: 'Night', clear: 'Station Cleared', build: buildSubway,
    beat: b => { if (b.call) TRAIN.hold = b.call;  /* 0.21.0 it sets off during the fight before, so you see it pull in without standing about */ if (b.train) TRAIN.arrive() }, step: dt => TRAIN.step(dt), reset: () => TRAIN.reset(),
    route: [
      { p: [22, 24.2] },
      { p: [22, 19.6], stop: { name: 'The Turnstiles', beats: [
        { cam: { h: 1.15, p: 0.09, d: 0.6 }, back: [[-1, 0.7, 0], [0.6, 0.95, 1.4]], step: 3, look: [8, 19], waves: [['walker', 6], ['runner', 1]], d: [5, 12], from: [[6.2, 18.2, 'stair', 4.4, 15.9], [6.1, 19.8, 'stair', 4.4, 22.1], [6.4, 19, 'stair', 4.4, 22.2]], fromK: 0.9 },
        { cam: { h: 1.15, p: 0.09, d: 0.6 }, back: [[1, 0.7, 0], [0.6, 0.95, 1.4]], step: 3, look: [36, 19], waves: [['walker', 6], ['runner', 2]], d: [5, 12], from: [[37.8, 18.2, 'stair', 4.4, 15.9], [37.9, 19.8, 'stair', 4.4, 22.1], [37.6, 19, 'stair', 4.4, 22.2]], fromK: 0.9 },
        { cam: { h: 1.7, p: -0.02, d: 0.8, f: 0.92 }, back: [[0, 0.3, -1], [0.85, 1.05, 1.15]], step: 3, look: [21, 6], waves: [['walker', 7], ['runner', 2]], d: [6, 14], from: [[10.6, 9.2], [9.8, 8.4], [29.2, 10.5], [28.9, 9.8]], crate: 'shotgun' }] } },
      { p: [22, 12.6] },
      { p: [20, 6.6], stop: { name: 'The Platform', beats: [
        { cam: { h: 1.3, p: 0.03, d: 0.9, f: 0.9 }, back: [[-1, 0.3, 0], [0.85, 1.05, 1.15]], step: 5, look: [-8, 7], waves: [['walker', 7], ['runner', 2]], d: [8, 16], from: [[10.4, 1, 'ledge'], [9.2, 1, 'ledge'], [8, 1, 'ledge'], [2.6, 1, 'ledge'], [1.4, 1, 'ledge'], [0.2, 1, 'ledge']], call: 3.5 },
        { cam: { h: 1.45, p: 0.02, d: 0.4 }, back: [[0, 0.3, -1], [0.85, 1.05, 1.15]], step: 1, look: [13, -1.5], waves: [['walker', 9], ['runner', 3]], d: [4, 12], train: true, wait: 1, from: () => TRAIN.doorPts(13, 8.5), fromK: 1 }] } },
      { p: [8, 7.8] },
      { p: [-6, 7.8], stop: { name: 'The Open Doors', beats: [
        /* 0.21.0 (Jacob: "This could be a good horde spot. they flood out of the train") */ { cam: { h: 1.6, p: 0.02, d: 0.3 }, back: [[0, 0.4, -1], [0.85, 1.05, 1.15]], step: 1.5, look: [-4, -1.5], waves: [['horde', 28], ['walker', 6]], d: [4, 12], from: () => TRAIN.doorPts(-4.5, 7.5), fromK: 1, top: () => TRAIN.roofPts(-6, 7), crate: 'hmg', horde: true, cap: () => 16 },
        { cam: { h: 1.2, p: 0.04, d: 0.8, f: 0.9 }, back: [[-1, 0.3, 0], [1.5, 0.45, 0.2]], step: 7, look: [-24, 7], waves: [['walker', 7], ['runner', 3]], d: [8, 16], from: [[-32, 7.6], [-32.4, 6.6]], top: PIT, topK: 0.45 }] } },
      { p: [-14, 7.6], stop: { name: 'The Service Passage', beats: [
        { cam: { h: 1.95, p: -0.03, d: 0.6, f: 0.92 }, back: [[-1, 0.3, 0], [1.5, 0.45, 0.2]], step: 5.5, look: [-34, 7], waves: [['horde', 28], ['walker', 6]], d: [10, 18], horde: true, cap: () => 20, crate: 'hmg', top: PIT,
          from: [[-35, 10.5], [-35, 13], [-35, 15.5], [-35, 18], [-34.4, 11.8], [-35.6, 14.2]], fromK: 1 }] } }
    ] },
  /* 0.28.0 Level 4 (docs/next-four-stages.md): out of the station into a dead, flooded line. Fights at three to nine metres; 'drown' = it stands up out of the water there. The name is a working one */
  { id: 'tunnel', arrive: 0.6, radio: 'The Power Is Out Down There. Follow The Paint.', name: 'The Flooded Line', full: 'The Flooded Line', place: 'Dead Tunnel', time: 'Night', clear: 'Tunnel Cleared', build: buildTunnel, boss: { rig: 'motor', name: 'The Motorman', hint: 'Shoot The Lantern' },
    beat: (b, G) => FLOOD.beat(b, G), step: dt => FLOOD.step(dt), shot: (o, d, s) => FLOOD.shot(o, d, s) && 500, reset: () => FLOOD.reset(),
    route: [
      { p: [12, 33.6] },
      { p: [12, 28], stop: { name: 'The Tunnel Mouth', beats: [
        { look: [12, 14], waves: [['walker', 1]], d: [4, 8], from: [[12.2, 22.6, 'drown']], wait: 0.8, cam: { h: 1.45, p: 0.0, d: 0.5 }, back: [[0, 0.4, -1], [1.2, 0.8, 0.5]] },
        { step: 2, look: [12, 14], waves: [['walker', 7], ['runner', 1]], d: [4, 9], from: [[10.6, 20.4, 'drown'], [13.5, 19.2, 'drown'], [11.9, 17.6, 'drown'], [17.6, 3.4], [18, 4.4], [17.2, 4]], cam: { h: 1.45, p: 0.02, d: 0.9 }, back: [[0, 0.4, -1], [1.2, 0.8, 0.5]] }] } },
      { p: [12, 14] },
      { p: [12, 9.6], stop: { name: 'The Pump Room', beats: [
        { step: 2, look: [12, -2], waves: [['walker', 8], ['runner', 2]], d: [4, 9], from: [[8.2, 1.6, 'drown'], [10.2, 0.8, 'drown'], [14.2, 1.2, 'drown'], [16.2, 2.2, 'drown'], [22.4, 3], [23.4, 2.6], [23, 3.6]], hint: ['The Dark', 'Shoot The Flare Box'], cam: { h: 1.6, p: -0.02, d: 0.5 }, back: [[0, 0.4, -1], [1.2, 0.8, 0.5]] },
        { step: 2.5, look: [4, 4.5], waves: [['walker', 7], ['runner', 3]], d: [4, 9], from: [[7, 5.2, 'drown'], [6.2, 3.2, 'drown'], [8.4, 2.4, 'drown'], [-1.2, 1.4], [-1.8, 1.5], [-1.2, 5.6], [-1.8, 5.5]], crate: 'shotgun', cam: { h: 1.5, p: 0, d: 0.7 }, back: [[-1, 0.4, 0], [1.2, 0.8, 0.5]] }] } },
      { p: [9.6, 5] }, { p: [6, 3.5] },
      { p: [1.6, 3.5], stop: { name: 'The Dead Train', beats: [
        { step: 3, look: [-12, 3.5], waves: [['walker', 7], ['runner', 2]], d: [3, 9], from: [[-6.6, 3.5, 'drown'], [-8.8, 3.4, 'drown'], [-7.1, 1.35], [-7.6, 1.35], [-7.1, 5.65], [-7.6, 5.65]], cam: { h: 1.55, p: 0.0, d: 0.4 }, back: [[-1, 0.3, 0], [1.2, 0.8, 0.5]] },
        { step: 6, look: [-16, 3.5], waves: [['walker', 7], ['runner', 4]], d: [3, 9], from: [[-18.9, 3.4], [-19.4, 3.6], [-11.9, 1.35], [-12.4, 1.35], [-11.9, 5.65], [-12.4, 5.65]], cam: { h: 1.5, p: 0.02, d: 0.6 }, back: [[-1, 0.3, 0], [1.2, 0.8, 0.5]] }] } },
      { p: [-17.6, 3.5] }, { p: [-20.6, 3.2] },
      { p: [-21.2, 0], stop: { name: 'The Junction', beats: [
        { step: 1.5, look: [-31, -6], waves: [['walker', 7], ['runner', 2]], d: [4, 10], from: [[-33.4, -12.6], [-34, -11.6], [-33.6, -1.8], [-34.2, -0.8], [-26, -6.4, 'drown'], [-24.4, -8.2, 'drown']], cam: { h: 1.5, p: 0, d: 0.5 }, back: [[-1, 0.4, -0.4], [1.2, 0.8, 0.5]] },
        { step: 2, look: [-26.5, -14], waves: [['horde', 46]], d: [8, 18], horde: true, cap: () => 22, sweep: 13, crate: 'hmg', from: [[-26, -31], [-27, -32.5], [-26.4, -34], [-27.2, -35], [-33.4, -12.6], [-34, -11.6]], fromK: 1, cam: { h: 1.9, p: -0.03, f: 0.94, d: 0.4 }, back: [[0, 0.4, -1], [1.2, 0.8, 0.5]] }] } },
      { p: [-21.2, -11.6] }, { p: [-18.4, -15.2] }, { p: [-6, -15.5] },
      { p: [0.4, -15.5], stop: { name: 'The Shaft', stay: [{ x: 13, z: -15.5, boss: true, f: -1.57 }], beats: [
        { step: 1, look: [14, -15.5], waves: [['walker', 5]], d: [4, 10], boss: true, at: [13, -15.5], from: [[7.6, -17.6, 'drown'], [8, -13.5, 'drown'], [9.8, -18.4, 'drown'], [10.2, -12.8, 'drown']], cam: { h: 1.2, p: 0.05 }, back: [[1, 0.5, 0], [1.2, 0.8, 0.5]] }] } }
    ] },
  /* 0.29.0 Level 5 (docs/next-four-stages.md): the hospital. lie: bodies that get up when you arrive; screamer: where one stands; floor, pack: what the lift opens on */
  { id: 'hospital', arrive: 0.6, radio: 'That Shaft Comes Up Under Mercy General. Nobody Has Answered From There Since Ten.', name: 'Mercy General', full: 'Mercy General', place: 'Mercy General', time: 'Night', clear: 'Hospital Cleared', build: buildHospital, boss: { rig: 'surgeon', name: 'The Surgeon', hint: 'Shoot The Red Ring' },
    beat: (b, G) => HOSP.beat(b, G), step: dt => HOSP.step(dt), shut: () => HOSP.next !== null || HOSP.want === 1 && HOSP.west.k < 0.9, reset: () => HOSP.reset(), shot: (o, d, s) => HOSP.shot(o, d, s),
    route: [
      { p: [17, 33.2] },
      { p: [17, 30], stop: { name: 'The Laundry', lie: [[15, 23.4], [19.4, 24.6], [16.8, 21]], beats: [
        { step: 2, look: [17, 18], waves: [['walker', 5], ['runner', 1]], d: [4, 9], from: [[27, 22.4], [27.6, 23], [26.4, 21.8], [14, 15], [20.5, 15.3]], wait: 1, cam: { h: 1.5, p: 0, d: 0.5 }, back: [[0, 0.4, -1], [1, 0.95, 0.7]] },
        { step: 2.5, look: [9.8, 25.4], waves: [['walker', 6], ['runner', 2]], d: [4, 9], from: [[7, 25.8], [6.4, 26.6], [7.4, 26.8], [14, 15], [20.5, 15.3]], cam: { h: 1.45, p: 0, d: 0.6 }, back: [[-1, 0.4, 0], [1, 0.95, 0.7]] }] } },
      { p: [17, 20] },
      { p: [17, 15.4], stop: { name: 'The Ward', beats: [
        { step: 3, look: [17, -4], waves: [['walker', 8], ['runner', 1]], d: [4, 9], from: [[11.5, 6.2], [11.5, 5.4], [22.5, 6.2], [22.5, 5.4], [11.5, 10.2], [11.5, 9.6], [22.5, 10.2], [22.5, 9.6]], cam: { h: 1.5, p: 0, d: 0.5 }, back: [[0, 0.5, -1], [0.9, 1, 1]] },
        { step: 8, look: [17, -4], waves: [['walker', 8], ['runner', 2]], d: [4, 9], screamer: [17, -3.6], hint: ['The Screamer', 'Shoot It First'], from: [[11.5, 2.2], [11.5, 1.4], [22.5, 2.2], [22.5, 1.4], [11.5, -1.8], [11.5, -2.4], [22.5, -1.8], [22.5, -2.4]], cam: { h: 1.5, p: 0, d: 0.7 }, back: [[0, 0.5, -1], [0.9, 1, 1]] }] } },
      { p: [17, -4] },
      { p: [17, -9.6], stop: { name: 'Reception', stay: CROWD, beats: [
        { step: 0.4, look: [15.7, -20], wait: 3, breach: true, horde: true, cap: () => TOUCH ? 12 : 20, waves: [['horde', 6], ['walker', 5], ['runner', 2]], d: [4, 9], crate: 'hmg', from: [[4, -22.4], [3.4, -23.4], [3, -21.8], [27.6, -22.2], [28.4, -23.2], [28, -21.6]], fromK: 1, cam: { h: 1.6, p: 0, d: 0.3, f: 1.12 }, back: [[0, 0.5, -1], [0.9, 1, 1]] },
        { step: 7, look: [2, -11.4], waves: [['walker', 8], ['runner', 2]], d: [4, 10], screamer: [3.4, -11.6], from: [[-0.4, -9.4], [-1, -8.8], [-1, -10]], crate: 'shotgun', cam: { h: 1.5, p: 0, d: 0.7 }, back: [[-1, 0.5, 0], [0.9, 1, 1]] }] } },
      { p: [13, -14.6] }, { p: [5.2, -15.8] },
      { p: [0.7, -15.8], stop: { name: 'The Lift', beats: [
        { look: [-12, -15.8], waves: [], d: [3, 9], floor: 0, pack: [[-7.4, -15.2], [-9, -16.3], [-10.8, -15.5]], wait: 7.2, cam: { h: 1.5, p: 0 }, back: [[-1, 0.4, 0], [0.9, 1, 1]] },
        { look: [-12, -15.8], waves: [['walker', 3]], d: [3, 9], floor: 1, pack: [[-4.6, -16.3], [-5.4, -15.2], [-6.6, -16.3], [-7.8, -15.3]], wait: 6.2, from: [[-7.6, -19.4], [-8, -20], [-5, -12.6]], cam: { h: 1.5, p: 0 }, back: [[-1, 0.4, 0], [0.9, 1, 1]] },
        { look: [-12, -15.8], waves: [['runner', 3]], d: [3, 9], floor: 2, pack: [[-5.4, -15.4], [-7.4, -16]], wait: 6.2, from: [[-7.6, -19.4], [-8, -20], [-5, -12.6], [-5.4, -12.4]], cam: { h: 1.5, p: 0 }, back: [[-1, 0.4, 0], [1, 0.7, 0.4]] },
        { look: [-12, -15.8], waves: [['horde', 30]], d: [3, 12], horde: true, cap: () => 16, floor: 3, pack: [[-5.2, -16.4, 'horde'], [-5.5, -15.2, 'horde'], [-6.4, -15.8, 'horde'], [-7.2, -16.6, 'horde'], [-7.5, -15.1, 'horde'], [-8.4, -15.9, 'horde'], [-9.3, -16.5, 'horde'], [-9.5, -15.2, 'horde'], [-10.6, -15.9, 'horde']], wait: 6.2, from: [[-14.2, -12.4], [-14.8, -11.6], [-14.2, -19.2], [-14.8, -20], [-7.6, -19.4], [-8.2, -20.2], [-5, -12.6]], fromK: 1, crate: 'hmg', cam: { h: 1.6, p: -0.02, f: 0.94 }, back: [[-1, 0.4, 0], [1, 0.5, 0.4]] }] } },
      { p: [-10.6, -15.8] },
      { p: [-14.6, -15.8], stop: { name: 'The Operating Theatre', stay: [{ x: -28, z: -15.8, boss: true, f: -1.57, pb: 3 }], beats: [
        { step: 1, look: [-30, -15.8], waves: [['walker', 5]], d: [4, 10], boss: true, at: [-28, -15.8], hint: ['The Lamp', 'Drop It On Him'], from: [[-25.3, -20.9], [-25.6, -21.4], [-25.3, -10.7], [-25.6, -10.2]], cam: { h: 1.2, p: 0.05 }, back: [[-1, 0.5, 0], [0.9, 1, 1]] }] } },
      { p: [-19, -12.4] }, { p: [-20.2, -8.4] }
    ] },
  /* 0.30.0 Level 6 (docs/next-four-stages.md): the picture palace. film: what the screen does; house: how many sit watching; torch: where the usher comes in */
  { id: 'orpheum', arrive: 3, radio: 'One More Block. The Theatre Backs Onto The Garage.', name: 'The Orpheum', full: 'The Orpheum', place: 'The Orpheum', time: 'Midnight', clear: 'Theatre Cleared', build: buildTheatre, boss: { rig: 'lead', name: 'The Leading Man', hint: 'Shoot The Red Ring' },
    beat: (b, G) => SHOW.beat(b, G), step: dt => SHOW.step(dt), reset: () => SHOW.reset(), shot: (o, d, s) => SHOW.shot(o, d, s),
    route: [
      { p: [0, 37.4] },
      { p: [0, 36.4], stop: { name: 'The Marquee', beats: [
        { step: 0.5, wait: 3.2, look: [0, 26], waves: [['walker', 8], ['runner', 2]], d: [4, 9], from: [[-5, 24.6], [-5.8, 24.2], [5, 24.6], [5.8, 24.2]], hint: ['The Sign', 'Drop It On Them'], cam: { h: 1.45, p: 0.09, d: 0.5 }, back: [[0, 0.5, -1], [1, 0.85, 0.6]] },
        { step: 4.5, look: [9, 31], waves: [['walker', 6], ['runner', 3]], d: [4, 9], from: [[15.4, 33], [16, 32.6], [15.6, 29], [5, 24.6], [5.8, 24.2]], cam: { h: 1.45, p: 0.03, d: 0.6 }, back: [[1, 0.5, -0.4], [1, 0.85, 0.6]] }] } },
      { p: [1.7, 28] },
      { p: [1.7, 24], stop: { name: 'The Lobby', beats: [
        { step: 4.5, look: [0, 11], waves: [['walker', 8], ['runner', 3]], d: [4, 10], from: [[-11.4, 11.1, 'stair', 3, 9.3], [-11.8, 11.7, 'stair', 3, 9.2], [11.4, 11.1, 'stair', 3, 9.3], [11.8, 11.7, 'stair', 3, 9.2]], cam: { h: 1.45, p: 0.06, d: 0.6 }, back: [[0, 0.6, -1], [1, 0.85, 0.6]] },
        { step: 7.5, look: [-12, 20], waves: [['walker', 7], ['runner', 2]], d: [4, 9], torch: [-14.8, 20.2], hint: ['The Usher', 'Shoot The Torch'], from: [[-15.4, 20.8], [-16, 19.8], [-15.2, 19.4], [-11.4, 11.1, 'stair', 3, 9.3], [-11.8, 11.7, 'stair', 3, 9.2]], crate: 'shotgun', cam: { h: 1.45, p: 0.02, d: 0.6 }, back: [[-1, 0.5, 0], [1, 0.85, 0.6]] }] } },
      { p: [4, 19.2] }, { p: [12, 19] }, { p: [19.5, 18.6] },
      { p: [23.4, 17.6], stop: { name: 'The Balcony', beats: [
        { step: 3, look: [24.4, 9], waves: [['walker', 8], ['runner', 3]], d: [3, 8], from: [[21.4, 10, 'ledge'], [21.8, 10, 'ledge'], [26.6, 10, 'ledge'], [27, 10, 'ledge']], cam: { h: 1.55, p: 0, d: 0.5 }, back: [[0, 0.4, -1], [1, 0.85, 0.6]] },
        { step: 3.5, look: [31, 11], waves: [['walker', 7], ['runner', 4]], d: [3, 8], from: [[31.4, 10, 'ledge'], [31.9, 10, 'ledge'], [32.5, 10, 'ledge']], cam: { h: 1.55, p: 0, d: 0.6 }, back: [[0.6, 0.4, -1], [1, 0.85, 0.6]] }] } },
      { p: [19.5, 18.6] }, { p: [12, 19] }, { p: [3, 16.5] }, { p: [0, 13] }, { p: [0, 6] },
      { p: [0, 3.4], stop: { name: 'The Screening', beats: [
        { step: 3.6, look: [0, -30], waves: [['walker', 4]], d: [3, 10], film: 'reel', house: 14, wait: 7.4, from: [[-4.2, -7.68, 'seat'], [-5, -10.38, 'seat'], [4.2, -7.68, 'seat'], [5, -10.38, 'seat']], cam: { h: 1.6, p: 0.03, d: 0.5 }, back: [[0, 0.5, -1], [1, 0.95, 0.85]] },
        { step: 3.6, look: [0, -30], waves: [['horde', 50]], d: [6, 16], horde: true, cap: () => 22, crate: 'hmg', from: [[-3.4, -7.68, 'seat'], [-5.4, -9.02, 'seat'], [-4.2, -11.72, 'seat'], [-6.4, -13.08, 'seat'], [3.4, -7.68, 'seat'], [5.4, -9.02, 'seat'], [4.2, -11.72, 'seat'], [6.4, -13.08, 'seat']], fromK: 1, cam: { h: 1.9, p: -0.01, f: 0.94, d: 0.4 }, back: [[0, 0.5, -1], [1, 0.95, 0.85]] }] } },
      { p: [0, -8] },
      { p: [0, -13.4], stop: { name: 'The Last Reel', beats: [
        { step: 1, look: [0, -30], waves: [['walker', 5]], d: [4, 10], boss: true, out: [10.5, -23.4], at: [0, -26.6], film: 'burn', from: [[-3.2, -18.48, 'seat'], [-3.4, -19.82, 'seat'], [3.2, -18.48, 'seat'], [3.4, -19.82, 'seat']], cam: { h: 1.2, p: 0.05 }, back: [[0, 0.5, -1], [1, 0.7, 0.4]] }] } },
      { p: [0, -21.6] }, { p: [2, -23.1] }, { p: [13.5, -23.1] }
    ] },
  /* 0.31.0 Level 7 (docs/next-four-stages.md): up the parking garage to the roof. dawn: how light it gets (0..1); riot: how many officers come in helmet and vest; pile: they heap up against the wall */
  { id: 'dawn', arrive: 0.7, radio: 'Rotors Are Turning. We Lift At First Light, With Or Without You.', name: 'Dawn', full: 'Dawn', place: 'Parking Garage', time: 'Before Dawn', clear: 'You Made It Out', finale: (...a) => DAWN.finale(...a), build: buildDawn, boss: { rig: 'boss', name: 'The Marauder', hint: 'Shoot The Red Ring' },
    beat: (b, G) => DAWN.beat(b, G), step: dt => DAWN.step(dt), reset: () => DAWN.reset(), shot: (o, d, s) => DAWN.shot(o, d, s), armour: (...a) => DAWN.armour(...a),
    route: [
      { p: [0, 34.6] },
      { p: [0, 31.4], stop: { name: 'The Barrier', beats: [
        { step: 4, look: [0, 15], waves: [['walker', 8], ['runner', 2]], d: [4, 9], from: [[-12.7, 18.3], [-12.7, 21.8], [12.7, 19.8], [12.7, 21.2]], hint: ['Car Alarms', 'Shoot A Car To Draw Them Off'], cam: { h: 1.5, p: 0, d: 0.5 }, back: [[0, 0.4, -1], [1, 0.9, 0.65]] },
        { step: 7, look: [11, 22], waves: [['walker', 7], ['runner', 3]], d: [4, 9], from: [[16, 20.4], [16.6, 19.8], [15.8, 19.4]], cam: { h: 1.5, p: 0, d: 0.6 }, back: [[0.8, 0.4, -0.6], [1, 0.9, 0.65]] }] } },
      { p: [1.6, 26] },
      { p: [1.8, 23.4], stop: { name: 'The Ramp', beats: [
        { step: 5, look: [0, 8], waves: [['walker', 9], ['runner', 3]], d: [4, 9], from: [[0.4, 0.6, 'stair', 3, -2.3], [1.8, 0.4, 'stair', 3, -2.3], [3.2, 0.7, 'stair', 3, -2.3], [-3, 0.5, 'stair', 3, -2.3]], hint: ['The Wedge', 'Let The Car Roll'], cam: { h: 1.5, p: 0.05, d: 0.5 }, back: [[0, 0.5, -1], [1, 0.9, 0.65]] },
        { step: 5.5, look: [0.6, 8], waves: [['walker', 9], ['runner', 2]], d: [4, 9], riot: 2, from: [[0.4, 0.6, 'stair', 3, -2.3], [1.8, 0.4, 'stair', 3, -2.3], [3.2, 0.7, 'stair', 3, -2.3], [-3, 0.5, 'stair', 3, -2.3]], hint: ['Riot Officer', 'Knock The Helmet Off'], cam: { h: 1.5, p: 0.05, d: 0.6 }, back: [[0, 0.5, -1], [1, 0.9, 0.65]] }] } },
      { p: [8, 20.6] }, { p: [14, 20.2] }, { p: [18.4, 20.2] },
      { p: [23.4, 18.6], stop: { name: 'Open Sides', beats: [
        { step: 3, look: [23.6, 8], waves: [['walker', 8], ['runner', 3]], d: [4, 9], dawn: 0.3, from: [[21, 8, 'ledge'], [21.6, 8, 'ledge'], [25.1, 8, 'ledge'], [25.8, 8, 'ledge']], cam: { h: 1.55, p: 0, d: 0.5 }, back: [[0, 0.4, -1], [0.8, 0.85, 1]] },
        { step: 4, look: [28.4, 8], waves: [['walker', 8], ['runner', 4]], d: [4, 9], riot: 2, from: [[29, 8, 'ledge'], [29.7, 8, 'ledge'], [25.1, 8, 'ledge'], [25.8, 8, 'ledge']], crate: 'shotgun', cam: { h: 1.55, p: 0, d: 0.6 }, back: [[0.3, 0.4, -1], [0.8, 0.85, 1]] }] } },
      { p: [20.6, 11.6] }, { p: [15, 11.1] }, { p: [11.6, 10] }, { p: [11.5, 2] }, { p: [11.5, -5] },
      { p: [9.6, -11.4], stop: { name: 'The Roof', beats: [
        { step: 7.6, look: [10.6, -26], waves: [['walker', 8], ['runner', 4]], d: [4, 9], dawn: 0.55, from: [[10.4, -26, 'ledge'], [11, -26, 'ledge'], [11.8, -26, 'ledge'], [6.6, -26, 'ledge']], cam: { h: 1.6, p: 0, d: 0.5 }, back: [[0, 0.4, -1], [1, 0.75, 0.5]] },
        { step: 7.8, look: [5.4, -26], waves: [['walker', 14], ['runner', 6]], d: [4, 9], dawn: 0.7, riot: 2, pile: true, crate: 'hmg', hint: ['The Pile', 'Shoot It Down'], from: [[4.4, -26, 'ledge'], [5.2, -26, 'ledge'], [6, -26, 'ledge'], [6.8, -26, 'ledge']], cam: { h: 1.6, p: 0, d: 0.7 }, back: [[-0.3, 0.4, -1], [1, 0.75, 0.5]] }] } },
      { p: [2, -14] },
      { p: [-3.6, -15.4], stop: { name: 'The Way Out', beats: [
        { step: 1, look: [-20, -15.4], waves: [['walker', 5]], d: [4, 10], boss: true, out: [-10, -23.7], at: [-16, -15.4], dawn: 1, from: [[-16, -23.7], [-16.6, -24], [-16.4, -7.2], [-17, -7]], cam: { h: 1.25, p: 0.05 }, back: [[-1, 0.4, -0.3], [1, 0.75, 0.5]] }] } }
    ] },
  /* 0.9.0 Horde Night (a mode, not a story level): on the Block's street. Ride in to Hollis & 9th, 10 s to get ready with a shotgun
     crate in the street, then six waves that grow, each down one street (north, east, west, back up Hollis, north, east). How many are
     on the street at once follows the frame time (hordenight.js). It ends on the score */
  { id: 'hordenight', world: 'block', mode: true, name: 'Horde Night', tag: 'Hold Hollis & 9th', place: 'Hollis & 9th', time: 'Midnight', clear: 'Night Survived',
    beat: hnBeat, step: hnStep, reset: () => { hnReset(); HN.waves = 6 },
    /* 0.12.1 (Jacob, Review 1: "action needs to be closer", "feels too far"): waves came on from 16 to 34 m and died out there;
     now they come on from 9 to 22 m, so the fight is at arm's length like an arcade light-gun game */
    route: [
      { p: [-1.2, 12] }, { p: [-1.2, 6] },
      { p: [0, 1.8], stop: { name: 'Hollis & 9th', beats: [
        { look: [0, -30], waves: [], d: [12, 22], wait: 10, prep: true, crate: 'shotgun' },
        { cam: { h: 2.35, p: -0.05, f: 0.84, d: 0.6 }, back: [[0, 0.4, -1], [1.3, 0.85, 0.6]], step: 2.5, look: [0, -30], waves: [['horde', 36]], d: [9, 22], horde: true, cap: hnCap, wave: 1, wait: 1.4 },
        { cam: { h: 2.35, p: -0.05, f: 0.84, d: 0.6 }, back: [[1, 0.4, 0], [0.7, 1.0, 1.5]], step: 2.5, look: [30, 1.8], waves: [['horde', 48]], d: [9, 22], horde: true, cap: hnCap, wave: 2, wait: 6, crate: 'hmg' },
        { cam: { h: 2.35, p: -0.05, f: 0.84, d: 0.6 }, back: [[-1, 0.4, 0], [1.4, 0.75, 0.4]], step: 2.5, look: [-30, 1.8], waves: [['horde', 60], ['runner', 4]], d: [9, 22], horde: true, cap: hnCap, wave: 3, wait: 6 },
        { cam: { h: 2.35, p: -0.05, f: 0.84, d: 0.6 }, back: [[0, 0.4, 1], [0.8, 1.05, 1.3]], step: 2.5, look: [0, 30], waves: [['horde', 72], ['runner', 6]], d: [9, 22], horde: true, cap: hnCap, wave: 4, wait: 6, crate: 'hmg' },
        { cam: { h: 2.35, p: -0.05, f: 0.84, d: 0.6 }, back: [[0, 0.4, -1], [1.3, 0.85, 0.6]], step: 2.5, look: [0, -30], waves: [['horde', 86], ['runner', 8]], d: [9, 22], horde: true, cap: hnCap, wave: 5, wait: 6, crate: 'hmg' },
        { cam: { h: 2.35, p: -0.05, f: 0.84, d: 0.6 }, back: [[1, 0.4, 0], [0.7, 1.0, 1.5]], step: 2.5, look: [30, 1.8], waves: [['horde', 100], ['runner', 10]], d: [9, 22], horde: true, cap: hnCap, wave: 6, wait: 6, crate: 'hmg' }] } }
    ] }
];
