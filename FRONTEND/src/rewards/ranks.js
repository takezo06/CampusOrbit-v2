import { RANKS } from '@shared/rules';

/** The rank a level has: { level, name }, where level is the one it starts at. */
export const rankFor = (level) => RANKS.findLast((rank) => rank.level <= level) ?? RANKS[0];

/** The rank after a level's own, or undefined at the top. */
export const nextRank = (level) => RANKS.find((rank) => rank.level > level);
