import { useEffect, useState } from 'react';
import { PiWifiHighBold } from 'react-icons/pi';
import heroImage from '@/assets/hero.webp';
import DriversSection from '@/drivers/DriversSection';
import HomeInvites from '@/tour/HomeInvites';
import RefreshButton from '@/transit/RefreshButton';
import { useTransit } from '@/transit/useTransit';
import VehicleList, { CardBones } from '@/transit/VehicleList';
import Reveal from '@/ui/Reveal';
import Section from '@/ui/Section';
import { Bone, RowBones, SectionBones } from '@/ui/Skeleton';

const STEPS = [
  { title: 'See a jeep', text: 'Note the vehicle and the stop where you saw it.' },
  { title: 'Report it', text: 'Report it in a few taps. If you have no signal, it is saved and sent later.' },
  { title: 'Everyone knows', text: 'Classmates see the latest sighting and can confirm it.' },
];

// The photo settles and the cards come from further when the app opens, not every time someone comes back to Home.
let hasArrived = false;

/** The cards, the drivers and the steps. */
function HomeBones() {
  return (
    <>
      <CardBones />
      <SectionBones>
        <div className="grid gap-4 md:grid-cols-2">
          {['w-2/5', 'w-1/2'].map((width) => (
            <div key={width} className="orbit-card flex items-center gap-4">
              <Bone className="!my-0 !h-20 w-20 shrink-0 !rounded-2xl md:!h-28 md:w-28" />
              <div className="flex-1">
                <Bone className={`!h-6 ${width}`} />
                <Bone className="mt-2 w-3/5" />
                <Bone className="mt-2 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      </SectionBones>
      <SectionBones><RowBones count={3} /></SectionBones>
    </>
  );
}

export default function HomePage() {
  const [isArriving] = useState(() => !hasArrived);
  const { status } = useTransit();

  useEffect(() => {
    document.title = 'CampusOrbit';
    hasArrived = true;
  }, []);

  // Kept short so the newest sighting is on screen as soon as a phone opens the app.
  return (
    <>
      {/* styles/arrival.css crops the photo to the building and the Oblation, with the heading below them.
          The room at the bottom is where the first card overlaps. */}
      <header className="orbit-campus orbit-maroon relative isolate overflow-hidden">
        <div className="orbit-campus-photo">
          <img src={heroImage} alt="" width="1600" height="800" className={`w-full ${isArriving ? 'orbit-settle' : ''}`} />
        </div>
        <div className="orbit-campus-shade absolute inset-0 -z-10" />
        <div className="orbit-container flex flex-col gap-1 pb-16 pt-[var(--room)] md:pb-24">
          <h1 tabIndex={-1} className="orbit-hero">Where’s the jeep?</h1>
          <p>Last seen by students, even with weak signal.</p>
          <RefreshButton />
        </div>
      </header>

      <div className="orbit-campus-page orbit-container relative -mt-12 pb-6 md:-mt-16 md:pb-8">
        {/* Later, only the cards wait for what is saved on the phone. VehicleList sees to that. */}
        <Reveal label="Loading sightings…" page="home" isReady={!isArriving || status !== 'loading'} skeleton={<HomeBones />}>
          <HomeInvites />

          <section aria-label="Latest sightings" className="orbit-still">
            <h2 className="sr-only">Latest sightings</h2>
            <VehicleList isArriving={isArriving} />
          </section>

          <DriversSection />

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
        </Reveal>
      </div>
    </>
  );
}
