import { useState } from 'react';
import { POINTS_PER_LEVEL } from '@shared/rules';
import Jeep from '@/ui/Jeep';
import { nextRank, rankFor } from './ranks';
import { useCount } from './useCount';

const levelAt = (points) => Math.floor(points / POINTS_PER_LEVEL) + 1;

/** From where the numbers run: what was seen last, but at most one level back, so the bar never races round. */
const startOf = (points, seen) => (seen === undefined || seen > points ? points : Math.max(seen, points - POINTS_PER_LEVEL));

/**
 * Rank, points and the way to the next level. seenPoints: what this student last saw here, if known.
 * Everything that moves follows one number, so the level changes exactly when the bar is full.
 */
export default function LevelCard({ points, level, pointsToNextLevel, seenPoints }) {
  const [start] = useState(() => startOf(points, seenPoints));
  const count = useCount(points, start);
  const shownLevel = levelAt(count);
  const progress = (count % POINTS_PER_LEVEL) / POINTS_PER_LEVEL;
  const next = nextRank(level);

  return (
    <div data-tour="points" className="orbit-card orbit-maroon flex flex-col gap-4 tabular-nums">
      {/* Screen readers get the result, not the numbers on their way there. */}
      <p className="sr-only">
        {`Level ${level}, ${rankFor(level).name}. ${points} points. ${pointsToNextLevel} points to level ${level + 1}.`}
      </p>
      <div aria-hidden="true" className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <p className="font-semibold">Level {shownLevel}</p>
          <p className="orbit-stop">{rankFor(shownLevel).name}</p>
        </div>
        <p className="font-semibold"><span className="orbit-stop">{Math.floor(count)}</span> points</p>
      </div>
      <div>
        <progress value={POINTS_PER_LEVEL - pointsToNextLevel} max={POINTS_PER_LEVEL} aria-label="Progress to the next level" className="sr-only" />
        <div aria-hidden="true" className="orbit-level" style={{ '--progress': progress, '--wheel': `${count * 24}deg` }}>
          <div className="orbit-level-jeep"><Jeep className="w-full" /></div>
          <div className="orbit-level-track">
            <div className="orbit-level-fill" />
            {shownLevel > levelAt(start) && <div key={shownLevel} className="orbit-level-flash" />}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        <p aria-hidden="true">{POINTS_PER_LEVEL - Math.floor(count % POINTS_PER_LEVEL)} points to level {shownLevel + 1}</p>
        {next && <p>Next rank: {next.name} at level {next.level}</p>}
      </div>
    </div>
  );
}
