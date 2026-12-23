// 0.6.0 the levels: one night on Hollis Street, building to a dawn escape. Each level carries its own rail, stops and beats;
// a level with build() makes its own world (src/<level>.js) the first time it is played. New levels slot in here.
// Route nodes: p = [x, z]. A node with a stop holds the fights (beats):
// look: where the camera faces for the beat; waves: [type, count]; d: spawn distance band; crate: a heavy gun dropped in view;
// horde: the set piece; boss: the level's boss.
// 0.8.1: from: the beat's entrances ([[x, z], ...] or a function), most of its zombies come from there (fromK, 0.75 by default);
// wait: seconds before the first spawn; train: the train pulls in when the beat starts. A level may add beat(b), step(dt), reset()
import { buildDiner } from './diner.js';
import { buildSubway, TRAIN } from './subway.js';
import { HN, hnCap, hnBeat, hnStep, hnReset } from './hordenight.js';

/* 0.22.0 top: another way in for the full bodies of a beat (topK: how many take it). Here, up from the track at the tunnel's mouth, clear of the train */
const PIT = [[-24.7, 1, 'ledge'], [-23.7, 1, 'ledge'], [-25.1, 1, 'ledge']];
export const LEVELS = [
  { id: 'block', name: 'The Block', place: 'Hollis & 9th', time: 'Night', clear: 'Block Cleared',
    route: [
      { p: [2.8, 37.5] },
      { p: [2.8, 31], stop: { name: 'Hollis Street', beats: [
        { look: [-3, 4], waves: [['walker', 6]], d: [11, 22] },
        { look: [-3, 4], waves: [['walker', 7], ['runner', 3]], d: [10, 22] }] } },
      { p: [2.8, 19.5], stop: { name: 'The Laundromat', beats: [
        { look: [12, 14], waves: [['walker', 6], ['runner', 2]], d: [9, 20], crate: 'shotgun' },
        { look: [-14, 10], waves: [['walker', 8], ['runner', 3]], d: [10, 22] }] } },
      { p: [-1.2, 12] }, { p: [-1.2, 6] },
      { p: [0, 1.8], stop: { name: 'The Crossroads', beats: [
        { look: [30, 1.8], waves: [['walker', 8], ['runner', 3]], d: [9, 22] },
        { look: [-30, 1.8], waves: [['walker', 8], ['runner', 4]], d: [9, 22] },
        { look: [0, -30], waves: [['walker', 10], ['runner', 5]], d: [9, 22], crate: 'hmg' }] } },
      { p: [12, 2.8], stop: { name: 'The Diner', beats: [
        { look: [36, 4], waves: [['walker', 10], ['runner', 6]], d: [10, 22] }] } },
      { p: [5, 2.8] }, { p: [2.6, -3] },
      { p: [2.6, -11], stop: { name: 'The Horde', beats: [
        { look: [2.5, -40], waves: [['horde', 60]], d: [18, 34], horde: true, crate: 'mini' }] } },
      { p: [2.6, -22], stop: { name: 'The Marauder', beats: [
        { look: [1, -40], waves: [['walker', 6]], d: [12, 18], boss: true }] } }
    ] },
  /* Level 2: in through Rosie's front door, a fight in the dining room, through the kitchen and out the back into the alley.
     Tight rooms: zombies climb in over window sills and the serving hatch, come through the doors, and over the yard fences
     and dumpsters; the alley ends at a tall board fence the horde comes over */
  { id: 'diner', name: "Rosie's Diner", full: "Rosie's Diner And The Back Alley", place: "Rosie's Diner", time: 'Night', clear: 'Alley Cleared', build: buildDiner,
    route: [
      { p: [3, 33] }, { p: [3, 24.5] },
      { p: [3, 18.6], stop: { name: 'The Dining Room', beats: [
        { look: [-9, 17], waves: [['walker', 6], ['runner', 1]], d: [5, 13] },
        { look: [9, 20], waves: [['walker', 6], ['runner', 2]], d: [5, 13] },
        { look: [-3.5, 9], waves: [['walker', 6], ['runner', 2]], d: [5, 12], crate: 'shotgun' }] } },
      { p: [6, 13] },
      { p: [6, 6.4], stop: { name: 'The Kitchen', beats: [
        { look: [-10, 5.8], waves: [['walker', 6], ['runner', 2]], d: [6, 14] },
        { look: [6, -4], waves: [['walker', 7], ['runner', 3]], d: [6, 13] }] } },
      { p: [6, -0.5], stop: { name: 'The Back Door', beats: [
        { look: [6, -10], waves: [['walker', 6], ['runner', 2]], d: [5, 12], from: [[3.4, -11.6], [5.2, -12.4], [7.2, -11.8], [9.4, -12.2]], fromK: 0.85 },
        { look: [-24, -0.5], waves: [['walker', 7], ['runner', 3]], d: [8, 18], crate: 'hmg' }] } },
      { p: [-9, -0.5], stop: { name: 'The Fences', beats: [
        { look: [-9, -10], waves: [['walker', 7], ['runner', 3]], d: [5, 12], from: [[-12.4, -11.8], [-10.4, -12.4], [-8, -11.8], [-5.8, -12.4]], fromK: 0.85 },
        { look: [-30, -0.5], waves: [['walker', 8], ['runner', 4]], d: [8, 18] }] } },
      { p: [-21, -0.5], stop: { name: 'Dead End', beats: [
        { look: [-40, -0.5], waves: [['horde', 40]], d: [10, 18], horde: true, crate: 'mini', from: [[-37.5, -4.8], [-37, -6.2], [-38.5, -6], [-37.5, -8.5], [-36.5, -10.5], [-38.6, -10.5]], fromK: 1 }] } }
    ] },
  /* Level 3: down the stairs into the ticket hall, through the turnstiles to the platform, a train pulls in full of them, then west
     along the platform to the service passage. Zombies come down the street stairs, climb the turnstiles and benches, pour out of the
     train's doors and come round the passage's corner. Entrances from the Blender layout (stairs tops: west 6,19; east 38,19) */
  { id: 'subway', name: 'Hollis St Station', full: 'Hollis St Station', place: 'Hollis St Station', time: 'Night', clear: 'Station Cleared', build: buildSubway,
    beat: b => { if (b.call) TRAIN.hold = b.call;  /* 0.21.0 it sets off during the fight before, so you see it pull in without standing about */ if (b.train) TRAIN.arrive() }, step: dt => TRAIN.step(dt), reset: () => TRAIN.reset(),
    route: [
      { p: [22, 24.2] },
      { p: [22, 19.6], stop: { name: 'The Turnstiles', beats: [
        { look: [8, 19], waves: [['walker', 6], ['runner', 1]], d: [5, 12], from: [[6.1, 18.2], [6.1, 19], [6.1, 19.8]], fromK: 0.9 },
        { look: [36, 19], waves: [['walker', 6], ['runner', 2]], d: [5, 12], from: [[37.9, 18.2], [37.9, 19], [37.9, 19.8]], fromK: 0.9 },
        { look: [21, 6], waves: [['walker', 7], ['runner', 2]], d: [6, 14], crate: 'shotgun' }] } },
      { p: [22, 12.6] },
      { p: [20, 6.6], stop: { name: 'The Platform', beats: [
        { look: [-8, 7], waves: [['walker', 7], ['runner', 2]], d: [8, 16], call: 3.5 },
        { look: [13, -1.5], waves: [['walker', 9], ['runner', 3]], d: [4, 12], train: true, wait: 1, from: () => TRAIN.doorPts(13, 8.5), fromK: 1 }] } },
      { p: [8, 7.8] },
      { p: [-6, 7.8], stop: { name: 'The Open Doors', beats: [
        /* 0.21.0 (Jacob: "This could be a good horde spot. they flood out of the train") */ { look: [-4, -1.5], waves: [['horde', 38], ['walker', 6]], d: [4, 12], from: () => TRAIN.doorPts(-4.5, 7.5), fromK: 1, top: () => TRAIN.roofPts(-6, 7), crate: 'hmg', horde: true, cap: () => 16 },
        { look: [-24, 7], waves: [['walker', 7], ['runner', 3]], d: [8, 16], top: PIT, topK: 0.45 }] } },
      { p: [-14, 7.6], stop: { name: 'The Service Passage', beats: [
        { look: [-34, 7], waves: [['horde', 34], ['walker', 7]], d: [10, 18], horde: true, crate: 'mini', top: PIT,
          from: [[-35, 10.5], [-35, 13], [-35, 15.5], [-35, 18], [-34.4, 11.8], [-35.6, 14.2]], fromK: 1 }] } }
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
        { look: [0, -30], waves: [['horde', 60]], d: [9, 22], horde: true, cap: hnCap, wave: 1, wait: 1.4 },
        { look: [30, 1.8], waves: [['horde', 90]], d: [9, 22], horde: true, cap: hnCap, wave: 2, wait: 6, crate: 'hmg' },
        { look: [-30, 1.8], waves: [['horde', 120], ['runner', 4]], d: [9, 22], horde: true, cap: hnCap, wave: 3, wait: 6 },
        { look: [0, 30], waves: [['horde', 150], ['runner', 6]], d: [9, 22], horde: true, cap: hnCap, wave: 4, wait: 6, crate: 'mini' },
        { look: [0, -30], waves: [['horde', 190], ['runner', 8]], d: [9, 22], horde: true, cap: hnCap, wave: 5, wait: 6, crate: 'hmg' },
        { look: [30, 1.8], waves: [['horde', 240], ['runner', 10]], d: [9, 22], horde: true, cap: hnCap, wave: 6, wait: 6, crate: 'mini' }] } }
    ] }
];
