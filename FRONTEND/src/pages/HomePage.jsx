import { useEffect } from 'react';
import { FaWifi } from 'react-icons/fa6';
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
    <div className="orbit-container flex flex-col gap-6 py-4 md:gap-8 md:py-8">
      <header className="relative isolate flex flex-col gap-2 overflow-hidden rounded-card px-4 py-6 text-white md:px-8 md:py-12">
        <img src={heroImage} alt="" width="1600" height="800" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        {/* The sky in the photo is nearly white. An 80% tint behind the text keeps it above 4.5 to 1.
            Wide screens have room to show more of the campus beside the text. */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand/80 via-brand/80 to-brand/80 md:to-brand/20" />
        {/* The usual maroon focus outline would not show on the tint. */}
        <h1 tabIndex={-1} className="orbit-h1 focus-visible:outline-white">Where’s the jeep?</h1>
        <p className="max-w-prose">See where students last saw the ikot, even with weak signal.</p>
      </header>

      <Section title="Latest sightings">
        <VehicleList />
      </Section>

      <Section title="How it works">
        <ol className="orbit-list">
          {STEPS.map((step, index) => (
            <li key={step.title} className="orbit-row flex gap-4">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-maroon/10 font-bold tabular-nums text-maroon"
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
          <FaWifi aria-hidden="true" className="mt-1 shrink-0 text-maroon" />
          <span>
            <span className="font-semibold">Tip: </span>
            Open CampusOrbit on Wi-Fi before you head out, so the latest sightings are saved on your phone.
          </span>
        </p>
      </Section>
    </div>
  );
}
