/* The shared studio look (lib/jss-look.js) for Hollis Street: contact shadows, uneven shine and grime, sharpening and a little film grain. PC High only.
   Keep-colours mode (display: true): every material, smoke puff and glow is tone mapped and blended exactly as when drawn straight to the screen, so AgX 1.22
   and all see-through effects keep their look, and shaders built for the screen (buildShaders, warmGuns) are the ones used here.
   ?look=0 draws the old way. core.js calls this before any material is compiled: the wear goes into three.js's own surface shader. */
import { createLook } from '../../lib/jss-look.js';
export const makeFinish = (R, S, cam) => createLook({ R, S, cam, mood: { display: true, tone: R.toneMapping, exposure: R.toneMappingExposure, bloom: [0, 0, 1],
  ao: { radius: 0.8, far: 60 }, wear: { photos: true },   /* nearly everything here has a colour photo with its own chips: only shine and grime vary */
  contrast: 1, vignette: 0 } });                          /* the night is dark enough: nothing may crush it */
