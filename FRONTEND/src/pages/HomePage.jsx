import { useEffect } from 'react';
import { PiWifiHighBold } from 'react-icons/pi';
import heroImage from '@/assets/hero.webp';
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

  // Kept short so the first sighting is on screen as soon as a phone opens the app.
  return (
    <>
      {/* The photo fades into the maroon of the bar above, and the text stays on the solid part. */}
      <header className="orbit-maroon relative isolate overflow-hidden">
        <img src={heroImage} alt="" width="1600" height="800" className="absolute inset-x-0 bottom-0 -z-10 h-32 w-full object-cover object-[50%_55%] md:left-auto md:h-full md:w-2/3" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-b from-maroon from-10% to-maroon/0 md:left-auto md:h-full md:w-2/3 md:bg-gradient-to-r" />
        <div className="orbit-container flex flex-col gap-2 pb-28 pt-4 md:py-16">
          <h1 tabIndex={-1} className="orbit-h1">Where’s the jeep?</h1>
          <p className="max-w-prose md:max-w-[22rem]">See where students last saw the ikot, even with weak signal.</p>
        </div>
      </header>

      <div className="orbit-container flex flex-col gap-6 py-6 md:gap-8 md:py-8">
        <Section title="Latest sightings">
          <VehicleList />
        </Section>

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
