// Weather of B1 (B1_SPEC §5): levels on the game clock, gusts at the storm level, fading tracks. Pure functions of the
// time and of the seed; every number comes from b1_meteo.csv and b1_regles.csv.
import { rule } from '../data/load.js';

export function createWeather(data) {
  const levels = data.weather;
  const storm = levels.findIndex((l) => l.gusts); // first level with gusts: the storm (level 3), tracks fade from its start
  const stormStart = storm < 0 ? Infinity : levels[storm].start;
  const gapMin = rule(data, 'rafale_ecart_min'), gapMax = rule(data, 'rafale_ecart_max');
  const gustS = rule(data, 'rafale_duree'), gustMult = rule(data, 'rafale_mult');
  const fadeS = rule(data, 'trace_fondu_duree');

  /** Index (0-based) of the level active at time t. */
  function levelAt(t) {
    let i = 0;
    for (let k = 0; k < levels.length; k++) if (t >= levels[k].start) i = k;
    return i;
  }

  return {
    levels, storm, stormStart, gustS, gustMult,
    levelAt,
    /** One gap between two gust starts, drawn from the world generator (uniform between rafale_ecart_min and _max). */
    drawGap: (rnd) => gapMin + (gapMax - gapMin) * rnd(),
    /** Average effect of the gusts on heat losses at a level (forecasts of the careful bot, B1_SPEC §8: x 1.107 at level 3). */
    gustFactor(level) {
      if (!levels[level].gusts) return 1;
      return 1 + ((gustMult - 1) * gustS) / ((gapMin + gapMax) / 2);
    },
    /** Opacity of the hiker's tracks (1 = visible), read by the view: fades over trace_fondu_duree from the storm start. */
    traceOpacity(t) {
      if (t < stormStart) return 1;
      return Math.max(0, 1 - (t - stormStart) / fadeS);
    },
  };
}
