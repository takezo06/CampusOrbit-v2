import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAccountNotice } from '@/rewards/useAccountNotice';
import NoticeDot, { NoticeText } from './NoticeDot';
import { useSiteLinks } from './useSiteLinks';

/**
 * The phone's main navigation, floating over the page, with Report raised in the middle.
 * It must stay outside the header, which would otherwise be its container. Its height is --tab-bar in index.css.
 */
export default function TabBar() {
  const { home, stops, report, about, account } = useSiteLinks();
  const hasNotice = useAccountNotice();
  const { pathname } = useLocation();
  const links = [home, stops, report, about, account];
  const current = links.findIndex(({ to }) => to === pathname);
  const isTab = current >= 0 && links[current] !== report;

  return (
    <nav aria-label="Main" className="orbit-tab-bar orbit-bar fixed inset-x-4 bottom-[var(--tab-bar-gap)] z-50 mx-auto max-w-md rounded-[2rem] p-1 md:hidden">
      <ul className="relative grid grid-cols-[1fr_1fr_4.5rem_1fr_1fr]">
        {/* Slides to the current tab. The two after Report are past its wider column. */}
        <li
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[calc((100%-4.5rem)/4)] rounded-[1.75rem] bg-wash transition duration-300 ease-orbit motion-reduce:transition-none"
          style={{ transform: current > 2 ? `translateX(calc(${(current - 1) * 100}% + 4.5rem))` : `translateX(${Math.max(current, 0) * 100}%)`, opacity: isTab ? 1 : 0 }}
        />
        {links.map((link) => (
          <li key={link.to} className="relative min-w-0">
            {link === report ? <ReportLink {...link} isCurrent={pathname === link.to} /> : <Tab {...link} hasDot={link === account && hasNotice} />}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Tab({ to, label, shortLabel, Icon, ActiveIcon, isAccount, hasDot }) {
  return (
    <NavLink
      to={to}
      data-points-target={isAccount}
      className={({ isActive }) =>
        `orbit-press flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[1.75rem] text-[min(0.75rem,16px)] font-semibold ${
          isActive ? 'text-accent forced-colors:underline' : 'text-ink'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="relative h-6 w-6">
            <Icon aria-hidden="true" data-active={isActive} className="orbit-tab-outline h-6 w-6" />
            <ActiveIcon aria-hidden="true" data-active={isActive} className="orbit-tab-fill absolute inset-0 h-6 w-6" />
            {hasDot && <NoticeDot className="absolute -right-1 -top-0.5" />}
          </span>
          {shortLabel ?? label}
          {hasDot && <NoticeText />}
        </>
      )}
    </NavLink>
  );
}

function ReportLink({ to, label, Icon, isCurrent }) {
  return (
    <Link
      to={to}
      aria-label={label}
      aria-current={isCurrent ? 'page' : undefined}
      className="orbit-report orbit-press absolute left-1/2 top-[-1rem] -ml-8 flex h-16 w-16 items-center justify-center rounded-full border border-transparent"
    >
      <Icon aria-hidden="true" className="h-8 w-8" />
    </Link>
  );
}
