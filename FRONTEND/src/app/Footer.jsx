import { useEffect, useRef, useState } from 'react';
import { PiGithubLogo } from 'react-icons/pi';
import { Link, useLocation } from 'react-router-dom';
import upLogo from '@/assets/up.webp';
import Jeep from '@/ui/Jeep';
import { SOURCE_URL, useSiteLinks } from './useSiteLinks';

const linkClass = 'flex min-h-11 min-w-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline';

export default function Footer() {
  const { report, about, privacy, admin } = useSiteLinks();
  const isReporting = useLocation().pathname === report.to;

  return (
    <footer className="orbit-maroon">
      <div className="orbit-container flex flex-col pb-4 pt-8 md:pt-12">
        {!isReporting && (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-6">
            <p className="orbit-h1 font-bold">Seen a jeep?</p>
            <Link to={report.to} className="orbit-btn bg-white text-maroon hover:bg-white/90">Report it</Link>
          </div>
        )}

        <JeepRoad />
        <Wordmark />

        <div className="flex flex-col gap-x-6 gap-y-2 pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <img src={upLogo} alt="" width="48" height="48" loading="lazy" className="h-12 w-12 shrink-0" />
            <p className="text-sm">
              A student project at UP Mindanao, by Jed, Zach and Josh.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            {[about, privacy, admin].filter(Boolean).map((link) => (
              <Link key={link.to} to={link.to} className={linkClass}>{link.label}</Link>
            ))}
            <a href={SOURCE_URL} target="_blank" rel="noreferrer" className={linkClass}>
              <PiGithubLogo aria-hidden="true" className="h-5 w-5" />
              Source on GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}

/** The jeep drives across the first time the road is on screen, then stays parked. */
function JeepRoad() {
  const road = useRef(null);
  const [isParked, setIsParked] = useState(() => !('IntersectionObserver' in window));

  useEffect(() => {
    if (isParked) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setIsParked(true);
    }, { threshold: 1 });
    observer.observe(road.current);
    return () => observer.disconnect();
  }, [isParked]);

  return (
    <div ref={road} aria-hidden="true" className="orbit-road">
      <div data-parked={isParked} className="orbit-drive">
        <Jeep className="-mb-px ml-auto mr-2 w-20 md:mr-6 md:w-32" />
      </div>
    </div>
  );
}

/** Drawn as a picture, because textLength makes it fill the width in any device's font. */
function Wordmark() {
  return (
    <svg viewBox="0 0 1000 118" aria-hidden="true" className="mt-2 w-full">
      <text x="0" y="112" textLength="1000" lengthAdjust="spacingAndGlyphs" fontSize="146" fontWeight="800" className="fill-white forced-colors:fill-[CanvasText]">
        CAMPUSORBIT
      </text>
    </svg>
  );
}
