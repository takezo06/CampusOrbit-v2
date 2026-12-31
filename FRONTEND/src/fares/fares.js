/** What a ride between two stops costs, in either direction. fares: { regular, special: [{ stopIds, pesos }] } */
export function fareBetween({ regular, special }, stopId, otherId) {
  const own = special.find(({ stopIds }) => stopIds.includes(stopId) && stopIds.includes(otherId));
  return { pesos: own?.pesos ?? regular, isSpecial: own !== undefined };
}

export const inPesos = (pesos) => `₱${pesos}`;
