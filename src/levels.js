// 0.6.0 the levels: one night on Hollis Street, building to a dawn escape. Each level carries its own rail, stops and beats;
// a level with build() makes its own world (src/<level>.js) the first time it is played. New levels slot in here.
// Route nodes: p = [x, z]. A node with a stop holds the fights (beats):
// look: where the camera faces for the beat; waves: [type, count]; d: spawn distance band; crate: a heavy gun dropped in view;
// horde: the set piece; boss: the level's boss
import { buildDiner } from './diner.js';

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
        { look: [2.5, -40], waves: [['horde', 110]], d: [18, 34], horde: true, crate: 'mini' }] } },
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
        { look: [6, -10], waves: [['walker', 6], ['runner', 2]], d: [5, 12] },
        { look: [-24, -0.5], waves: [['walker', 7], ['runner', 3]], d: [8, 18], crate: 'hmg' }] } },
      { p: [-9, -0.5], stop: { name: 'The Fences', beats: [
        { look: [-9, -10], waves: [['walker', 7], ['runner', 3]], d: [5, 12] },
        { look: [-30, -0.5], waves: [['walker', 8], ['runner', 4]], d: [8, 18] }] } },
      { p: [-21, -0.5], stop: { name: 'Dead End', beats: [
        { look: [-40, -0.5], waves: [['horde', 70]], d: [10, 18], horde: true, crate: 'mini' }] } }
    ] }
];
