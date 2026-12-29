import { useEffect, useRef, useState } from 'react';
import { FaGithub } from 'react-icons/fa6';
import { Link, useLocation } from 'react-router-dom';
import upLogo from '@/assets/up.webp';
import Jeep from '@/ui/Jeep';
import { SOURCE_URL, useSiteLinks } from './useSiteLinks';

const linkClass = 'flex min-h-11 min-w-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline';

export default function Footer() {
  const { report, about, privacy, cookies, terms, admin } = useSiteLinks();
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
              A student project at UP Mindanao, by Jed, Zach and Josh.{' '}
              <span className="lg:block">Not an official UP service.</span>
            </p>
          </div>
          {/* The space keeps the last link clear of the floating help button, until the screen is wide enough for both. */}
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 pr-14 lg:shrink-0 min-[1200px]:pr-0">
            {[about, privacy, cookies, terms, admin].filter(Boolean).map((link) => (
              <Link key={link.to} to={link.to} className={linkClass}>{link.label}</Link>
            ))}
            <a href={SOURCE_URL} target="_blank" rel="noreferrer" className={linkClass}>
              <FaGithub aria-hidden="true" className="h-5 w-5" />
              Source on GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}

/**
 * The jeep drives across each time someone scrolls down to the road, and goes back to the start once out of sight.
 * It waits until the road is 120px up the screen, where the phone's tab bar cannot hide it.
 */
function JeepRoad() {
  const road = useRef(null);
  const [isParked, setIsParked] = useState(() => !('IntersectionObserver' in window));

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const start = new IntersectionObserver((entries) => {
      if (entries.at(-1).isIntersecting) setIsParked(true);
    }, { threshold: 0.9, rootMargin: '0px 0px -120px' });
    const reset = new IntersectionObserver((entries) => {
      if (!entries.at(-1).isIntersecting) setIsParked(false);
    });
    start.observe(road.current);
    reset.observe(road.current);
    return () => {
      start.disconnect();
      reset.disconnect();
    };
  }, []);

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
    <svg viewBox="0 0 1000 166" aria-hidden="true" className="mt-2 w-full">
      <text x="0" y="128" textLength="1000" lengthAdjust="spacingAndGlyphs" fontSize="172" fontWeight="700" className="fill-white forced-colors:fill-[CanvasText]">
        CampusOrbit
      </text>
    </svg>
  );
}
