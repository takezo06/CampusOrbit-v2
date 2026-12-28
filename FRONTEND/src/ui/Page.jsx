import { useEffect } from 'react';

/**
 * A page with its heading and browser title.
 * intro: optional text under the heading; action: optional button beside it; narrow: a slim column for short forms
 */
export default function Page({ title, intro, action, narrow = false, children }) {
  useEffect(() => {
    document.title = title.includes('CampusOrbit') ? title : `${title} · CampusOrbit`;
  }, [title]);

  const width = narrow ? 'max-w-xl' : '';
  return (
    <>
      {/* The same maroon as the bar above it, so the two read as one. */}
      <header className="orbit-maroon">
        <div className={`orbit-container flex flex-col gap-2 pb-6 pt-4 md:pb-10 md:pt-8 ${width}`}>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            {/* tabIndex lets the app move focus here when the page changes. */}
            <h1 tabIndex={-1} className="orbit-h1">{title}</h1>
            {action}
          </div>
          {intro && <p className="max-w-prose">{intro}</p>}
        </div>
      </header>
      <div className={`orbit-container flex flex-col gap-6 py-6 md:gap-8 md:py-8 ${width}`}>{children}</div>
    </>
  );
}
