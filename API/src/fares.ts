type SpecialRow = { stopA: number; stopB: number; pesos: number };

/** The two queries behind the fares, to run in one batch. Give their results to toFares. */
export const fareQueries = (db: D1Database) => [
  db.prepare('SELECT pesos FROM regular_fare'),
  db.prepare('SELECT stop_a AS stopA, stop_b AS stopB, pesos FROM special_fares ORDER BY stop_a, stop_b'),
] as const;

/** regular: the fare between any two stops that are not in special. Every fare is the same in both directions. */
export const toFares = (regular: D1Result<{ pesos: number }>, special: D1Result<SpecialRow>) => ({
  regular: regular.results[0]!.pesos, // The migration adds it, and nothing deletes it.
  special: special.results.map(({ stopA, stopB, pesos }) => ({ stopIds: [stopA, stopB], pesos })),
});

export type FareResults = Parameters<typeof toFares>;
