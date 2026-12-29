import { useEffect } from 'react';
import { PiWifiHighBold } from 'react-icons/pi';
import heroImage from '@/assets/hero.webp';
import HomeInvites from '@/tour/HomeInvites';
import RefreshButton from '@/transit/RefreshButton';
import VehicleList from '@/transit/VehicleList';
import Section from '@/ui/Section';

const STEPS = [
  { title: 'See a jeep', text: 'Note the vehicle and the stop where you saw it.' },
  { title: 'Report it', text: 'Report it in a few taps. If you have no signal, it is saved and sent later.' },
  { title: 'Everyone knows', text: 'Classmates see the latest sighting and can confirm it.' },
];

export default function HomePage() {
  useEffect(() => {
    document.title = 'CampusOrbit';
  }, []);

  // Kept short so the newest sighting is on screen as soon as a phone opens the app.
  return (
    <>
      {/* The photo fades into the maroon of the bar above and of the text below. Both ends stay solid
          enough for white text. The room at the bottom is where the first card overlaps. */}
      <header className="orbit-maroon relative isolate overflow-hidden">
        <img src={heroImage} alt="" width="1600" height="800" className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_35%]" />
        <div className="absolute inset-0 -z-10 orbit-hero-shade" />
        <div className="orbit-container flex flex-col gap-1 pb-16 pt-24 md:pb-24 md:pt-36">
          <h1 tabIndex={-1} className="orbit-hero">Where’s the jeep?</h1>
          <p>Last seen by students, even with weak signal.</p>
          <RefreshButton />
        </div>
      </header>

      <div className="orbit-container relative -mt-12 flex flex-col gap-6 pb-6 md:-mt-16 md:gap-8 md:pb-8">
        <HomeInvites />

        <section aria-label="Latest sightings">
          <h2 className="sr-only">Latest sightings</h2>
          <VehicleList />
        </section>

        <Section title="How it works">
          <ol className="orbit-list">
            {STEPS.map((step, index) => (
              <li key={step.title} className="orbit-row flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center orbit-maroon rounded-full font-bold tabular-nums"
                >
                  {index + 1}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="orbit-h3">{step.title}</h3>
                  <p className="text-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="orbit-card flex gap-3">
            <PiWifiHighBold aria-hidden="true" className="h-6 w-6 shrink-0 text-accent" />
            <span>
              <span className="font-semibold">Tip: </span>
              Open CampusOrbit on Wi-Fi before you head out, so the latest sightings are saved on your phone.
            </span>
          </p>
        </Section>
      </div>
    </>
  );
}
