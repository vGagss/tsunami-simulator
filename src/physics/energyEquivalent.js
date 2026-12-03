export const HIROSHIMA_J = 15 * 4.184e12;
export const hiroshimaEquivalent = joules => joules / HIROSHIMA_J;
export const entryEnergyLoss = r => Math.max(0, r.initialEnergy - r.finalEnergy);
