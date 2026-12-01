// Shared pure environment of the B1 simulation: step and player speeds, all read from b1_regles.csv.
import { rule } from '../data/load.js';

export function createEnv(data) {
  // b1_regles.csv sim_pas: "hz = round(1/sim_pas)"; the real step is exactly 1/hz (1/30 s), as in the previous core.
  const hz = Math.round(1 / rule(data, 'sim_pas'));
  return {
    data,
    hz,
    dt: 1 / hz,
    speeds: { walk: rule(data, 'vitesse_marche'), run: rule(data, 'vitesse_course'), duo: rule(data, 'vitesse_duo') },
  };
}
