// Purely visual constants of the B1 view (NORMES_CODE §7.5: they live in src/render/, never in src/sim/). None of them changes
// a rule: positions, distances, exposures and visibility come from the CSV and from the simulation's world. Code visuel of
// B1_SPEC §0.3 and §10.3: orange = the hiker, warm light = safety, visible wind = biting cold.
export const LOOK = Object.freeze({
  // Relief (render only: the simulation is flat). The slope rises to the north: the refuge is "en contrebas" on the way back.
  slope: 0.1, wallHeight: 7, wallRamp: 6, ravineDepth: 7, ravineEdge: 2.5, roughness: 0.5,
  // Bridge fallen only (T-048): the ravine around the gully is a crevasse, a V twice as deep as the gully, with rough sides.
  crevasseDepth: 14, crevasseRough: 1.5,
  terrainMargin: 45, terrainStep: 1, zoneCell: 0.5,
  // Sky and fog by weather level (index 0 to 2); the fog distance is the level's visibility of b1_meteo.csv.
  sky: [0x6f7c8b, 0x7f8a96, 0x939ca5], fogNearK: 0.12, fogLerpS: 3, gustFogK: 0.65,
  hemiSky: 0xb7c4d3, hemiGround: 0x4b515c, hemiI: 3.0, sunColor: 0xd7dfe8, sunI: 2.0,
  snow: 0xedf1f6, rock: 0x5b626c, ravineRock: 0x3e434b,
  // Ground tint per exposure (multiplied with the snow): plain snow, sheltered (calmer, warmer grey), exposed (cold blue,
  // wind-combed lines). The tint is computed from world.nearestSegment, cell by cell (zones.js).
  tint: { normal: [255, 255, 255], abri: [240, 233, 220], expose: [190, 214, 245], pont: [236, 238, 240] },
  exposeStripe: 26, // darkening of the wind-combed lines in exposed cells (0 to 255)
  rockGap: 2.1, rockReach: 14, rockHigh: [1.0, 2.2], rockLow: [0.35, 0.6], maxRocks: 700,
  orange: 0xff6a00, orangeGlow: 0x7a2a00, flag: 0xc23038, pole: 0x3a3f46, skin: 0xd9b59a,
  milestoneBand: 0xffc94a, refugeWall: 0x4a3426, refugeRoof: 0x2a2d33, windowLight: 0xffc070,
  refugeLight: 0xffb35c, refugeLightI: 40, refugeLightRange: 30,
  track: 0x8c99aa, trackStep: 0.75, trackSide: 0.16,
  hikerFadeFrom: 5, hikerFadeTo: 7.5, followGap: 1.8,
  lampBlinkHz: 4,
  snowFlakes: 1600, snowBox: 22, snowFall: 1.3, windBase: [0.8, 2.2, 4.0], gustWindK: 3.5,
  streaks: 760, streakLen: 0.9, streakSpeed: 9, streakGustK: 1.7, streakWind: [0.97, 0.24],
  pitchMax: 1.2, fov: 70,
});
