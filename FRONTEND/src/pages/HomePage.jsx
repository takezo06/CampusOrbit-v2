import { Link } from 'react-router-dom';
import heroImage from '@/assets/hero.webp';
import VehicleList from '@/components/VehicleList';

const STEPS = [
  { title: 'See a jeep', text: 'Note the vehicle and the stop where you saw it.' },
  { title: 'Report it', text: 'Report it in a few taps. If you have no signal, it is saved and sent later.' },
  { title: 'Everyone knows', text: 'Classmates see the latest sighting and can confirm it.' },
];

export default function HomePage() {
  return (
    <div className="flex flex-col">
      <section className="relative isolate overflow-hidden bg-maroon-dark text-white">
        <img src={heroImage} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-maroon-dark/90 via-maroon-dark/60 to-green/90" />
        <div className="orbit-container flex min-h-[60vh] flex-col justify-center gap-6 py-16">
          <h1 className="orbit-h1 max-w-[16ch] text-white">Know where the jeep was last seen</h1>
          <p className="max-w-[560px] text-lg leading-relaxed text-white/90">
            Student-reported ikot sightings for UP Mindanao. Works even with weak signal.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/vehicles" className="orbit-btn-green">See vehicles</Link>
            <Link to="/report" className="orbit-btn-maroon border border-white/30">Report a sighting</Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="latest" className="orbit-container flex flex-col gap-6 py-12">
        <h2 id="latest" className="text-2xl font-extrabold text-maroon">Latest sightings</h2>
        <VehicleList />
      </section>

      <section aria-labelledby="how" className="orbit-container flex flex-col gap-6 pb-12">
        <h2 id="how" className="text-2xl font-extrabold text-maroon">How it works</h2>
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="orbit-card flex gap-4">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon text-base font-bold text-white"
              >
                {index + 1}
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-bold">{step.title}</h3>
                <p className="text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="rounded-2xl bg-[#f3f3f3] p-4 text-[15px]">
          <span className="font-bold">Tip: </span>
          Open CampusOrbit on Wi-Fi before you head out, so the latest sightings are saved on your phone.
        </p>
      </section>
    </div>
  );
}
