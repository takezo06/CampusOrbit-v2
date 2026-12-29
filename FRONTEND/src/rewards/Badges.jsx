import Section from '@/ui/Section';
import { describeBadges } from './badges';

/** Every badge with its progress. seen: the ids earned before this visit, if known. The others turn over once. */
export default function Badges({ badges, seen }) {
  return (
    <Section title="Badges">
      <ul className="orbit-card grid list-none grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3">
        {describeBadges(badges).map((badge) => (
          <Badge key={badge.id} {...badge} isNew={badge.isEarned && Boolean(seen) && !seen.includes(badge.id)} />
        ))}
      </ul>
    </Section>
  );
}

function Badge({ name, how, Icon, have, need, isEarned, isNew }) {
  return (
    <li className="flex min-w-0 flex-col items-center gap-2 text-center">
      <span aria-hidden="true" className="orbit-medal" data-new={isNew}>
        {(!isEarned || isNew) && <Face Icon={Icon} progress={isNew ? 1 : have / need} />}
        {isEarned && <span className="orbit-medal-face orbit-medal-earned"><Icon className="h-8 w-8" /></span>}
      </span>
      <div className="flex flex-col gap-0.5">
        <h3 className="font-semibold leading-tight">{name}</h3>
        <p className="text-sm leading-snug text-muted">{how}</p>
        <p className={`text-sm font-semibold tabular-nums ${isEarned ? 'text-fresh' : 'text-muted'}`}>
          {isNew && 'Just earned'}
          {!isNew && (isEarned ? 'Earned' : `${have} of ${need}`)}
        </p>
      </div>
    </li>
  );
}

/** The side of a badge that is not earned yet, with a ring for how far it is. */
function Face({ Icon, progress }) {
  return (
    <span className="orbit-medal-face text-muted">
      <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90">
        <circle cx="36" cy="36" r="34" fill="none" strokeWidth="3" className="stroke-line" />
        {progress > 0 && (
          <circle
            cx="36" cy="36" r="34" fill="none" strokeWidth="3" strokeLinecap="round"
            pathLength="1" strokeDasharray={`${progress} 1`} className="stroke-fresh"
          />
        )}
      </svg>
      <Icon className="h-8 w-8" />
    </span>
  );
}
